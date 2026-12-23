import { supabase } from './supabaseClient';
import { auditModel } from './auditModel';
import type {
  RideItem,
  RideStatus,
  RsvpStatus,
  WaypointStopType,
} from './types';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export interface DraftWaypointInput {
  name: string;
  stop_type: WaypointStopType;
  is_optional: boolean;
  lat: number;
  lng: number;
}

export const rideModel = {
  async listRides(): Promise<RideItem[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('rides')
      .select(
        `
        *,
        creator:profiles!rides_created_by_fkey(id, full_name, biker_nickname),
        waypoints:ride_waypoints(*),
        attendees:ride_attendees(
          *,
          user:profiles!ride_attendees_user_id_fkey(
            id, full_name, biker_nickname, avatar_url, system_role, rank:ranks(*)
          ),
          motorcycle:motorcycles(id, brand, model, displacement_cc, plate_number)
        )
      `
      )
      .order('meetup_at', { ascending: true });

    if (error) throw error;

    return ((data ?? []) as unknown as RideItem[]).map((ride) => ({
      ...ride,
      optional_distance_km: Number(ride.optional_distance_km ?? 0),
      waypoints: [...(ride.waypoints ?? [])]
        .map((w) => ({ ...w, is_optional: Boolean(w.is_optional) }))
        .sort((a, b) => a.step_order - b.step_order),
      attendees: (ride.attendees ?? []).map((a) => ({
        ...a,
        completed_optional_waypoint_ids: a.completed_optional_waypoint_ids ?? [],
      })),
    }));
  },

  async createRide(params: {
    creatorId: string;
    title: string;
    description: string | null;
    meetupAt: string;
    departureAt: string;
    originName: string;
    originLat: number;
    originLng: number;
    destinationName: string;
    destinationLat: number;
    destinationLng: number;
    estimatedDistanceKm: number;
    optionalDistanceKm: number;
    estimatedDurationMin: number | null;
    isRoundTrip: boolean;
    routePolyline: string;
    fullRoutePolyline: string;
    waypoints: DraftWaypointInput[];
  }): Promise<string> {
    const client = requireSupabase();

    const { data: created, error } = await client
      .from('rides')
      .insert({
        created_by: params.creatorId,
        title: params.title,
        description: params.description,
        meetup_at: params.meetupAt,
        departure_at: params.departureAt,
        origin_name: params.originName,
        origin_lat: params.originLat,
        origin_lng: params.originLng,
        destination_name: params.destinationName,
        destination_lat: params.destinationLat,
        destination_lng: params.destinationLng,
        estimated_distance_km: params.estimatedDistanceKm,
        optional_distance_km: params.optionalDistanceKm,
        estimated_duration_min: params.estimatedDurationMin,
        is_round_trip: params.isRoundTrip,
        route_polyline: params.routePolyline,
        full_route_polyline: params.fullRoutePolyline,
        status: 'scheduled',
      })
      .select('id, title, estimated_distance_km, optional_distance_km')
      .single();

    if (error) throw error;

    if (params.waypoints.length > 0) {
      const wpRows = params.waypoints.map((wp, index) => ({
        ride_id: created.id,
        step_order: index + 1,
        name: wp.name.trim(),
        stop_type: wp.stop_type,
        is_optional: wp.is_optional,
        lat: wp.lat,
        lng: wp.lng,
      }));

      const { error: wpErr } = await client.from('ride_waypoints').insert(wpRows);
      if (wpErr) throw wpErr;
    }

    await auditModel.logAction({
      actorId: params.creatorId,
      action: 'ride.created',
      targetTable: 'rides',
      targetId: created.id,
      metadata: {
        title: created.title,
        base_distance_km: created.estimated_distance_km,
        optional_distance_km: created.optional_distance_km,
        waypoints_count: params.waypoints.length,
      },
    });

    return created.id;
  },

  async replaceRideItinerary(params: {
    rideId: string;
    actorId: string;
    destinationName: string;
    destinationLat: number;
    destinationLng: number;
    estimatedDistanceKm: number;
    optionalDistanceKm: number;
    estimatedDurationMin: number | null;
    routePolyline: string;
    fullRoutePolyline: string;
    waypoints: DraftWaypointInput[];
  }): Promise<void> {
    const client = requireSupabase();

    const { error: rideErr } = await client
      .from('rides')
      .update({
        destination_name: params.destinationName,
        destination_lat: params.destinationLat,
        destination_lng: params.destinationLng,
        estimated_distance_km: params.estimatedDistanceKm,
        optional_distance_km: params.optionalDistanceKm,
        estimated_duration_min: params.estimatedDurationMin,
        route_polyline: params.routePolyline,
        full_route_polyline: params.fullRoutePolyline,
      })
      .eq('id', params.rideId);

    if (rideErr) throw rideErr;

    const { error: delErr } = await client
      .from('ride_waypoints')
      .delete()
      .eq('ride_id', params.rideId);
    if (delErr) throw delErr;

    if (params.waypoints.length > 0) {
      const wpRows = params.waypoints.map((wp, index) => ({
        ride_id: params.rideId,
        step_order: index + 1,
        name: wp.name.trim(),
        stop_type: wp.stop_type,
        is_optional: wp.is_optional,
        lat: wp.lat,
        lng: wp.lng,
      }));
      const { error: insErr } = await client.from('ride_waypoints').insert(wpRows);
      if (insErr) throw insErr;
    }

    await auditModel.logAction({
      actorId: params.actorId,
      action: 'ride.itinerary_updated',
      targetTable: 'rides',
      targetId: params.rideId,
      metadata: {
        base_distance_km: params.estimatedDistanceKm,
        optional_distance_km: params.optionalDistanceKm,
        waypoints_count: params.waypoints.length,
      },
    });
  },

  async updateRideStatus(params: {
    rideId: string;
    status: RideStatus;
    actorId: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('rides')
      .update({ status: params.status })
      .eq('id', params.rideId);

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.actorId,
      action: 'ride.status_updated',
      targetTable: 'rides',
      targetId: params.rideId,
      metadata: { status: params.status },
    });
  },

  async deleteRide(rideId: string, actorId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('rides').delete().eq('id', rideId);
    if (error) throw error;

    await auditModel.logAction({
      actorId,
      action: 'ride.deleted',
      targetTable: 'rides',
      targetId: rideId,
    });
  },

  async upsertAttendance(params: {
    rideId: string;
    userId: string;
    rsvpStatus: RsvpStatus;
    motorcycleId: string | null;
    hasPillion: boolean;
    completedOptionalWaypointIds?: string[];
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('ride_attendees').upsert(
      {
        ride_id: params.rideId,
        user_id: params.userId,
        rsvp_status: params.rsvpStatus,
        motorcycle_id: params.motorcycleId,
        has_pillion: params.hasPillion,
        completed_optional_waypoint_ids:
          params.rsvpStatus === 'not_going'
            ? []
            : params.completedOptionalWaypointIds ?? [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'ride_id,user_id' }
    );

    if (error) throw error;
  },
};
