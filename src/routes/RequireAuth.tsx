import { Navigate, Outlet } from 'react-router-dom';
import { Clock, LogOut, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useAuthController } from '../controllers/AuthContext';

export function RequireAuth() {
  const {
    isAuthenticated,
    isPasswordRecovery,
    loading,
    profile,
    refreshProfile,
    signOut,
  } = useAuthController();
  const [checking, setChecking] = useState(false);

  if (loading) {
    return (
      <div className="min-h-[100dvh] w-full bg-black">
        <div className="app-mobile-shell flex min-h-[100dvh] flex-col items-center justify-center gap-3 border-x border-zinc-900 bg-zinc-950">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
          <p className="text-xs font-medium text-zinc-400">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  if (profile && !profile.is_active) {
    return (
      <div className="min-h-[100dvh] w-full bg-black">
        <div className="app-mobile-shell flex min-h-[100dvh] flex-col items-center justify-center border-x border-zinc-900 bg-zinc-950 px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/15">
            <Clock className="h-8 w-8 text-amber-400" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-zinc-100">
            Pendiente de Aprobación
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Tu cuenta (<strong>{profile.email}</strong>) fue registrada correctamente, pero
            requiere la aprobación de un <strong>Administrador o Superadmin</strong> del grupo
            antes de poder acceder a los datos del club.
          </p>

          <div className="mt-6 flex w-full flex-col gap-2.5">
            <button
              type="button"
              disabled={checking}
              onClick={async () => {
                setChecking(true);
                try {
                  await refreshProfile();
                } finally {
                  setChecking(false);
                }
              }}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-xs font-extrabold text-zinc-950 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Verificando...' : 'Verificar si ya fui aprobado'}
            </button>

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 text-xs font-bold text-zinc-300"
            >
              <LogOut className="h-4 w-4" />
              Cerrar Sesión
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
