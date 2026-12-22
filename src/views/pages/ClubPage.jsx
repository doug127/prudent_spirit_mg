import { Shield, KeyRound, Trophy } from 'lucide-react';
import { ModulePlaceholderCard } from '../components/ModulePlaceholderCard';

export function ClubPage() {
  return (
    <div className="space-y-4">
      <ModulePlaceholderCard
        sprint="Sprint 1 • EP-02"
        title="Panel de Permisos (RBAC Dinámico)"
        icon={KeyRound}
        description="El Presidente y el Superadmin activan o revocan permisos operativos a cualquier miembro mediante interruptores táctiles."
        highlights={[
          'Anuncios, Planificación de Rutas y Orden de Rodada',
          'Autorización de Kilometraje y Gestión de Rangos',
          'Auditoría automática de cada cambio en Supabase',
        ]}
      />

      <ModulePlaceholderCard
        sprint="Sprint 1 • Jerarquía"
        title="Rangos y Directorio Motero"
        icon={Shield}
        description="Organización de miembros por rango jerárquico (Presidente, Capitán de Ruta, Sargento, Full Patch, Prospecto)."
      />

      <ModulePlaceholderCard
        sprint="Sprint 5 • Ranking"
        title="Tabla de Kilometraje del Club"
        icon={Trophy}
        description="Ranking oficial de kilómetros autorizados por temporada anual e histórico acumulado."
      />
    </div>
  );
}
