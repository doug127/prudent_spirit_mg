import { useCallback, useEffect, useMemo, useState } from 'react';
import { rideModel, type DraftWaypointInput } from '../models/rideModel';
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
import { validateRideFields } from '../services/validationService';
import { useAuthController } from './AuthContext';
import type { Motorcycle, RideItem, RideStatus, RsvpStatus } from '../models/types';

export type RideTabFilter = 'upcoming' | 'history';

export function useRideController() {
  const { profile, hasPermission } = useAuthController();
  const [rides, setRides] = useState<RideItem[]>([]);
  const [myMotorcycles, setMyMotorcycles] = useState<Motorcycle[]>([]);
  const [tabFilter, setTabFilter] = useState<RideTabFilter>('upcoming');
  const [loading, setLoading] = useState(true);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rsvpBusyRideId, setRsvpBusyRideId] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const canPlanRides = hasPermission(PERMISSION_CODES.RIDES_PLAN);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rideList, bikeList] = await Promise.all([
        rideModel.listRides(),
        profile?.id ? userModel.listUserMotorcycles(profile.id) : Promise.resolve([]),
      ]);
      setRides(rideList);
      setMyMotorcycles(bikeList);
    } catch (err) {
      setError(normalizeError(err, 'Rides.loadData'));
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRides = useMemo(() => {
    if (tabFilter === 'upcoming') {
      return rides.filter(
        (r) => r.status === 'scheduled' || r.status === 'in_progress'
      );
    }
    return [...rides]
      .filter((r) => r.status === 'completed' || r.status === 'cancelled')
      .reverse();
  }, [rides, tabFilter]);

  const computeDraftRoute = useCallback(
    async (params: {
      origin: GeoLocationOption | null;
      waypoints: DraftWaypointInput[];
      destination: GeoLocationOption | null;
      isRoundTrip: boolean;
    }): Promise<CalculatedOsmRoute | null> => {
      if (!params.origin || !params.destination) {
        setError(
          createValidationError(
            'Selecciona primero el punto de encuentro y el destino final.',
            'Rides.computeRoute'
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
        setError(normalizeError(err, 'Rides.computeRoute'));
        return null;
      } finally {
        setCalculatingRoute(false);
      }
    },
    []
  );

  const publishRide = useCallback(
    async (params: {
      title: string;
      description: string;
      meetupAt: string;
      departureAt: string;
      origin: GeoLocationOption | null;
      waypoints: DraftWaypointInput[];
      destination: GeoLocationOption | null;
      isRoundTrip: boolean;
      calculatedRoute: CalculatedOsmRoute | null;
    }): Promise<boolean> => {
      if (!profile?.id || !canPlanRides) return false;
      setSaving(true);
      setError(null);

      try {
        const valid = validateRideFields(
          {
            title: params.title,
            description: params.description,
            meetupAt: params.meetupAt,
            departureAt: params.departureAt,
          },
          'Rides.create'
        );

        if (!params.origin || !params.destination) {
          throw createValidationError(
            'Debes definir el punto de encuentro y el destino en el mapa.',
            'Rides.create'
          );
        }

        let route = params.calculatedRoute;
        if (!route) {
          const points = [
            { lat: params.origin.lat, lng: params.origin.lng },
            ...params.waypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
            { lat: params.destination.lat, lng: params.destination.lng },
          ];
          route = await calculateOsmRoute(points, params.isRoundTrip);
        }

        await rideModel.createRide({
          creatorId: profile.id,
          title: valid.title,
          description: valid.description,
          meetupAt: valid.meetupAtIso,
          departureAt: valid.departureAtIso,
          originName: params.origin.shortName,
          originLat: params.origin.lat,
          originLng: params.origin.lng,
          destinationName: params.destination.shortName,
          destinationLat: params.destination.lat,
          destinationLng: params.destination.lng,
          estimatedDistanceKm: route.distanceKm,
          estimatedDurationMin: route.durationMin,
          isRoundTrip: params.isRoundTrip,
          routePolyline: route.encodedPolyline,
          waypoints: params.waypoints,
        });

        await loadData();
        return true;
      } catch (err) {
        setError(normalizeError(err, 'Rides.create'));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [profile?.id, canPlanRides, loadData]
  );

  const submitRsvp = useCallback(
    async (params: {
      rideId: string;
      rsvpStatus: RsvpStatus;
      motorcycleId: string | null;
      hasPillion: boolean;
    }) => {
      if (!profile?.id) return;
      setRsvpBusyRideId(params.rideId);
      setError(null);
      try {
        const defaultBikeId =
          params.motorcycleId ??
          myMotorcycles.find((b) => b.is_primary)?.id ??
          myMotorcycles[0]?.id ??
          null;

        await rideModel.upsertAttendance({
          rideId: params.rideId,
          userId: profile.id,
          rsvpStatus: params.rsvpStatus,
          motorcycleId: params.rsvpStatus === 'not_going' ? null : defaultBikeId,
          hasPillion: params.rsvpStatus === 'not_going' ? false : params.hasPillion,
        });
        await loadData();
      } catch (err) {
        setError(normalizeError(err, 'Rides.rsvp'));
      } finally {
        setRsvpBusyRideId(null);
      }
    },
    [profile?.id, myMotorcycles, loadData]
  );

  const changeRideStatus = useCallback(
    async (rideId: string, status: RideStatus) => {
      if (!profile?.id || !canPlanRides) return;
      setError(null);
      try {
        await rideModel.updateRideStatus({ rideId, status, actorId: profile.id });
        await loadData();
      } catch (err) {
        setError(normalizeError(err, 'Rides.updateStatus'));
      }
    },
    [profile?.id, canPlanRides, loadData]
  );

  const deleteRide = useCallback(
    async (rideId: string) => {
      if (!profile?.id || !canPlanRides) return;
      setError(null);
      try {
        await rideModel.deleteRide(rideId, profile.id);
        setRides((prev) => prev.filter((r) => r.id !== rideId));
      } catch (err) {
        setError(normalizeError(err, 'Rides.delete'));
      }
    },
    [profile?.id, canPlanRides]
  );

  return {
    currentUserId: profile?.id ?? null,
    rides: filteredRides,
    myMotorcycles,
    tabFilter,
    setTabFilter,
    loading,
    calculatingRoute,
    saving,
    rsvpBusyRideId,
    error,
    setError,
    canPlanRides,
    computeDraftRoute,
    publishRide,
    submitRsvp,
    changeRideStatus,
    deleteRide,
    reload: loadData,
  };
}
