import { supabase } from './supabaseClient';
import type {
  FormationType,
  LaneSide,
  Motorcycle,
  ProfileWithRank,
  RideFormationSlot,
  RideItem,
  TacticalRole,
} from './types';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export interface ClubMemberWithBike {
  profile: ProfileWithRank;
  primaryBike: Pick<
    Motorcycle,
    'id' | 'brand' | 'model' | 'displacement_cc' | 'plate_number'
  > | null;
}

export interface FormationDraftSlotInput {
  user_id: string;
  motorcycle_id: string | null;
  position_number: number;
  lane_side: LaneSide;
  tactical_role: TacticalRole;
  notes: string | null;
}

export const formationModel = {
  async getFormationBundle(rideId: string): Promise<{
    ride: RideItem;
    slots: RideFormationSlot[];
    activeClubMembers: ClubMemberWithBike[];
  }> {
    const client = requireSupabase();

    const [rideRes, slotsRes, membersRes, bikesRes] = await Promise.all([
      client
        .from('rides')
        .select(
          `
          *,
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
        .eq('id', rideId)
        .single(),

      client
        .from('ride_formations')
        .select(
          `
          *,
          user:profiles!ride_formations_user_id_fkey(
            id, full_name, biker_nickname, avatar_url, system_role, rank:ranks(*)
          ),
          motorcycle:motorcycles(id, brand, model, displacement_cc, plate_number)
        `
        )
        .eq('ride_id', rideId)
        .order('position_number', { ascending: true }),

      client
        .from('profiles')
        .select('*, rank:ranks(*)')
        .eq('is_active', true)
        .order('full_name', { ascending: true }),

      client
        .from('motorcycles')
        .select('id, user_id, brand, model, displacement_cc, plate_number, is_primary')
        .order('is_primary', { ascending: false }),
    ]);

    if (rideRes.error) throw rideRes.error;
    if (slotsRes.error) throw slotsRes.error;
    if (membersRes.error) throw membersRes.error;
    if (bikesRes.error) throw bikesRes.error;

    const bikesByUser = new Map<
      string,
      Pick<Motorcycle, 'id' | 'brand' | 'model' | 'displacement_cc' | 'plate_number'>
    >();
    for (const b of bikesRes.data ?? []) {
      if (!bikesByUser.has(b.user_id)) {
        bikesByUser.set(b.user_id, {
          id: b.id,
          brand: b.brand,
          model: b.model,
          displacement_cc: b.displacement_cc,
          plate_number: b.plate_number,
        });
      }
    }

    const activeClubMembers: ClubMemberWithBike[] = (
      (membersRes.data ?? []) as ProfileWithRank[]
    ).map((prof) => ({
      profile: prof,
      primaryBike: bikesByUser.get(prof.id) ?? null,
    }));

    const ride = rideRes.data as unknown as RideItem;
    return {
      ride: {
        ...ride,
        optional_distance_km: Number(ride.optional_distance_km ?? 0),
        waypoints: ride.waypoints ?? [],
        attendees: ride.attendees ?? [],
      },
      slots: (slotsRes.data ?? []) as unknown as RideFormationSlot[],
      activeClubMembers,
    };
  },

  async saveFormation(params: {
    rideId: string;
    formationType: FormationType;
    publish: boolean;
    slots: FormationDraftSlotInput[];
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.rpc('save_ride_formation', {
      p_ride_id: params.rideId,
      p_formation_type: params.formationType,
      p_publish: params.publish,
      p_slots: params.slots,
    });

    if (error) throw error;
  },
};
