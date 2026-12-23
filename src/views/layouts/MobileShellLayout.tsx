import { Outlet } from 'react-router-dom';
import { Wifi, WifiOff, Smartphone } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { useAppStatusController } from '../../controllers/useAppStatusController';

export function MobileShellLayout() {
  const { clubName, isSupabaseConfigured, needsIosInstallForPush } =
    useAppStatusController();

  return (
    <div className="min-h-[100dvh] w-full bg-black">
      <div className="app-mobile-shell relative flex flex-col border-x border-zinc-900 bg-zinc-950 shadow-2xl">
        <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/95 px-4 pb-3 pt-safe backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/pwa-192x192.png"
                alt={clubName}
                className="h-10 w-10 rounded-full border border-amber-500/50 bg-black object-cover"
              />
              <div>
                <h1 className="text-sm font-extrabold tracking-wide text-zinc-100 uppercase">
                  {clubName}
                </h1>
                <p className="text-[11px] text-zinc-400">App Móvil Oficial • MVC</p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                isSupabaseConfigured
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              {isSupabaseConfigured ? (
                <>
                  <Wifi className="h-3.5 w-3.5" /> Conectado
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" /> Sin .env
                </>
              )}
            </span>
          </div>
        </header>

        {needsIosInstallForPush && (
          <div className="mx-4 mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p>
              En iPhone, toca <strong>Compartir → Agregar a pantalla de inicio</strong> para
              usar la app a pantalla completa y activar notificaciones push.
            </p>
          </div>
        )}

        <main className="flex-1 px-4 pt-4 pb-24">
          <Outlet />
        </main>

        <BottomNav />
      </div>
    </div>
  );
}
