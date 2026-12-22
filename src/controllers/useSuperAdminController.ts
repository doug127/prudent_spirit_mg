import { useCallback, useEffect, useState } from 'react';
import { auditModel } from '../models/auditModel';
import { userModel } from '../models/userModel';
import { normalizeError, type AppError } from '../services/errorService';
import { useAuthController } from './AuthContext';
import type { AuditLog, ProfileWithRank, SystemRole } from '../models/types';

export function useSuperAdminController() {
  const { profile, isSuperAdmin, refreshProfile } = useAuthController();
  const [users, setUsers] = useState<ProfileWithRank[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const loadData = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [allUsers, logs] = await Promise.all([
        userModel.listProfilesWithRanks(),
        auditModel.listRecentLogs(40),
      ]);
      setUsers(allUsers);
      setAuditLogs(logs);
    } catch (err) {
      setError(normalizeError(err, 'SuperAdmin.loadData'));
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const changeSystemRole = useCallback(
    async (targetUserId: string, newRole: SystemRole) => {
      if (!profile?.id || !isSuperAdmin) return;
      setSavingUserId(targetUserId);
      setError(null);
      try {
        await auditModel.updateUserSystemRole({
          targetUserId,
          newRole,
          actorId: profile.id,
        });
        await loadData();
        if (targetUserId === profile.id) {
          await refreshProfile();
        }
      } catch (err) {
        setError(normalizeError(err, 'SuperAdmin.changeSystemRole'));
      } finally {
        setSavingUserId(null);
      }
    },
    [profile?.id, isSuperAdmin, loadData, refreshProfile]
  );

  const toggleUserActive = useCallback(
    async (targetUserId: string, isActive: boolean) => {
      if (!profile?.id || !isSuperAdmin) return;
      setSavingUserId(targetUserId);
      setError(null);
      try {
        await userModel.updateMemberRankOrStatus({
          targetUserId,
          isActive,
          actorId: profile.id,
        });
        await loadData();
      } catch (err) {
        setError(normalizeError(err, 'SuperAdmin.toggleUserActive'));
      } finally {
        setSavingUserId(null);
      }
    },
    [profile?.id, isSuperAdmin, loadData]
  );

  const toggleRankingVisibility = useCallback(
    async (targetUserId: string, visible: boolean) => {
      if (!profile?.id || !isSuperAdmin) return;
      setSavingUserId(targetUserId);
      setError(null);
      try {
        await auditModel.updateRankingVisibility({
          targetUserId,
          visible,
          actorId: profile.id,
        });
        await loadData();
      } catch (err) {
        setError(normalizeError(err, 'SuperAdmin.toggleRankingVisibility'));
      } finally {
        setSavingUserId(null);
      }
    },
    [profile?.id, isSuperAdmin, loadData]
  );

  return {
    users,
    auditLogs,
    loading,
    savingUserId,
    error,
    changeSystemRole,
    toggleUserActive,
    toggleRankingVisibility,
    reload: loadData,
  };
}
