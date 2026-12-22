import { Map, ListOrdered } from 'lucide-react';
import { ModulePlaceholderCard } from '../components/ModulePlaceholderCard';

export function RidesPage() {
  return (
    <div className="space-y-4">
      <ModulePlaceholderCard
        sprint="Sprint 3 • EP-04"
        title="Planificador de Rutas (OpenStreetMap)"
        icon={Map}
        description="Creación de rodadas con punto de encuentro, paradas intermedias, destino y cálculo exacto de km por carretera."
        highlights={[
          'Mapa interactivo táctil con Leaflet + OpenRouteService',
          'Hora de encuentro y hora de salida (KSU)',
          'Confirmación RSVP con moto y acompañante',
        ]}
      />

      <ModulePlaceholderCard
        sprint="Sprint 4 • EP-05"
        title="Panel de Orden de Rodada"
        icon={ListOrdered}
        description="Organiza la posición exacta de cada moto en formación escalonada (Zigzag) o Fila India con roles tácticos."
        highlights={[
          'Líder / Punta, Bloqueadores, Rodadores y Escoba',
          'Reordenamiento táctil para Presidente o autorizados',
          'Vista resaltada de tu posición, quién va delante y detrás',
        ]}
      />
    </div>
  );
}
