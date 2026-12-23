import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  formationModel,
  type ClubMemberWithBike,
  type FormationDraftSlotInput,
} from '../models/formationModel';
import { pushModel } from '../models/pushModel';
import { PERMISSION_CODES } from '../models/permissionModel';
import { normalizeError, type AppError } from '../services/errorService';
import { useAuthController } from './AuthContext';
import type {
  FormationType,
  LaneSide,
  Motorcycle,
  ProfileWithRank,
  RideItem,
  TacticalRole,
} from '../models/types';

export interface EditableFormationSlot {
  user_id: string;
  motorcycle_id: string | null;
  position_number: number;
  lane_side: LaneSide;
  tactical_role: TacticalRole;
  notes: string;
  user: Pick<
    ProfileWithRank,
    'id' | 'full_name' | 'biker_nickname' | 'avatar_url' | 'system_role' | 'rank'
  > | null;
  motorcycle: Pick<
    Motorcycle,
    'id' | 'brand' | 'model' | 'displacement_cc' | 'plate_number'
  > | null;
}

function computeLane(indexZeroBased: number, type: FormationType): LaneSide {
  if (type === 'single_file') return 'center';
  const positionNumber = indexZeroBased + 1;
  return positionNumber % 2 === 1 ? 'left' : 'right';
}

function reindexSlots(
  list: EditableFormationSlot[],
  type: FormationType
): EditableFormationSlot[] {
  return list.map((slot, idx) => ({
    ...slot,
    position_number: idx + 1,
    lane_side: computeLane(idx, type),
  }));
}

