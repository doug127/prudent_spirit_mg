import { useCallback, useEffect, useMemo, useState } from 'react';
import { announcementModel } from '../models/announcementModel';
import { pushModel } from '../models/pushModel';
import { PERMISSION_CODES } from '../models/permissionModel';
import { compressAnnouncementFlyerToWebP } from '../services/imageCompressionService';
import { normalizeError, type AppError } from '../services/errorService';
import { validateAnnouncementFields } from '../services/validationService';
import { useAuthController } from './AuthContext';
import type { AnnouncementCategory, AnnouncementItem } from '../models/types';

export type CategoryFilter = 'all' | AnnouncementCategory;

export function useAnnouncementController() {
  const { profile, hasPermission } = useAuthController();
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ackBusyId, setAckBusyId] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const canManage = hasPermission(PERMISSION_CODES.ANNOUNCEMENTS_MANAGE);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await announcementModel.listAnnouncements();
      setAnnouncements(data);
    } catch (err) {
      setError(normalizeError(err, 'Announcements.list'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements]);

  const filteredAnnouncements = useMemo(() => {
    if (filter === 'all') return announcements;
    return announcements.filter((a) => a.category === filter);
  }, [announcements, filter]);

  const createAnnouncement = useCallback(
    async (params: {
      title: string;
      body: string;
      category: AnnouncementCategory;
      eventDate: string;
      locationName: string;
      isPinned: boolean;
      flyerFile: File | null;
    }): Promise<boolean> => {
      if (!profile?.id || !canManage) return false;
      setSaving(true);
      setError(null);
      try {
        const valid = validateAnnouncementFields(
          {
            title: params.title,
            body: params.body,
            location_name: params.locationName,
          },
          'Announcements.create'
        );

        let imageUrl: string | null = null;
        if (params.flyerFile) {
          const compressed = await compressAnnouncementFlyerToWebP(params.flyerFile);
          imageUrl = await announcementModel.uploadFlyer(profile.id, compressed);
        }

        const isoDate = params.eventDate
          ? new Date(params.eventDate).toISOString()
          : null;

        await announcementModel.createAnnouncement({
          authorId: profile.id,
          title: valid.title,
          body: valid.body,
          category: params.category,
          eventDate: isoDate,
          locationName: valid.location_name,
          imageUrl,
          isPinned: params.isPinned,
        });

        void pushModel.dispatchPushSafe({
          event: 'announcement.created',
          title:
            params.category === 'urgent'
              ? `URGENTE: ${valid.title}`
              : `Nuevo Anuncio: ${valid.title}`,
          body: valid.body.slice(0, 160),
          url: '/',
          tag: 'psmg-announcement',
          excludeSelf: true,
        });

        await loadAnnouncements();
        return true;
      } catch (err) {
        setError(normalizeError(err, 'Announcements.create'));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, canManage, loadAnnouncements]
  );

  const togglePin = useCallback(
    async (announcementId: string, nextPinned: boolean) => {
      if (!profile?.id || !canManage) return;
      setError(null);
      try {
        await announcementModel.togglePin({
          announcementId,
          isPinned: nextPinned,
          actorId: profile.id,
        });
        await loadAnnouncements();
      } catch (err) {
        setError(normalizeError(err, 'Announcements.togglePin'));
      }
    },
    [profile?.id, canManage, loadAnnouncements]
  );

  const deleteAnnouncement = useCallback(
    async (announcementId: string) => {
      if (!profile?.id || !canManage) return;
      setError(null);
      try {
        await announcementModel.deleteAnnouncement(announcementId, profile.id);
        setAnnouncements((prev) => prev.filter((a) => a.id !== announcementId));
      } catch (err) {
        setError(normalizeError(err, 'Announcements.delete'));
      }
    },
    [profile?.id, canManage]
  );

  const toggleAcknowledge = useCallback(
    async (item: AnnouncementItem) => {
      if (!profile?.id) return;
      setAckBusyId(item.id);
      setError(null);
      const alreadyAcked = item.acks.some((a) => a.user_id === profile.id);

      try {
        if (alreadyAcked) {
          await announcementModel.unacknowledge(item.id, profile.id);
        } else {
          await announcementModel.acknowledge(item.id, profile.id);
        }
        await loadAnnouncements();
      } catch (err) {
        setError(normalizeError(err, 'Announcements.acknowledge'));
      } finally {
        setAckBusyId(null);
      }
    },
    [profile?.id, loadAnnouncements]
  );

  return {
    currentUserId: profile?.id ?? null,
    announcements: filteredAnnouncements,
    totalCount: announcements.length,
    filter,
    setFilter,
    loading,
    saving,
    ackBusyId,
    error,
    canManage,
    createAnnouncement,
    togglePin,
    deleteAnnouncement,
    toggleAcknowledge,
    reload: loadAnnouncements,
  };
}
