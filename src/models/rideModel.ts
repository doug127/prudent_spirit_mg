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
      waypoints: [...(ride.waypoints ?? [])].sort((a, b) => a.step_order - b.step_order),
      attendees: ride.attendees ?? [],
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
    estimatedDurationMin: number | null;
    isRoundTrip: boolean;
    routePolyline: string;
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
        estimated_duration_min: params.estimatedDurationMin,
        is_round_trip: params.isRoundTrip,
        route_polyline: params.routePolyline,
        status: 'scheduled',
      })
      .select('id, title, estimated_distance_km')
      .single();

    if (error) throw error;

    if (params.waypoints.length > 0) {
      const wpRows = params.waypoints.map((wp, index) => ({
        ride_id: created.id,
        step_order: index + 1,
        name: wp.name.trim(),
        stop_type: wp.stop_type,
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
        distance_km: created.estimated_distance_km,
        waypoints_count: params.waypoints.length,
      },
    });

    return created.id;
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
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('ride_attendees').upsert(
      {
        ride_id: params.rideId,
        user_id: params.userId,
        rsvp_status: params.rsvpStatus,
        motorcycle_id: params.motorcycleId,
        has_pillion: params.hasPillion,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'ride_id,user_id' }
    );

    if (error) throw error;
  },
};
