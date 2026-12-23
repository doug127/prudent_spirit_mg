import { useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import {
  Lock,
  Mail,
  User,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Fingerprint,
} from 'lucide-react';
import { useAuthController } from '../../controllers/AuthContext';
import { normalizeError, type AppError } from '../../services/errorService';
import {
  INPUT_LIMITS,
  validateBikerNickname,
  validateFullName,
} from '../../services/validationService';
import { ErrorBanner } from '../components/ErrorBanner';

type AuthMode = 'login' | 'register' | 'reset';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const {
    isAuthenticated,
    isPasswordRecovery,
    loading,
    biometricAvailable,
    biometricMeta,
    signIn,
    signInWithBiometric,
    signUp,
    resetPassword,
  } = useAuthController();
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [bikerNickname, setBikerNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [info, setInfo] = useState<string | null>(() =>
    searchParams.get('reset') === 'success'
      ? '¡Contraseña actualizada correctamente! Ahora inicia sesión con tu nueva clave.'
      : null
  );

  if (!loading && isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  if (!loading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signIn(identifier, password);
      } else if (mode === 'register') {
        const validFullName = validateFullName(fullName, 'Auth.register');
        const validNickname = validateBikerNickname(bikerNickname, 'Auth.register');
        const res = await signUp({
          email: identifier,
          password,
          fullName: validFullName,
          bikerNickname: validNickname ?? undefined,
        });
        if (res.needsEmailConfirmation) {
          setInfo(
            'Solicitud registrada. Tu cuenta quedará pendiente hasta que un administrador del grupo apruebe tu ingreso.'
          );
          setMode('login');
        }
      } else {
        await resetPassword(identifier);
        setInfo('Te enviamos un enlace a tu correo para restablecer tu contraseña.');
        setMode('login');
      }
    } catch (err) {
      setError(normalizeError(err, `Auth.${mode}`));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBiometricLogin() {
    setError(null);
    setInfo(null);
    setBiometricBusy(true);
    try {
      await signInWithBiometric();
    } catch (err) {
      setError(normalizeError(err, 'Auth.biometricLogin'));
    } finally {
      setBiometricBusy(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-full bg-black">
      <div className="app-mobile-shell flex min-h-[100dvh] flex-col justify-between border-x border-zinc-900 bg-zinc-950 px-5 pt-safe pb-safe">
        <div className="pt-8">
          <div className="flex flex-col items-center text-center">
            <img
              src="/pwa-512x512.png"
              alt="Prudent Spirit MG"
              className="h-24 w-24 rounded-full border-2 border-amber-500/50 bg-black object-cover shadow-lg shadow-amber-500/15"
            />
            <h1 className="mt-4 text-xl font-black tracking-wider text-zinc-100 uppercase">
              Prudent Spirit MG
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Acceso exclusivo para integrantes del grupo motero
            </p>
          </div>

          <div className="mt-7 grid grid-cols-2 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfo(null);
              }}
              className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 active:text-zinc-100'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setInfo(null);
              }}
              className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                mode === 'register'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 active:text-zinc-100'
              }`}
            >
              Registrarme
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === 'register' && (
              <>
                <label className="block">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-300">Nombre completo</span>
                    <span className="text-[11px] text-zinc-500">
                      {fullName.length}/{INPUT_LIMITS.FULL_NAME_MAX}
                    </span>
                  </div>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      required
                      maxLength={INPUT_LIMITS.FULL_NAME_MAX}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ej. Carlos Mendoza"
                      className="min-h-[48px] w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-3.5 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </label>

                <label className="block">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-300">
                      Apodo motero (opcional)
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {bikerNickname.length}/{INPUT_LIMITS.NICKNAME_MAX}
                    </span>
                  </div>
                  <div className="relative">
                    <ShieldCheck className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      maxLength={INPUT_LIMITS.NICKNAME_MAX}
                      value={bikerNickname}
                      onChange={(e) => setBikerNickname(e.target.value)}
                      placeholder="Ej. Lobo"
                      className="min-h-[48px] w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-3.5 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </label>
              </>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-zinc-300">
                {mode === 'login'
                  ? 'Correo electrónico o Apodo de carretera'
                  : 'Correo electrónico'}
              </span>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type={mode === 'login' ? 'text' : 'email'}
                  required
                  autoComplete={mode === 'login' ? 'username' : 'email'}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    mode === 'login' ? 'motero@correo.com o Lobo' : 'motero@correo.com'
                  }
                  className="min-h-[48px] w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-3.5 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </label>

            {mode !== 'reset' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Contraseña
                </span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="min-h-[48px] w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-11 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Mostrar u ocultar contraseña"
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 active:text-zinc-100"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
            )}

            <ErrorBanner error={error} />

            {info && (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || biometricBusy}
              className="mt-2 flex min-h-[50px] w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-extrabold text-zinc-950 transition active:scale-[0.99] disabled:opacity-60"
            >
              {submitting
                ? 'Procesando...'
                : mode === 'login'
                  ? 'Entrar a la App'
                  : mode === 'register'
                    ? 'Crear mi Cuenta'
                    : 'Enviar enlace de recuperación'}
            </button>

            {mode === 'login' && biometricAvailable && biometricMeta && (
              <button
                type="button"
                disabled={submitting || biometricBusy}
                onClick={() => void handleBiometricLogin()}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 text-sm font-bold text-amber-300 transition active:bg-amber-500/20 disabled:opacity-60"
              >
                <Fingerprint className="h-5 w-5" />
                {biometricBusy
                  ? 'Verificando biometría...'
                  : `Entrar con Biometría (${biometricMeta.displayName})`}
              </button>
            )}
          </form>

          <div className="mt-4 text-center">
            {mode !== 'reset' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError(null);
                  setInfo(null);
                }}
                className="inline-flex items-center gap-1.5 py-2 text-xs font-medium text-zinc-400 active:text-amber-400"
              >
                <KeyRound className="h-3.5 w-3.5" />
                ¿Olvidaste tu contraseña?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className="py-2 text-xs font-medium text-amber-400"
              >
                Volver a iniciar sesión
              </button>
            )}
          </div>
        </div>

        <p className="pb-6 text-center text-[11px] text-zinc-500">
          PWA Mobile-First • Android &amp; iPhone
        </p>
      </div>
    </div>
  );
}
