import { supabase } from './supabaseClient';
import { auditModel } from './auditModel';
import type { Motorcycle, ProfileWithRank, Rank } from './types';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export const userModel = {
  async getProfileWithRank(userId: string): Promise<ProfileWithRank | null> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .select('*, rank:ranks(*)')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;
    return data as ProfileWithRank | null;
  },

  async listProfilesWithRanks(): Promise<ProfileWithRank[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .select('*, rank:ranks(*)')
      .order('is_active', { ascending: false })
      .order('full_name', { ascending: true });

    if (error) throw error;
    const list = (data ?? []) as ProfileWithRank[];
    return list.sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      const orderA = a.rank?.hierarchy_order ?? 999;
      const orderB = b.rank?.hierarchy_order ?? 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.full_name.localeCompare(b.full_name);
    });
  },

  async updateOwnProfile(
    userId: string,
    payload: {
      full_name: string;
      biker_nickname: string | null;
      phone: string | null;
      avatar_url?: string | null;
    }
  ): Promise<ProfileWithRank> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('profiles')
      .update({
        full_name: payload.full_name.trim(),
        biker_nickname: payload.biker_nickname?.trim() || null,
        phone: payload.phone?.trim() || null,
        ...(payload.avatar_url !== undefined ? { avatar_url: payload.avatar_url } : {}),
      })
      .eq('id', userId)
      .select('*, rank:ranks(*)')
      .single();

    if (error) throw error;
    return data as ProfileWithRank;
  },

  async uploadAvatar(userId: string, blob: Blob): Promise<string> {
    const client = requireSupabase();
    const filePath = `${userId}/avatar.webp`;
    const { error } = await client.storage.from('avatars').upload(filePath, blob, {
      contentType: 'image/webp',
      upsert: true,
    });
    if (error) throw error;

    const { data } = client.storage.from('avatars').getPublicUrl(filePath);
    return `${data.publicUrl}?t=${Date.now()}`;
  },

  async updateMemberRankOrStatus(params: {
    targetUserId: string;
    rankId?: string | null;
    isActive?: boolean;
    actorId: string;
  }): Promise<void> {
    const client = requireSupabase();
    const updateData: Record<string, unknown> = {};
    if (params.rankId !== undefined) updateData.rank_id = params.rankId;
    if (params.isActive !== undefined) updateData.is_active = params.isActive;

    const { error } = await client
      .from('profiles')
      .update(updateData)
      .eq('id', params.targetUserId);

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.actorId,
      action:
        params.isActive !== undefined ? 'member.status_updated' : 'member.rank_updated',
      targetTable: 'profiles',
      targetId: params.targetUserId,
      metadata: updateData,
    });

    // Si acaba de ser aprobado (isActive === true), disparar correo de bienvenida sin redirecciones
    if (params.isActive === true) {
      try {
        await client.functions.invoke('send-welcome-email', {
          body: { targetUserId: params.targetUserId },
        });
      } catch (emailErr) {
        console.warn('No se pudo despachar correo de bienvenida:', emailErr);
      }
    }
  },

  async listRanks(): Promise<Rank[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('ranks')
      .select('*')
      .order('hierarchy_order', { ascending: true });

    if (error) throw error;
    return (data ?? []) as Rank[];
  },

  async createRank(params: {
    name: string;
    hierarchy_order: number;
    badge_color: string;
    actorId: string;
  }): Promise<Rank> {
    const client = requireSupabase();
    const code = params.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');

    const { data, error } = await client
      .from('ranks')
      .insert({
        code: `${code}_${Date.now().toString().slice(-4)}`,
        name: params.name.trim(),
        hierarchy_order: params.hierarchy_order,
        badge_color: params.badge_color,
      })
      .select('*')
      .single();

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.actorId,
      action: 'rank.created',
      targetTable: 'ranks',
      targetId: data.id,
      metadata: { name: data.name, hierarchy_order: data.hierarchy_order },
    });

    return data as Rank;
  },

  async listUserMotorcycles(userId: string): Promise<Motorcycle[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('motorcycles')
      .select('*')
      .eq('user_id', userId)
      .order('is_primary', { ascending: false })
      .order('created_at', { ascending: true });

    if (error) throw error;
    return (data ?? []) as Motorcycle[];
  },

  async createMotorcycle(params: {
    userId: string;
    brand: string;
    model: string;
    displacement_cc: number | null;
    plate_number: string | null;
    is_primary: boolean;
  }): Promise<Motorcycle> {
    const client = requireSupabase();

    if (params.is_primary) {
      await client
        .from('motorcycles')
        .update({ is_primary: false })
        .eq('user_id', params.userId);
    }

    const { data, error } = await client
      .from('motorcycles')
      .insert({
        user_id: params.userId,
        brand: params.brand.trim(),
        model: params.model.trim(),
        displacement_cc: params.displacement_cc,
        plate_number: params.plate_number?.trim().toUpperCase() || null,
        is_primary: params.is_primary,
      })
      .select('*')
      .single();

    if (error) throw error;
    return data as Motorcycle;
  },

  async setPrimaryMotorcycle(userId: string, motorcycleId: string): Promise<void> {
    const client = requireSupabase();
    const { error: resetErr } = await client
      .from('motorcycles')
      .update({ is_primary: false })
      .eq('user_id', userId);
    if (resetErr) throw resetErr;

    const { error } = await client
      .from('motorcycles')
      .update({ is_primary: true })
      .eq('id', motorcycleId)
      .eq('user_id', userId);
    if (error) throw error;
  },

  async deleteMotorcycle(motorcycleId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('motorcycles').delete().eq('id', motorcycleId);
    if (error) throw error;
  },
};
