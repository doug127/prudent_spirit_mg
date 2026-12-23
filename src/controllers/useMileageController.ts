import { useCallback, useEffect, useMemo, useState } from 'react';
import { mileageModel } from '../models/mileageModel';
import { pushModel } from '../models/pushModel';
import { rideModel } from '../models/rideModel';
import { userModel } from '../models/userModel';
import { PERMISSION_CODES } from '../models/permissionModel';
import {
  calculateOsmRoute,
  type CalculatedOsmRoute,
  type GeoLocationOption,
} from '../services/osmRoutingService';
import {
  createValidationError,
  normalizeError,
  type AppError,
} from '../services/errorService';
import {
  INPUT_LIMITS,
  validateRejectionReason,
} from '../services/validationService';
import { useAuthController } from './AuthContext';
import type {
  MileageLogItem,
  MileageRankingRow,
  MileageWaypointPoint,
  Motorcycle,
  RideItem,
} from '../models/types';

export type RankingPeriod = 'year' | 'all';

export function useMileageController() {
  const { profile, hasPermission, refreshProfile } = useAuthController();
  const currentYear = new Date().getFullYear();

  const [myLogs, setMyLogs] = useState<MileageLogItem[]>([]);
  const [pendingApprovals, setPendingApprovals] = useState<MileageLogItem[]>([]);
  const [myMotorcycles, setMyMotorcycles] = useState<Motorcycle[]>([]);
  const [officialRides, setOfficialRides] = useState<RideItem[]>([]);
  const [rankingPeriod, setRankingPeriod] = useState<RankingPeriod>('year');
  const [ranking, setRanking] = useState<MileageRankingRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canApprove = hasPermission(PERMISSION_CODES.MILEAGE_APPROVE);

  const loadAll = useCallback(async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [logs, pending, bikes, rides, rankRows] = await Promise.all([
        mileageModel.listMyMileageLogs(profile.id),
        canApprove ? mileageModel.listPendingApprovals() : Promise.resolve([]),
        userModel.listUserMotorcycles(profile.id),
        rideModel.listRides(),
        mileageModel.getRanking(rankingPeriod, currentYear),
      ]);
      setMyLogs(logs);
      setPendingApprovals(pending);
      setMyMotorcycles(bikes);
      setOfficialRides(rides);
      setRanking(rankRows);
    } catch (err) {
      setError(normalizeError(err, 'Mileage.loadAll'));
    } finally {
      setLoading(false);
    }
  }, [profile?.id, canApprove, rankingPeriod, currentYear]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const computeRoutePreview = useCallback(
    async (params: {
      origin: GeoLocationOption | null;
      waypoints: MileageWaypointPoint[];
      destination: GeoLocationOption | null;
      isRoundTrip: boolean;
    }): Promise<CalculatedOsmRoute | null> => {
      if (!params.origin || !params.destination) {
        setError(
          createValidationError(
            'Selecciona primero tu punto de partida y tu punto de llegada.',
            'Mileage.computeRoute'
          )
        );
        return null;
      }

      setCalculatingRoute(true);
      setError(null);
      try {
        const points = [
          { lat: params.origin.lat, lng: params.origin.lng },
          ...params.waypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
          { lat: params.destination.lat, lng: params.destination.lng },
        ];
        return await calculateOsmRoute(points, params.isRoundTrip);
      } catch (err) {
        setError(normalizeError(err, 'Mileage.computeRoute'));
        return null;
      } finally {
        setCalculatingRoute(false);
      }
    },
    []
  );

  const submitMileageRequest = useCallback(
    async (params: {
      rideDate: string;
      motorcycleId: string | null;
      rideId: string | null;
      origin: GeoLocationOption | null;
      waypoints: MileageWaypointPoint[];
      destination: GeoLocationOption | null;
      isRoundTrip: boolean;
      calculatedRoute: CalculatedOsmRoute | null;
      memberNotes: string;
    }): Promise<boolean> => {
      if (!profile?.id) return false;
      setSaving(true);
      setError(null);
      setFeedback(null);

      try {
        if (!params.rideDate) {
          throw createValidationError(
            'Selecciona la fecha en que realizaste el recorrido.',
            'Mileage.submit'
          );
        }
        if (!params.origin || !params.destination) {
          throw createValidationError(
            'Debes indicar punto de partida y punto de llegada.',
            'Mileage.submit'
          );
        }

        const cleanNotes = params.memberNotes.trim();
        if (cleanNotes.length > INPUT_LIMITS.MILEAGE_NOTES_MAX) {
          throw createValidationError(
            `Las notas no pueden superar los ${INPUT_LIMITS.MILEAGE_NOTES_MAX} caracteres.`,
            'Mileage.submit'
          );
        }

        const route =
          params.calculatedRoute ??
          (await calculateOsmRoute(
            [
              { lat: params.origin.lat, lng: params.origin.lng },
              ...params.waypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
              { lat: params.destination.lat, lng: params.destination.lng },
            ],
            params.isRoundTrip
          ));

        await mileageModel.createMileageRequest({
          userId: profile.id,
          motorcycleId: params.motorcycleId,
          rideId: params.rideId,
          rideDate: params.rideDate,
          originName: params.origin.shortName,
          originLat: params.origin.lat,
          originLng: params.origin.lng,
          destinationName: params.destination.shortName,
          destinationLat: params.destination.lat,
          destinationLng: params.destination.lng,
          waypoints: params.waypoints,
          isRoundTrip: params.isRoundTrip,
          calculatedKm: route.distanceKm,
          routePolyline: route.encodedPolyline,
          memberNotes: cleanNotes || null,
        });

        setFeedback(
          `¡Solicitud de ${route.distanceKm.toLocaleString('es-VE')} km enviada a autorización!`
        );
        await loadAll();
        return true;
      } catch (err) {
        setError(normalizeError(err, 'Mileage.submit'));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, loadAll]
  );

  const approveRequest = useCallback(
    async (params: {
      logId: string;
      approvedKm: number;
      reviewNotes?: string;
    }) => {
      if (!profile?.id || !canApprove) return;
      setReviewingId(params.logId);
      setError(null);
      setFeedback(null);

      try {
        if (!Number.isFinite(params.approvedKm) || params.approvedKm <= 0) {
          throw createValidationError(
            'El kilometraje a autorizar debe ser mayor a 0.',
            'Mileage.approve'
          );
        }

        const targetLog = pendingApprovals.find((l) => l.id === params.logId);
        const approvedKmFixed = Number(params.approvedKm.toFixed(2));

        await mileageModel.approveMileageRequest({
          logId: params.logId,
          approverId: profile.id,
          approvedKm: approvedKmFixed,
          reviewNotes: params.reviewNotes?.trim() || null,
        });

        if (targetLog?.user_id) {
          void pushModel.dispatchPushSafe({
            event: 'mileage.approved',
            title: '¡Kilometraje Autorizado!',
            body: `Se aprobaron +${approvedKmFixed} km (${targetLog.origin_name} → ${targetLog.destination_name}) en tu odómetro oficial.`,
            url: '/mileage',
            tag: `psmg-km-${params.logId}`,
            targetUserIds: [targetLog.user_id],
          });
        }

        setFeedback('¡Kilometraje autorizado y sumado al odómetro oficial!');
        await Promise.all([loadAll(), refreshProfile()]);
      } catch (err) {
        setError(normalizeError(err, 'Mileage.approve'));
      } finally {
        setReviewingId(null);
      }
    },
    [profile?.id, canApprove, pendingApprovals, loadAll, refreshProfile]
  );

  const rejectRequest = useCallback(
    async (logId: string, reason: string) => {
      if (!profile?.id || !canApprove) return;
      setReviewingId(logId);
      setError(null);
      setFeedback(null);

      try {
        const targetLog = pendingApprovals.find((l) => l.id === logId);
        const cleanReason = validateRejectionReason(reason, 'Mileage.reject');
        await mileageModel.rejectMileageRequest({
          logId,
          approverId: profile.id,
          reviewNotes: cleanReason,
        });

        if (targetLog?.user_id) {
          void pushModel.dispatchPushSafe({
            event: 'mileage.rejected',
            title: 'Solicitud de Km Rechazada',
            body: `Observación: ${cleanReason.slice(0, 140)}`,
            url: '/mileage',
            tag: `psmg-km-${logId}`,
            targetUserIds: [targetLog.user_id],
          });
        }

        setFeedback('Solicitud rechazada con observación.');
        await loadAll();
      } catch (err) {
        setError(normalizeError(err, 'Mileage.reject'));
      } finally {
        setReviewingId(null);
      }
    },
    [profile?.id, canApprove, pendingApprovals, loadAll]
  );

  const deletePendingRequest = useCallback(
    async (logId: string) => {
      setError(null);
      try {
        await mileageModel.deletePendingRequest(logId);
        setMyLogs((prev) => prev.filter((l) => l.id !== logId));
        setPendingApprovals((prev) => prev.filter((l) => l.id !== logId));
      } catch (err) {
        setError(normalizeError(err, 'Mileage.deletePending'));
      }
    },
    []
  );

  const stats = useMemo(() => {
    const approvedKm = Number(profile?.total_approved_km ?? 0);
    const pendingKm = myLogs
      .filter((l) => l.status === 'pending')
      .reduce((acc, l) => acc + l.calculated_km, 0);
    const yearPrefix = `${currentYear}-`;
    const yearApprovedKm = myLogs
      .filter((l) => l.status === 'approved' && l.ride_date.startsWith(yearPrefix))
      .reduce((acc, l) => acc + Number(l.approved_km ?? l.calculated_km), 0);

    return {
      approvedKm,
      pendingKm: Number(pendingKm.toFixed(2)),
      yearApprovedKm: Number(yearApprovedKm.toFixed(2)),
      currentYear,
    };
  }, [profile?.total_approved_km, myLogs, currentYear]);

  return {
    currentUserId: profile?.id ?? null,
    myLogs,
    pendingApprovals,
    myMotorcycles,
    officialRides,
    ranking,
    rankingPeriod,
    setRankingPeriod,
    stats,
    loading,
    calculatingRoute,
    saving,
    reviewingId,
    error,
    setError,
    feedback,
    canApprove,
    computeRoutePreview,
    submitMileageRequest,
    approveRequest,
    rejectRequest,
    deletePendingRequest,
    reload: loadAll,
  };
}
