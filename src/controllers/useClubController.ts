import { useCallback, useEffect, useMemo, useState } from 'react';
import { userModel } from '../models/userModel';
import { PERMISSION_CODES } from '../models/permissionModel';
import { normalizeError, type AppError } from '../services/errorService';
import { validateRankName } from '../services/validationService';
import { useAuthController } from './AuthContext';
import type { ProfileWithRank, Rank } from '../models/types';

export function useClubController() {
  const { profile, hasPermission } = useAuthController();
  const [members, setMembers] = useState<ProfileWithRank[]>([]);
  const [ranks, setRanks] = useState<Rank[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<AppError | null>(null);

  const canManageMembers = hasPermission(PERMISSION_CODES.MEMBERS_MANAGE);
  const canManagePermissions = hasPermission(PERMISSION_CODES.PERMISSIONS_MANAGE);

  const loadClubData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [memberList, rankList] = await Promise.all([
        userModel.listProfilesWithRanks(),
        userModel.listRanks(),
      ]);
      setMembers(memberList);
      setRanks(rankList);
    } catch (err) {
      setError(normalizeError(err, 'Club.loadClubData'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClubData();
  }, [loadClubData]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const target = `${m.full_name} ${m.biker_nickname ?? ''} ${m.rank?.name ?? ''}`.toLowerCase();
      return target.includes(q);
    });
  }, [members, search]);

  const updateMemberRank = useCallback(
    async (targetUserId: string, rankId: string | null) => {
      if (!profile?.id || !canManageMembers) return;
      setSaving(true);
      setError(null);
      try {
        await userModel.updateMemberRankOrStatus({
          targetUserId,
          rankId,
          actorId: profile.id,
        });
        await loadClubData();
      } catch (err) {
        setError(normalizeError(err, 'Club.updateMemberRank'));
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, canManageMembers, loadClubData]
  );

  const toggleMemberActive = useCallback(
    async (targetUserId: string, nextActive: boolean) => {
      if (!profile?.id || !canManageMembers) return;
      setSaving(true);
      setError(null);
      try {
        await userModel.updateMemberRankOrStatus({
          targetUserId,
          isActive: nextActive,
          actorId: profile.id,
        });
        await loadClubData();
      } catch (err) {
        setError(normalizeError(err, 'Club.toggleMemberActive'));
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, canManageMembers, loadClubData]
  );

  const createRank = useCallback(
    async (payload: { name: string; hierarchy_order: number; badge_color: string }) => {
      if (!profile?.id || !canManageMembers) return false;
      setSaving(true);
      setError(null);
      try {
        const cleanName = validateRankName(payload.name, 'Club.createRank');
        await userModel.createRank({
          ...payload,
          name: cleanName,
          actorId: profile.id,
        });
        await loadClubData();
        return true;
      } catch (err) {
        setError(normalizeError(err, 'Club.createRank'));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, canManageMembers, loadClubData]
  );

  return {
    members: filteredMembers,
    allMembersCount: members.length,
    ranks,
    search,
    setSearch,
    loading,
    saving,
    error,
    canManageMembers,
    canManagePermissions,
    updateMemberRank,
    toggleMemberActive,
    createRank,
    reload: loadClubData,
  };
}
