import { AppError } from './errorService';

const STORAGE_KEY = 'psmg_biometric_binding_v1';
const LOCK_KEY = 'psmg_biometric_locked_v1';

export interface BiometricBindingMeta {
  credentialId: string;
  userId: string;
  email: string;
  displayName: string;
  deviceLabel: string;
  enabledAt: string;
}

interface StoredBiometricBinding extends BiometricBindingMeta {
  refreshToken: string;
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function randomChallenge(): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(32);
  const bytes = new Uint8Array(buffer);
  crypto.getRandomValues(bytes);
  return bytes;
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Dispositivo Móvil';
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone (Face ID / Touch ID)';
  if (/iPad/i.test(ua)) return 'iPad (Biometría)';
  if (/Android/i.test(ua)) return 'Android (Huella / Rostro)';
  return 'Dispositivo con Biometría';
}

function readStored(): StoredBiometricBinding | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredBiometricBinding;
  } catch {
    return null;
  }
}

export async function isBiometricSupported(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !window.isSecureContext ||
    typeof window.PublicKeyCredential === 'undefined'
  ) {
    return false;
  }
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getStoredBiometricMeta(): BiometricBindingMeta | null {
  const stored = readStored();
  if (!stored) return null;
  return {
    credentialId: stored.credentialId,
    userId: stored.userId,
    email: stored.email,
    displayName: stored.displayName,
    deviceLabel: stored.deviceLabel,
    enabledAt: stored.enabledAt,
  };
}

export async function enrollBiometricOnDevice(params: {
  userId: string;
  email: string;
  displayName: string;
  refreshToken: string;
}): Promise<BiometricBindingMeta> {
  const supported = await isBiometricSupported();
  if (!supported) {
    throw new AppError({
      code: 'BIOMETRIC_UNAVAILABLE',
      message: 'Este dispositivo o navegador no soporta biometría (Huella / Face ID).',
      hint: 'Asegúrate de abrir la app en HTTPS (o localhost) en un Android/iPhone con bloqueo biométrico activo.',
      context: 'Biometric.enroll',
      rawMessage: 'Platform authenticator unavailable',
    });
  }

  const encoder = new TextEncoder();
  const userIdBytes = encoder.encode(params.userId);
  const deviceLabel = detectDeviceLabel();

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: randomChallenge(),
        rp: {
          name: 'Prudent Spirit MG',
          id: window.location.hostname,
        },
        user: {
          id: userIdBytes,
          name: params.email,
          displayName: params.displayName,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new AppError({
        code: 'BIOMETRIC_CANCELLED',
        message: 'Se canceló la activación biométrica.',
        context: 'Biometric.enroll',
        rawMessage: 'Credential creation returned null',
      });
    }

    const credentialId = bufferToBase64Url(credential.rawId);
    const binding: StoredBiometricBinding = {
      credentialId,
      userId: params.userId,
      email: params.email,
      displayName: params.displayName,
      deviceLabel,
      enabledAt: new Date().toISOString(),
      refreshToken: params.refreshToken,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(binding));
    return getStoredBiometricMeta() as BiometricBindingMeta;
  } catch (err) {
    if (err instanceof AppError) throw err;
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new AppError({
      code: 'BIOMETRIC_CANCELLED',
      message: 'No se pudo completar la verificación biométrica.',
      hint: 'Confirma tu huella o Face ID cuando el sistema te lo solicite.',
      context: 'Biometric.enroll',
      rawMessage: rawMsg,
    });
  }
}

export async function verifyBiometricOnDevice(): Promise<{
  credentialId: string;
  refreshToken: string;
}> {
  const stored = readStored();
  if (!stored) {
    throw new AppError({
      code: 'BIOMETRIC_UNAVAILABLE',
      message: 'No hay acceso biométrico activado en este dispositivo.',
      hint: 'Inicia sesión con tu correo o apodo y activa Biometría desde tu Perfil.',
      context: 'Biometric.verify',
      rawMessage: 'No biometric binding stored locally',
    });
  }

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: randomChallenge(),
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: base64UrlToBuffer(stored.credentialId),
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    if (!assertion) {
      throw new AppError({
        code: 'BIOMETRIC_CANCELLED',
        message: 'Verificación biométrica cancelada.',
        context: 'Biometric.verify',
        rawMessage: 'Assertion returned null',
      });
    }

    return {
      credentialId: stored.credentialId,
      refreshToken: stored.refreshToken,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new AppError({
      code: 'BIOMETRIC_CANCELLED',
      message: 'Verificación biométrica cancelada o fallida.',
      hint: 'Intenta nuevamente con tu huella/Face ID o ingresa con correo/apodo y contraseña.',
      context: 'Biometric.verify',
      rawMessage: rawMsg,
    });
  }
}

export function syncBiometricRefreshToken(userId: string, refreshToken: string): void {
  const stored = readStored();
  if (!stored || stored.userId !== userId || !refreshToken) return;
  if (stored.refreshToken === refreshToken) return;

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...stored,
      refreshToken,
    })
  );
}

export function isBiometricLocked(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem(LOCK_KEY) === '1';
}

export function setBiometricLocked(locked: boolean): void {
  if (typeof localStorage === 'undefined') return;
  if (locked) {
    localStorage.setItem(LOCK_KEY, '1');
  } else {
    localStorage.removeItem(LOCK_KEY);
  }
}

export function clearStoredBiometric(): string | null {
  const stored = readStored();
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LOCK_KEY);
  }
  return stored?.credentialId ?? null;
}
