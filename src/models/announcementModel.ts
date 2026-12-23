import { supabase } from './supabaseClient';
import { auditModel } from './auditModel';
import type { AnnouncementCategory, AnnouncementItem } from './types';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export const announcementModel = {
  async listAnnouncements(): Promise<AnnouncementItem[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('announcements')
      .select(
        `
        *,
        author:profiles!announcements_author_id_fkey(
          id, full_name, biker_nickname, avatar_url, system_role, rank:ranks(*)
        ),
        acks:announcement_acks(
          announcement_id,
          user_id,
          acknowledged_at,
          user:profiles!announcement_acks_user_id_fkey(
            id, full_name, biker_nickname, avatar_url
          )
        )
      `
      )
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;
    return ((data ?? []) as unknown as AnnouncementItem[]).map((item) => ({
      ...item,
      acks: item.acks ?? [],
    }));
  },

  async uploadFlyer(authorId: string, blob: Blob): Promise<string> {
    const client = requireSupabase();
    const filePath = `${authorId}/${Date.now()}_flyer.webp`;
    const { error } = await client.storage.from('announcements').upload(filePath, blob, {
      contentType: 'image/webp',
      upsert: true,
    });
    if (error) throw error;

    const { data } = client.storage.from('announcements').getPublicUrl(filePath);
    return data.publicUrl;
  },

  async createAnnouncement(params: {
    authorId: string;
    title: string;
    body: string;
    category: AnnouncementCategory;
    eventDate: string | null;
    locationName: string | null;
    imageUrl: string | null;
    isPinned: boolean;
  }): Promise<void> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('announcements')
      .insert({
        author_id: params.authorId,
        title: params.title,
        body: params.body,
        category: params.category,
        event_date: params.eventDate,
        location_name: params.locationName,
        image_url: params.imageUrl,
        is_pinned: params.isPinned,
      })
      .select('id, title, category, is_pinned')
      .single();

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.authorId,
      action: 'announcement.created',
      targetTable: 'announcements',
      targetId: data.id,
      metadata: {
        title: data.title,
        category: data.category,
        is_pinned: data.is_pinned,
      },
    });
  },

  async togglePin(params: {
    announcementId: string;
    isPinned: boolean;
    actorId: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('announcements')
      .update({ is_pinned: params.isPinned })
      .eq('id', params.announcementId);

    if (error) throw error;

    await auditModel.logAction({
      actorId: params.actorId,
      action: params.isPinned ? 'announcement.pinned' : 'announcement.unpinned',
      targetTable: 'announcements',
      targetId: params.announcementId,
    });
  },

  async deleteAnnouncement(announcementId: string, actorId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('announcements')
      .delete()
      .eq('id', announcementId);

    if (error) throw error;

    await auditModel.logAction({
      actorId,
      action: 'announcement.deleted',
      targetTable: 'announcements',
      targetId: announcementId,
    });
  },

  async acknowledge(announcementId: string, userId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('announcement_acks').upsert(
      {
        announcement_id: announcementId,
        user_id: userId,
      },
      { onConflict: 'announcement_id,user_id' }
    );
    if (error) throw error;
  },

  async unacknowledge(announcementId: string, userId: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('announcement_acks')
      .delete()
      .eq('announcement_id', announcementId)
      .eq('user_id', userId);
    if (error) throw error;
  },
};
