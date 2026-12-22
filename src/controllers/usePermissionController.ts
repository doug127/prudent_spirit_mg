import { useCallback, useEffect, useState } from 'react';
import {
  PERMISSION_CATALOG,
  PERMISSION_CODES,
  permissionModel,
} from '../models/permissionModel';
import { userModel } from '../models/userModel';
import { normalizeError, type AppError } from '../services/errorService';
import { useAuthController } from './AuthContext';
import type { PermissionCode, ProfileWithRank } from '../models/types';

export function usePermissionController() {
  const { profile, hasPermission, refreshProfile } = useAuthController();
  const [members, setMembers] = useState<ProfileWithRank[]>([]);
  const [permissionsMap, setPermissionsMap] = useState<Record<string, PermissionCode[]>>({});
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [togglingCode, setTogglingCode] = useState<PermissionCode | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const canManage = hasPermission(PERMISSION_CODES.PERMISSIONS_MANAGE);

  const loadPermissionsMatrix = useCallback(async () => {
    if (!canManage) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [memberList, allPerms] = await Promise.all([
        userModel.listProfilesWithRanks(),
        permissionModel.listAllUserPermissions(),
      ]);

      const nextMap: Record<string, PermissionCode[]> = {};
      for (const row of allPerms) {
        if (!nextMap[row.user_id]) nextMap[row.user_id] = [];
        nextMap[row.user_id].push(row.permission_code);
      }

      setMembers(memberList);
      setPermissionsMap(nextMap);
      setSelectedMemberId((prev) => {
        if (prev && memberList.some((m) => m.id === prev)) return prev;
        const firstEditable = memberList.find((m) => m.system_role === 'member');
        return firstEditable?.id ?? memberList[0]?.id ?? '';
      });
    } catch (err) {
      setError(normalizeError(err, 'Permissions.loadMatrix'));
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void loadPermissionsMatrix();
  }, [loadPermissionsMatrix]);

  const togglePermission = useCallback(
    async (targetUserId: string, permissionCode: PermissionCode) => {
      if (!profile?.id || !canManage) return;
      setTogglingCode(permissionCode);
      setError(null);
      const current = permissionsMap[targetUserId] ?? [];
      const alreadyHas = current.includes(permissionCode);

      try {
        if (alreadyHas) {
          await permissionModel.revokePermission({
            userId: targetUserId,
            permissionCode,
            actorId: profile.id,
          });
        } else {
          await permissionModel.grantPermission({
            userId: targetUserId,
            permissionCode,
            actorId: profile.id,
          });
        }

        setPermissionsMap((prev) => {
          const existing = prev[targetUserId] ?? [];
          return {
            ...prev,
            [targetUserId]: alreadyHas
              ? existing.filter((c) => c !== permissionCode)
              : [...existing, permissionCode],
          };
        });

        if (targetUserId === profile.id) {
          await refreshProfile();
        }
      } catch (err) {
        setError(normalizeError(err, 'Permissions.togglePermission'));
      } finally {
        setTogglingCode(null);
      }
    },
    [profile?.id, canManage, permissionsMap, refreshProfile]
  );

  const selectedMember = members.find((m) => m.id === selectedMemberId) ?? null;
  const selectedPermissions = selectedMember ? permissionsMap[selectedMember.id] ?? [] : [];

  return {
    catalog: PERMISSION_CATALOG,
    members,
    selectedMember,
    selectedMemberId,
    setSelectedMemberId,
    selectedPermissions,
    loading,
    togglingCode,
    error,
    canManage,
    togglePermission,
    reload: loadPermissionsMatrix,
  };
}
