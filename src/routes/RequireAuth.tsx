import { Navigate, Outlet } from 'react-router-dom';
import { ShieldAlert, LogOut } from 'lucide-react';
import { useAuthController } from '../controllers/AuthContext';

export function RequireAuth() {
  const { isAuthenticated, loading, profile, signOut } = useAuthController();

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

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  if (profile && !profile.is_active) {
    return (
      <div className="min-h-[100dvh] w-full bg-black">
        <div className="app-mobile-shell flex min-h-[100dvh] flex-col items-center justify-center border-x border-zinc-900 bg-zinc-950 px-6 text-center">
          <ShieldAlert className="h-12 w-12 text-rose-400" />
          <h2 className="mt-3 text-lg font-extrabold text-zinc-100">Cuenta Desactivada</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            Tu acceso está temporalmente suspendido. Contacta al Presidente o al Superadmin
            del club para reactivarlo.
          </p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-zinc-800 px-5 text-xs font-bold text-zinc-100"
          >
            <LogOut className="h-4 w-4" />
            Cerrar Sesión
          </button>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
