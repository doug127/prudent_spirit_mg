export type AppErrorCode =
  | 'CONFIG_MISSING_ENV'
  | 'CONFIG_INVALID_API_KEY'
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_EMAIL_NOT_CONFIRMED'
  | 'AUTH_USER_ALREADY_EXISTS'
  | 'AUTH_WEAK_PASSWORD'
  | 'AUTH_RATE_LIMIT'
  | 'AUTH_EMAIL_SEND_ERROR'
  | 'AUTH_SESSION_EXPIRED'
  | 'BIOMETRIC_UNAVAILABLE'
  | 'BIOMETRIC_CANCELLED'
  | 'BIOMETRIC_SESSION_EXPIRED'
  | 'PERMISSION_DENIED_RLS'
  | 'DB_UNIQUE_CONFLICT'
  | 'DB_FOREIGN_KEY_ERROR'
  | 'DB_CHECK_VIOLATION'
  | 'STORAGE_UPLOAD_ERROR'
  | 'NETWORK_ERROR'
  | 'VALIDATION_ERROR'
  | 'UNKNOWN_ERROR';

export interface AppErrorData {
  code: AppErrorCode;
  message: string;
  hint?: string;
  context?: string;
  status?: number;
  providerCode?: string;
  rawMessage: string;
  timestamp: string;
}

export class AppError extends Error implements AppErrorData {
  readonly code: AppErrorCode;
  readonly hint?: string;
  readonly context?: string;
  readonly status?: number;
  readonly providerCode?: string;
  readonly rawMessage: string;
  readonly timestamp: string;

  constructor(data: Omit<AppErrorData, 'timestamp'>) {
    super(data.message);
    this.name = 'AppError';
    this.code = data.code;
    this.hint = data.hint;
    this.context = data.context;
    this.status = data.status;
    this.providerCode = data.providerCode;
    this.rawMessage = data.rawMessage;
    this.timestamp = new Date().toISOString();
  }
}

interface RawSupabaseLikeError {
  message?: string;
  status?: number;
  code?: string;
  error_description?: string;
  details?: string;
  hint?: string;
}

export function createValidationError(message: string, context?: string): AppError {
  return new AppError({
    code: 'VALIDATION_ERROR',
    message,
    context,
    rawMessage: message,
  });
}

