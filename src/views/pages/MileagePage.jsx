import { Gauge, CheckCircle2 } from 'lucide-react';
import { ModulePlaceholderCard } from '../components/ModulePlaceholderCard';

export function MileagePage() {
  return (
    <div className="space-y-4">
      <ModulePlaceholderCard
        sprint="Sprint 5 • EP-06"
        title="Registro de Kilometraje (Partida → Llegada)"
        icon={Gauge}
        description="Cada miembro indica su punto de partida y punto de llegada para calcular automáticamente sus km reales en OpenStreetMap."
        highlights={[
          'Modalidad Solo Ida o Ida y Vuelta',
          'Vinculación opcional a una Rodada Oficial',
          'Historial con estado: Pendiente, Autorizado o Rechazado',
        ]}
      />

      <ModulePlaceholderCard
        sprint="Sprint 5 • Autorizaciones"
        title="Bandeja de Aprobación de Kilometraje"
        icon={CheckCircle2}
        description="Exclusiva para el Presidente, Superadmin y miembros con el permiso mileage.approve."
        highlights={[
          'Visualización de mapa Partida → Llegada antes de aprobar',
          'Suma automática al odómetro oficial vía Trigger SQL',
          'Notificación Push inmediata al motociclista',
        ]}
      />
    </div>
  );
}
