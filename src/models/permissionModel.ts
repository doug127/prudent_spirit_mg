import { supabase } from './supabaseClient';
import { auditModel } from './auditModel';
import type {
  PermissionCode,
  PermissionDefinition,
  Profile,
  SystemRole,
  UserPermissionRecord,
} from './types';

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

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export const permissionModel = {
  async getUserPermissionCodes(userId: string): Promise<PermissionCode[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('user_permissions')
      .select('permission_code')
      .eq('user_id', userId);

    if (error) throw error;
    return (data ?? []).map((row) => row.permission_code as PermissionCode);
  },

  async listAllUserPermissions(): Promise<UserPermissionRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('user_permissions')
      .select('id, user_id, permission_code, granted_by, granted_at');

    if (error) throw error;
    return (data ?? []) as UserPermissionRecord[];
  },

  async grantPermission(params: {
    userId: string;
    permissionCode: PermissionCode;
    actorId: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('user_permissions').upsert(
      {
        user_id: params.userId,
        permission_code: params.permissionCode,
        granted_by: params.actorId,
      },
      { onConflict: 'user_id,permission_code' }
    );
    if (error) throw error;

    await auditModel.logAction({
      actorId: params.actorId,
      action: 'permission.granted',
      targetTable: 'user_permissions',
      targetId: params.userId,
      metadata: { permission_code: params.permissionCode },
    });
  },

  async revokePermission(params: {
    userId: string;
    permissionCode: PermissionCode;
    actorId: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('user_permissions')
      .delete()
      .eq('user_id', params.userId)
      .eq('permission_code', params.permissionCode);

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.actorId,
      action: 'permission.revoked',
      targetTable: 'user_permissions',
      targetId: params.userId,
      metadata: { permission_code: params.permissionCode },
    });
  },
};