export function useFormationController(rideId: string | undefined) {
  const { profile, hasPermission } = useAuthController();
  const [ride, setRide] = useState<RideItem | null>(null);
  const [formationType, setFormationTypeState] =
    useState<FormationType>('staggered_zigzag');
  const [isPublished, setIsPublished] = useState<boolean>(false);
  const [slots, setSlots] = useState<EditableFormationSlot[]>([]);
  const [clubMembers, setClubMembers] = useState<ClubMemberWithBike[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<AppError | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canManageFormation = hasPermission(PERMISSION_CODES.RIDES_FORMATION);

  const loadBundle = useCallback(async () => {
    if (!rideId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await formationModel.getFormationBundle(rideId);
      setRide(data.ride);
      setFormationTypeState(data.ride.formation_type);
      setIsPublished(Boolean(data.ride.formation_published));
      setClubMembers(data.activeClubMembers);

      const mapped: EditableFormationSlot[] = data.slots.map((s, idx) => ({
        user_id: s.user_id,
        motorcycle_id: s.motorcycle_id,
        position_number: idx + 1,
        lane_side: computeLane(idx, data.ride.formation_type),
        tactical_role: s.tactical_role,
        notes: s.notes ?? '',
        user: s.user ?? null,
        motorcycle: s.motorcycle ?? null,
      }));
      setSlots(mapped);
    } catch (err) {
      setError(normalizeError(err, 'Formation.load'));
    } finally {
      setLoading(false);
    }
  }, [rideId]);

  useEffect(() => {
    void loadBundle();
  }, [loadBundle]);

  const setFormationType = useCallback((nextType: FormationType) => {
    setFormationTypeState(nextType);
    setSlots((prev) => reindexSlots(prev, nextType));
  }, []);

  const syncConfirmedAttendees = useCallback(() => {
    if (!ride) return;
    setFeedback(null);

    const goingAttendees = ride.attendees.filter((a) => a.rsvp_status === 'going');
    setSlots((prev) => {
      const existingIds = new Set(prev.map((s) => s.user_id));
      const wasEmpty = prev.length === 0;
      const additions: EditableFormationSlot[] = [];

      for (const att of goingAttendees) {
        if (existingIds.has(att.user_id)) continue;
        const fallbackMember = clubMembers.find((m) => m.profile.id === att.user_id);
        additions.push({
          user_id: att.user_id,
          motorcycle_id:
            att.motorcycle_id ?? fallbackMember?.primaryBike?.id ?? null,
          position_number: 1,
          lane_side: 'left',
          tactical_role: 'rider',
          notes: att.has_pillion ? 'Con acompañante' : '',
          user: att.user ?? fallbackMember?.profile ?? null,
          motorcycle: att.motorcycle ?? fallbackMember?.primaryBike ?? null,
        });
      }

      const merged = reindexSlots([...prev, ...additions], formationType);
      if (wasEmpty && merged.length > 0) {
        merged[0] = { ...merged[0], tactical_role: 'leader' };
        if (merged.length >= 2) {
          merged[merged.length - 1] = {
            ...merged[merged.length - 1],
            tactical_role: 'sweeper',
          };
        }
      }
      return merged;
    });
  }, [ride, clubMembers, formationType]);

  const addMemberLastMinute = useCallback(
    (userId: string) => {
      if (!userId) return;
      const found = clubMembers.find((m) => m.profile.id === userId);
      if (!found) return;

      setSlots((prev) => {
        if (prev.some((s) => s.user_id === userId)) return prev;
        const nextSlot: EditableFormationSlot = {
          user_id: found.profile.id,
          motorcycle_id: found.primaryBike?.id ?? null,
          position_number: prev.length + 1,
          lane_side: 'left',
          tactical_role: prev.length === 0 ? 'leader' : 'rider',
          notes: '',
          user: found.profile,
          motorcycle: found.primaryBike,
        };
        return reindexSlots([...prev, nextSlot], formationType);
      });
    },
    [clubMembers, formationType]
  );

  const moveSlot = useCallback(
    (index: number, direction: -1 | 1) => {
      const targetIndex = index + direction;
      setSlots((prev) => {
        if (targetIndex < 0 || targetIndex >= prev.length) return prev;
        const copy = [...prev];
        const [moved] = copy.splice(index, 1);
        copy.splice(targetIndex, 0, moved);
        return reindexSlots(copy, formationType);
      });
    },
    [formationType]
  );

  const updateSlotRole = useCallback((userId: string, role: TacticalRole) => {
    setSlots((prev) =>
      prev.map((s) => (s.user_id === userId ? { ...s, tactical_role: role } : s))
    );
  }, []);

  const updateSlotNotes = useCallback((userId: string, notes: string) => {
    setSlots((prev) =>
      prev.map((s) =>
        s.user_id === userId ? { ...s, notes: notes.slice(0, 80) } : s
      )
    );
  }, []);

  const sortMiddleByDisplacement = useCallback(() => {
    setSlots((prev) => {
      if (prev.length <= 2) return prev;
      const first = prev[0];
      const last = prev[prev.length - 1];
      const middle = [...prev.slice(1, -1)].sort((a, b) => {
        const ccA = a.motorcycle?.displacement_cc ?? 9999;
        const ccB = b.motorcycle?.displacement_cc ?? 9999;
        return ccA - ccB;
      });
      return reindexSlots([first, ...middle, last], formationType);
    });
  }, [formationType]);

  const removeSlot = useCallback(
    (userId: string) => {
      setSlots((prev) =>
        reindexSlots(
          prev.filter((s) => s.user_id !== userId),
          formationType
        )
      );
    },
    [formationType]
  );

  const persistFormation = useCallback(
    async (publish: boolean) => {
      if (!rideId || !canManageFormation) return;
      setSaving(true);
      setError(null);
      setFeedback(null);

      try {
        const payload: FormationDraftSlotInput[] = slots.map((s, idx) => ({
          user_id: s.user_id,
          motorcycle_id: s.motorcycle_id,
          position_number: idx + 1,
          lane_side: computeLane(idx, formationType),
          tactical_role: s.tactical_role,
          notes: s.notes.trim() || null,
        }));

        await formationModel.saveFormation({
          rideId,
          formationType,
          publish,
          slots: payload,
        });

        if (publish && slots.length > 0) {
          void pushModel.dispatchPushSafe({
            event: 'ride.formation_published',
            title: 'Orden de Rodada Publicado',
            body: `Ya está lista tu posición oficial para "${ride?.title || 'la próxima rodada'}". Revisa tu carril y posición.`,
            url: `/rides/${rideId}/formation`,
            tag: `psmg-formation-${rideId}`,
            targetUserIds: slots.map((s) => s.user_id),
          });
        }

        setIsPublished(publish);
        setFeedback(
          publish
            ? '¡Orden oficial de rodada publicado para todos los asistentes!'
            : 'Borrador de formación guardado.'
        );
        await loadBundle();
      } catch (err) {
        setError(normalizeError(err, 'Formation.save'));
      } finally {
        setSaving(false);
      }
    },
    [rideId, ride?.title, canManageFormation, slots, formationType, loadBundle]
  );

  const availableMembersToAdd = useMemo(() => {
    const used = new Set(slots.map((s) => s.user_id));
    return clubMembers.filter((m) => !used.has(m.profile.id));
  }, [clubMembers, slots]);

  const myPositionSummary = useMemo(() => {
    if (!profile?.id) return null;
    const myIdx = slots.findIndex((s) => s.user_id === profile.id);
    if (myIdx === -1) return null;
    return {
      mySlot: slots[myIdx],
      aheadSlot: myIdx > 0 ? slots[myIdx - 1] : null,
      behindSlot: myIdx < slots.length - 1 ? slots[myIdx + 1] : null,
    };
  }, [profile?.id, slots]);

  return {
    currentUserId: profile?.id ?? null,
    ride,
    formationType,
    setFormationType,
    isPublished,
    slots,
    availableMembersToAdd,
    myPositionSummary,
    loading,
    saving,
    error,
    feedback,
    canManageFormation,
    syncConfirmedAttendees,
    addMemberLastMinute,
    moveSlot,
    updateSlotRole,
    updateSlotNotes,
    sortMiddleByDisplacement,
    removeSlot,
    saveDraft: () => persistFormation(false),
    publishFormation: () => persistFormation(true),
    reload: loadBundle,
  };
}
