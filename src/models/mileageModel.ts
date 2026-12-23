import { supabase } from './supabaseClient';
import { auditModel } from './auditModel';
import type {
  MileageLogItem,
  MileageRankingRow,
  MileageWaypointPoint,
  ProfileWithRank,
} from './types';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

const MILEAGE_SELECT = `
  *,
  user:profiles!mileage_logs_user_id_fkey(
    id, full_name, biker_nickname, avatar_url, system_role, rank:ranks(*)
  ),
  reviewer:profiles!mileage_logs_reviewed_by_fkey(
    id, full_name, biker_nickname
  ),
  motorcycle:motorcycles(id, brand, model, displacement_cc, plate_number),
  ride:rides(id, title)
`;

function normalizeLog(row: unknown): MileageLogItem {
  const item = row as MileageLogItem;
  return {
    ...item,
    calculated_km: Number(item.calculated_km),
    approved_km: item.approved_km !== null ? Number(item.approved_km) : null,
    waypoints_json: Array.isArray(item.waypoints_json) ? item.waypoints_json : [],
  };
}

export const mileageModel = {
  async listMyMileageLogs(userId: string): Promise<MileageLogItem[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('mileage_logs')
      .select(MILEAGE_SELECT)
      .eq('user_id', userId)
      .order('ride_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data ?? []).map(normalizeLog);
  },

  async listPendingApprovals(): Promise<MileageLogItem[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('mileage_logs')
      .select(MILEAGE_SELECT)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data ?? []).map(normalizeLog);
  },

  async getRanking(period: 'year' | 'all', year: number): Promise<MileageRankingRow[]> {
    const client = requireSupabase();

    const [profilesRes, logsRes] = await Promise.all([
      client
        .from('profiles')
        .select('*, rank:ranks(*)')
        .eq('is_active', true)
        .eq('is_visible_in_ranking', true),
      period === 'year'
        ? client
            .from('mileage_logs')
            .select('user_id, approved_km, calculated_km, ride_date')
            .eq('status', 'approved')
            .gte('ride_date', `${year}-01-01`)
            .lte('ride_date', `${year}-12-31`)
        : client
            .from('mileage_logs')
            .select('user_id, approved_km, calculated_km')
            .eq('status', 'approved'),
    ]);

    if (profilesRes.error) throw profilesRes.error;
    if (logsRes.error) throw logsRes.error;

    const totals = new Map<string, { km: number; count: number }>();
    for (const row of logsRes.data ?? []) {
      const prev = totals.get(row.user_id) ?? { km: 0, count: 0 };
      const kmVal = Number(row.approved_km ?? row.calculated_km ?? 0);
      totals.set(row.user_id, {
        km: Number((prev.km + kmVal).toFixed(2)),
        count: prev.count + 1,
      });
    }

    const profiles = (profilesRes.data ?? []) as ProfileWithRank[];
    return profiles
      .map((profile) => {
        const entry = totals.get(profile.id);
        const totalKm =
          period === 'all'
            ? Number(profile.total_approved_km ?? entry?.km ?? 0)
            : entry?.km ?? 0;
        return {
          profile,
          totalKm,
          tripsCount: entry?.count ?? 0,
        };
      })
      .sort((a, b) => {
        if (b.totalKm !== a.totalKm) return b.totalKm - a.totalKm;
        return a.profile.full_name.localeCompare(b.profile.full_name);
      });
  },

  async createMileageRequest(params: {
    userId: string;
    motorcycleId: string | null;
    rideId: string | null;
    rideDate: string;
    originName: string;
    originLat: number;
    originLng: number;
    destinationName: string;
    destinationLat: number;
    destinationLng: number;
    waypoints: MileageWaypointPoint[];
    isRoundTrip: boolean;
    calculatedKm: number;
    routePolyline: string;
    memberNotes: string | null;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('mileage_logs').insert({
      user_id: params.userId,
      motorcycle_id: params.motorcycleId,
      ride_id: params.rideId,
      ride_date: params.rideDate,
      origin_name: params.originName,
      origin_lat: params.originLat,
      origin_lng: params.originLng,
      destination_name: params.destinationName,
      destination_lat: params.destinationLat,
      destination_lng: params.destinationLng,
      waypoints_json: params.waypoints,
      is_round_trip: params.isRoundTrip,
      calculated_km: params.calculatedKm,
      route_polyline: params.routePolyline,
      member_notes: params.memberNotes,
      status: 'pending',
    });

    if (error) throw error;
  },

  async approveMileageRequest(params: {
    logId: string;
    approverId: string;
    approvedKm: number;
    reviewNotes: string | null;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('mileage_logs')
      .update({
        status: 'approved',
        approved_km: params.approvedKm,
        reviewed_by: params.approverId,
        reviewed_at: new Date().toISOString(),
        review_notes: params.reviewNotes,
      })
      .eq('id', params.logId)
      .eq('status', 'pending');

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.approverId,
      action: 'mileage.approved',
      targetTable: 'mileage_logs',
      targetId: params.logId,
      metadata: {
        approved_km: params.approvedKm,
        review_notes: params.reviewNotes,
      },
    });
  },

  async rejectMileageRequest(params: {
    logId: string;
    approverId: string;
    reviewNotes: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('mileage_logs')
      .update({
        status: 'rejected',
        reviewed_by: params.approverId,
        reviewed_at: new Date().toISOString(),
        review_notes: params.reviewNotes,
      })
      .eq('id', params.logId)
      .eq('status', 'pending');

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.approverId,
      action: 'mileage.rejected',
      targetTable: 'mileage_logs',
      targetId: params.logId,
      metadata: { review_notes: params.reviewNotes },
    });
  },

  async deletePendingRequest(logId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('mileage_logs')
      .delete()
      .eq('id', logId)
      .eq('status', 'pending');
    if (error) throw error;
  },
};
