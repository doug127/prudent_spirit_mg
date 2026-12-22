import type { PermissionCode, PermissionDefinition, Profile, SystemRole } from './types';

export const SYSTEM_ROLES: Record<'SUPERADMIN' | 'PRESIDENT' | 'MEMBER', SystemRole> = {
  SUPERADMIN: 'superadmin',
  PRESIDENT: 'president',
  MEMBER: 'member',
};

export const PERMISSION_CODES = {
  ANNOUNCEMENTS_MANAGE: 'announcements.manage',
  RIDES_PLAN: 'rides.plan',
  RIDES_FORMATION: 'rides.formation',
  MILEAGE_APPROVE: 'mileage.approve',
  MEMBERS_MANAGE: 'members.manage',
  PERMISSIONS_MANAGE: 'permissions.manage',
} as const satisfies Record<string, PermissionCode>;

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  {
    code: PERMISSION_CODES.ANNOUNCEMENTS_MANAGE,
    name: 'Gestionar Anuncios',
    description: 'Crear, fijar y eliminar anuncios de reuniones y viajes.',
  },
  {
    code: PERMISSION_CODES.RIDES_PLAN,
    name: 'Planificar Rutas y Rodadas',
    description: 'Trazar rutas con OpenStreetMap, paradas y horarios de salida.',
  },
  {
    code: PERMISSION_CODES.RIDES_FORMATION,
    name: 'Ordenar Formación de Rodada',
    description: 'Definir la posición exacta y rol táctico de cada moto en ruta.',
  },
  {
    code: PERMISSION_CODES.MILEAGE_APPROVE,
    name: 'Autorizar Kilometraje',
    description: 'Aprobar o rechazar solicitudes de kilometraje de los miembros.',
  },
  {
    code: PERMISSION_CODES.MEMBERS_MANAGE,
    name: 'Gestionar Miembros y Rangos',
    description: 'Asignar rangos moteros y administrar estado de integrantes.',
  },
  {
    code: PERMISSION_CODES.PERMISSIONS_MANAGE,
    name: 'Administrar Panel de Permisos',
    description: 'Otorgar o revocar permisos operativos a otros miembros.',
  },
];

export function hasEffectivePermission(
  profile: Pick<Profile, 'is_active' | 'system_role'> | null | undefined,
  grantedCodes: readonly PermissionCode[] = [],
  permissionCode: PermissionCode
): boolean {
  if (!profile || !profile.is_active) return false;
  if (
    profile.system_role === SYSTEM_ROLES.SUPERADMIN ||
    profile.system_role === SYSTEM_ROLES.PRESIDENT
  ) {
    return true;
  }
  return grantedCodes.includes(permissionCode);
}
