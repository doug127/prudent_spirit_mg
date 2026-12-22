import { User, Wrench } from 'lucide-react';
import { ModulePlaceholderCard } from '../components/ModulePlaceholderCard';

export function ProfilePage() {
  return (
    <div className="space-y-4">
      <ModulePlaceholderCard
        sprint="Sprint 1 • EP-02"
        title="Mi Perfil y Mis Motocicletas"
        icon={User}
        description="Gestiona tu apodo de carretera, foto de perfil comprimida, rango actual y las motos registradas con su cilindrada."
      />

      <ModulePlaceholderCard
        sprint="Sprint 1 • Soporte Técnico"
        title="Panel de Superadmin"
        icon={Wrench}
        description="Acceso exclusivo para soporte técnico global: gestión de cuentas, asignación de Presidencia, logs de auditoría y pruebas Push."
      />
    </div>
  );
}