export function normalizeError(err: unknown, context?: string): AppError {
  if (err instanceof AppError) {
    return err;
  }

  const rawObj = (typeof err === 'object' && err !== null ? err : {}) as RawSupabaseLikeError;
  const rawMessage =
    rawObj.message ||
    rawObj.error_description ||
    (typeof err === 'string' ? err : 'Error inesperado sin mensaje.');
  const lower = rawMessage.toLowerCase();
  const status = typeof rawObj.status === 'number' ? rawObj.status : undefined;
  const providerCode = typeof rawObj.code === 'string' ? rawObj.code : undefined;

  let normalized: AppError;

  if (lower.includes('supabase no está configurado')) {
    normalized = new AppError({
      code: 'CONFIG_MISSING_ENV',
      message: 'Falta configurar las credenciales de Supabase.',
      hint: 'Crea tu archivo .env con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY y reinicia pnpm run dev.',
      context,
      status,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('invalid api key') || lower.includes('no api key found')) {
    normalized = new AppError({
      code: 'CONFIG_INVALID_API_KEY',
      message: 'La API Key de Supabase configurada en .env es inválida.',
      hint: 'Abre Supabase → Project Settings → API Keys, copia la llave pública (anon / publishable) sin comillas ni espacios en VITE_SUPABASE_ANON_KEY y reinicia pnpm run dev.',
      context,
      status: status ?? 401,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('invalid login credentials')) {
    normalized = new AppError({
      code: 'AUTH_INVALID_CREDENTIALS',
      message: 'Correo o contraseña incorrectos.',
      hint: 'Verifica que el correo esté bien escrito o usa "¿Olvidaste tu contraseña?".',
      context,
      status: status ?? 400,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('email not confirmed')) {
    normalized = new AppError({
      code: 'AUTH_EMAIL_NOT_CONFIRMED',
      message: 'Tu correo electrónico aún no ha sido confirmado.',
      hint: 'Revisa tu bandeja de entrada o desactiva "Confirm email" en Supabase → Authentication → Providers → Email.',
      context,
      status: status ?? 400,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('user already registered') || lower.includes('already been registered')) {
    normalized = new AppError({
      code: 'AUTH_USER_ALREADY_EXISTS',
      message: 'Ya existe una cuenta registrada con este correo.',
      hint: 'Cambia a la pestaña "Iniciar Sesión" para entrar con tu cuenta.',
      context,
      status: status ?? 422,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('password should be at least')) {
    normalized = new AppError({
      code: 'AUTH_WEAK_PASSWORD',
      message: 'La contraseña es muy corta o débil.',
      hint: 'Usa al menos 6 caracteres combinando letras y números.',
      context,
      status: status ?? 422,
      providerCode,
      rawMessage,
    });
  } else if (status === 429 || lower.includes('rate limit') || lower.includes('too many requests')) {
    normalized = new AppError({
      code: 'AUTH_RATE_LIMIT',
      message: 'Demasiados intentos en poco tiempo.',
      hint: 'Espera unos minutos antes de volver a intentarlo.',
      context,
      status: 429,
      providerCode,
      rawMessage,
    });
  } else if (
    lower.includes('error sending recovery email') ||
    lower.includes('error sending confirmation email') ||
    lower.includes('error sending magic link')
  ) {
    normalized = new AppError({
      code: 'AUTH_EMAIL_SEND_ERROR',
      message: 'No se pudo enviar el correo desde el servidor SMTP.',
      hint: 'Revisa en Supabase → Authentication → SMTP Settings el puerto (587 para Gmail), el usuario completo y la contraseña de aplicación sin espacios.',
      context,
      status: status ?? 500,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('jwt expired') || lower.includes('invalid jwt')) {
    normalized = new AppError({
      code: 'AUTH_SESSION_EXPIRED',
      message: 'Tu sesión expiró.',
      hint: 'Cierra sesión y vuelve a entrar para renovar tus credenciales.',
      context,
      status: 401,
      providerCode,
      rawMessage,
    });
  } else if (
    providerCode === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('permission denied') ||
    lower.includes('no tienes permiso') ||
    lower.includes('solo un superadmin')
  ) {
    normalized = new AppError({
      code: 'PERMISSION_DENIED_RLS',
      message: 'No tienes permisos suficientes para realizar esta acción.',
      hint: 'Solicita al Presidente o Superadmin que habilite el permiso correspondiente en el Panel de Permisos.',
      context,
      status: status ?? 403,
      providerCode,
      rawMessage,
    });
  } else if (providerCode === '23505' || lower.includes('duplicate key')) {
    normalized = new AppError({
      code: 'DB_UNIQUE_CONFLICT',
      message: 'Ya existe un registro con esos mismos datos.',
      hint: 'Verifica que el nombre, código o posición no esté duplicado.',
      context,
      status: status ?? 409,
      providerCode,
      rawMessage,
    });
  } else if (providerCode === '23503') {
    normalized = new AppError({
      code: 'DB_FOREIGN_KEY_ERROR',
      message: 'No se pudo completar porque el registro está vinculado a otros datos.',
      context,
      status: status ?? 409,
      providerCode,
      rawMessage,
    });
  } else if (providerCode === '23514') {
    normalized = new AppError({
      code: 'DB_CHECK_VIOLATION',
      message: 'Uno de los valores ingresados no cumple las reglas permitidas.',
      context,
      status: status ?? 400,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('bucket') || lower.includes('payload too large') || lower.includes('mime type')) {
    normalized = new AppError({
      code: 'STORAGE_UPLOAD_ERROR',
      message: 'No se pudo subir el archivo a Supabase Storage.',
      hint: 'Verifica que la imagen sea ligera (JPG/PNG/WebP) y que la migración del bucket avatars esté aplicada.',
      context,
      status,
      providerCode,
      rawMessage,
    });
  } else if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    normalized = new AppError({
      code: 'NETWORK_ERROR',
      message: 'Sin conexión con el servidor de Supabase.',
      hint: 'Revisa tu conexión a internet y verifica que VITE_SUPABASE_URL sea accesible.',
      context,
      status,
      providerCode,
      rawMessage,
    });
  } else {
    normalized = new AppError({
      code: 'UNKNOWN_ERROR',
      message: 'Ocurrió un error inesperado al procesar la solicitud.',
      hint: 'Despliega el detalle técnico abajo para ver la causa exacta.',
      context,
      status,
      providerCode,
      rawMessage,
    });
  }

  console.error(
    `[MG-ERROR][${normalized.code}]${context ? `[${context}]` : ''}`,
    {
      message: normalized.message,
      rawMessage: normalized.rawMessage,
      status: normalized.status,
      providerCode: normalized.providerCode,
    }
  );

  return normalized;
}
