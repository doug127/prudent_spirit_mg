import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuthController } from '../../controllers/AuthContext';
import {
  createValidationError,
  normalizeError,
  type AppError,
} from '../../services/errorService';
import { ErrorBanner } from '../components/ErrorBanner';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { isAuthenticated, loading, updatePassword, signOut } = useAuthController();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (newPassword.length < 6) {
        throw createValidationError(
          'La nueva contraseña debe tener al menos 6 caracteres.',
          'Auth.resetPassword'
        );
      }
      if (newPassword !== confirmPassword) {
        throw createValidationError(
          'Las contraseñas no coinciden. Verifica ambos campos.',
          'Auth.resetPassword'
        );
      }

      await updatePassword(newPassword);
      await signOut();
      navigate('/auth?reset=success', { replace: true });
    } catch (err) {
      setError(normalizeError(err, 'Auth.resetPassword'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] w-full bg-black">
      <div className="app-mobile-shell flex min-h-[100dvh] flex-col justify-between border-x border-zinc-900 bg-zinc-950 px-5 pt-safe pb-safe">
        <div className="pt-8">
          <div className="flex flex-col items-center text-center">
            <img
              src="/pwa-192x192.png"
              alt="Prudent Spirit MG"
              className="h-20 w-20 rounded-full border-2 border-amber-500/50 bg-black object-cover shadow-lg shadow-amber-500/15"
            />
            <h1 className="mt-4 text-xl font-black tracking-wide text-zinc-100 uppercase">
              Nueva Contraseña
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              Define tu nueva clave para volver a iniciar sesión en Prudent Spirit MG
            </p>
          </div>

          {loading ? (
            <div className="mt-10 flex flex-col items-center gap-3">
              <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
              <p className="text-xs text-zinc-400">Validando enlace de recuperación...</p>
            </div>
          ) : !isAuthenticated ? (
            <div className="mt-8 space-y-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-center">
              <p className="text-xs leading-relaxed text-amber-200">
                El enlace de recuperación expiró o no es válido. Solicita uno nuevo desde la
                pantalla de inicio de sesión.
              </p>
              <Link
                to="/auth"
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-xs font-extrabold text-zinc-950"
              >
                <ArrowLeft className="h-4 w-4" />
                Ir a Iniciar Sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Nueva contraseña
                </span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type={showNew ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="min-h-[48px] w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-11 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label="Mostrar u ocultar nueva contraseña"
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 active:text-zinc-100"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-300">
                  Confirmar nueva contraseña
                </span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite tu nueva contraseña"
                    className="min-h-[48px] w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-11 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label="Mostrar u ocultar confirmación"
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 active:text-zinc-100"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </label>

              <ErrorBanner error={error} />

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[50px] w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-extrabold text-zinc-950 transition active:scale-[0.99] disabled:opacity-60"
              >
                {submitting ? 'Guardando...' : 'Guardar y Volver al Login'}
              </button>
            </form>
          )}
        </div>

        <p className="pb-6 text-center text-[11px] text-zinc-500">
          Prudent Spirit MG • Seguridad de Cuenta
        </p>
      </div>
    </div>
  );
}
