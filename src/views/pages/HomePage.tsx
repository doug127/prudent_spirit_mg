import { Bell, Megaphone } from 'lucide-react';
import { ModulePlaceholderCard } from '../components/ModulePlaceholderCard';

export function HomePage() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/20 via-zinc-900 to-zinc-900 p-4">
        <p className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
          Sprint 0 • Base PWA TypeScript Lista
        </p>
        <h2 className="mt-1 text-lg font-extrabold text-white">
          Cartelera Oficial del Grupo
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-300">
          Aquí aparecerán los anuncios fijados, próximas reuniones y alertas push de rodadas
          publicadas por el Presidente o miembros con permiso autorizado.
        </p>
      </div>

      <ModulePlaceholderCard
        sprint="Sprint 2 • EP-03"
        title="Anuncios y Reuniones"
        icon={Megaphone}
        description="Feed móvil con anuncios categorizados (Reunión, Viaje, Oficial, Urgente) y confirmación táctil de lectura."
        highlights={[
          'Anuncios fijados en la parte superior',
          'Botón rápido "Enterado" con contador para directiva',
          'Disparo de notificaciones Web Push a Android e iPhone',
        ]}
      />

      <ModulePlaceholderCard
        sprint="Sprint 6 • EP-07"
        title="Alertas Push en Tiempo Real"
        icon={Bell}
        description="Suscripción VAPID integrada en el Service Worker para no perder ningún comunicado ni cambio de formación."
      />
    </div>
  );
}
