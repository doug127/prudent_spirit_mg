import { useCallback, useEffect, useMemo, useState } from 'react';
import { rideModel, type DraftWaypointInput } from '../models/rideModel';
import { pushModel } from '../models/pushModel';
import { userModel } from '../models/userModel';
import { PERMISSION_CODES } from '../models/permissionModel';
import {
  calculateItineraryRoutes,
  type CalculatedItineraryBundle,
  type GeoLocationOption,
} from '../services/osmRoutingService';
import {
  createValidationError,
  normalizeError,
  type AppError,
} from '../services/errorService';
import { validateRideFields } from '../services/validationService';
import { useAuthController } from './AuthContext';
import type {
  Motorcycle,
  RideItem,
  RideStatus,
  RsvpStatus,
  WaypointStopType,
} from '../models/types';

export type RideTabFilter = 'upcoming' | 'history';
export type AppendPlacementMode = 'before_destination' | 'extend_destination';

export function useRideController() {
  const { profile, hasPermission } = useAuthController();
  const [rides, setRides] = useState<RideItem[]>([]);
  const [myMotorcycles, setMyMotorcycles] = useState<Motorcycle[]>([]);
  const [tabFilter, setTabFilter] = useState<RideTabFilter>('upcoming');
  const [loading, setLoading] = useState(true);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingItineraryRideId, setUpdatingItineraryRideId] = useState<string | null>(
    null
  );
  const [rsvpBusyRideId, setRsvpBusyRideId] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const canPlanRides = hasPermission(PERMISSION_CODES.RIDES_PLAN);
  const canManageFormation = hasPermission(PERMISSION_CODES.RIDES_FORMATION);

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
      return [...rides]
        .filter((r) => r.status === 'scheduled' || r.status === 'in_progress')
        .sort((a, b) => {
          if (a.status !== b.status) {
            return a.status === 'in_progress' ? -1 : 1;
          }
          return new Date(a.meetup_at).getTime() - new Date(b.meetup_at).getTime();
        });
    }
    return [...rides]
      .filter((r) => r.status === 'completed' || r.status === 'cancelled')
      .sort(
        (a, b) => new Date(b.meetup_at).getTime() - new Date(a.meetup_at).getTime()
      );
  }, [rides, tabFilter]);

  const computeDraftRoute = useCallback(
    async (params: {
      origin: GeoLocationOption | null;
      waypoints: DraftWaypointInput[];
      destination: GeoLocationOption | null;
      isRoundTrip: boolean;
    }): Promise<CalculatedItineraryBundle | null> => {
      if (!params.origin || !params.destination) {
        setError(
          createValidationError(
            'Selecciona primero el punto de encuentro inicial y el punto de cierre/destino.',
            'Rides.computeRoute'
          )
        );
        return null;
      }

      setCalculatingRoute(true);
      setError(null);
      try {
        return await calculateItineraryRoutes({
          origin: { lat: params.origin.lat, lng: params.origin.lng },
          waypoints: params.waypoints,
          destination: { lat: params.destination.lat, lng: params.destination.lng },
          isRoundTrip: params.isRoundTrip,
        });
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
      calculatedBundle: CalculatedItineraryBundle | null;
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
            'Debes definir el punto de encuentro y el cierre/destino en el mapa.',
            'Rides.create'
          );
        }

        const bundle =
          params.calculatedBundle ??
          (await calculateItineraryRoutes({
            origin: { lat: params.origin.lat, lng: params.origin.lng },
            waypoints: params.waypoints,
            destination: { lat: params.destination.lat, lng: params.destination.lng },
            isRoundTrip: params.isRoundTrip,
          }));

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
          estimatedDistanceKm: bundle.baseRoute.distanceKm,
          optionalDistanceKm: bundle.optionalDistanceKm,
          estimatedDurationMin: bundle.fullRoute.durationMin,
          isRoundTrip: params.isRoundTrip,
          routePolyline: bundle.baseRoute.encodedPolyline,
          fullRoutePolyline: bundle.fullRoute.encodedPolyline,
          waypoints: params.waypoints,
        });

        void pushModel.dispatchPushSafe({
          event: 'ride.created',
          title: `Nueva Rodada: ${valid.title}`,
          body: `${params.origin.shortName} → ${params.destination.shortName} (${bundle.baseRoute.distanceKm} km). Confirma tu asistencia.`,
          url: '/rides',
          tag: 'psmg-ride',
          excludeSelf: true,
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

  // Agregar nuevos tramos o salidas opcionales/obligatorias durante una rodada existente
  const addPointToExistingRide = useCallback(
    async (params: {
      ride: RideItem;
      location: GeoLocationOption;
      stopType: WaypointStopType;
      isOptional: boolean;
      returnToAnchorAfter: boolean;
      placementMode: AppendPlacementMode;
    }): Promise<boolean> => {
      if (!profile?.id || !canPlanRides) return false;
      setUpdatingItineraryRideId(params.ride.id);
      setError(null);

      try {
        const existingWaypoints: DraftWaypointInput[] = params.ride.waypoints.map(
          (w) => ({
            name: w.name,
            stop_type: w.stop_type,
            is_optional: w.is_optional,
            lat: Number(w.lat),
            lng: Number(w.lng),
          })
        );

        let nextDestination = {
          name: params.ride.destination_name,
          lat: Number(params.ride.destination_lat),
          lng: Number(params.ride.destination_lng),
        };

        let nextWaypoints: DraftWaypointInput[] = [];

        if (params.placementMode === 'extend_destination' && !params.isOptional) {
          // El destino actual pasa a ser un punto del itinerario (ej. Hotel), y el nuevo punto pasa al cierre
          const previousAnchor: DraftWaypointInput = {
            name: nextDestination.name,
            stop_type: 'destination_leg',
            is_optional: false,
            lat: nextDestination.lat,
            lng: nextDestination.lng,
          };

          if (params.returnToAnchorAfter) {
            // Hotel -> Nuevo Punto Turístico -> Retorno al Hotel (el Hotel queda como cierre actual)
            nextWaypoints = [
              ...existingWaypoints,
              previousAnchor,
              {
                name: params.location.shortName,
                stop_type: params.stopType,
                is_optional: false,
                lat: params.location.lat,
                lng: params.location.lng,
              },
            ];
            nextDestination = {
              name: `Retorno: ${previousAnchor.name}`,
              lat: previousAnchor.lat,
              lng: previousAnchor.lng,
            };
          } else {
            nextWaypoints = [...existingWaypoints, previousAnchor];
            nextDestination = {
              name: params.location.shortName,
              lat: params.location.lat,
              lng: params.location.lng,
            };
          }
        } else {
          // Insertar antes del destino/cierre final (soporta obligatorios y opcionales + retorno al punto previo)
          const anchorBefore =
            existingWaypoints.length > 0
              ? existingWaypoints[existingWaypoints.length - 1]
              : {
                  name: params.ride.origin_name,
                  lat: Number(params.ride.origin_lat),
                  lng: Number(params.ride.origin_lng),
                };

          nextWaypoints = [
            ...existingWaypoints,
            {
              name: params.location.shortName,
              stop_type: params.stopType,
              is_optional: params.isOptional,
              lat: params.location.lat,
              lng: params.location.lng,
            },
          ];

          if (params.returnToAnchorAfter) {
            nextWaypoints.push({
              name: `Retorno a ${anchorBefore.name}`,
              stop_type: 'return_point',
              is_optional: params.isOptional,
              lat: anchorBefore.lat,
              lng: anchorBefore.lng,
            });
          }
        }

        const bundle = await calculateItineraryRoutes({
          origin: {
            lat: Number(params.ride.origin_lat),
            lng: Number(params.ride.origin_lng),
          },
          waypoints: nextWaypoints,
          destination: {
            lat: nextDestination.lat,
            lng: nextDestination.lng,
          },
          isRoundTrip: params.ride.is_round_trip,
        });

        await rideModel.replaceRideItinerary({
          rideId: params.ride.id,
          actorId: profile.id,
          destinationName: nextDestination.name,
          destinationLat: nextDestination.lat,
          destinationLng: nextDestination.lng,
          estimatedDistanceKm: bundle.baseRoute.distanceKm,
          optionalDistanceKm: bundle.optionalDistanceKm,
          estimatedDurationMin: bundle.fullRoute.durationMin,
          routePolyline: bundle.baseRoute.encodedPolyline,
          fullRoutePolyline: bundle.fullRoute.encodedPolyline,
          waypoints: nextWaypoints,
        });

        await loadData();
        return true;
      } catch (err) {
        setError(normalizeError(err, 'Rides.appendPoint'));
        return false;
      } finally {
        setUpdatingItineraryRideId(null);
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
      completedOptionalWaypointIds?: string[];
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
          completedOptionalWaypointIds: params.completedOptionalWaypointIds,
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
    updatingItineraryRideId,
    rsvpBusyRideId,
    error,
    setError,
    canPlanRides,
    canManageFormation,
    computeDraftRoute,
    publishRide,
    addPointToExistingRide,
    submitRsvp,
    changeRideStatus,
    deleteRide,
    reload: loadData,
  };
}
