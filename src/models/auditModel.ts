import { supabase } from './supabaseClient';
import type { AuditLog, SystemRole } from './types';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export const auditModel = {
  async logAction(params: {
    actorId: string;
    action: string;
    targetTable?: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.from('audit_logs').insert({
      actor_id: params.actorId,
      action: params.action,
      target_table: params.targetTable ?? null,
      target_id: params.targetId ?? null,
      metadata: params.metadata ?? {},
    });
    if (error) {
      console.error('Error registrando audit_log:', error.message);
    }
  },

  async listRecentLogs(limit = 40): Promise<AuditLog[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('audit_logs')
      .select(
        'id, actor_id, action, target_table, target_id, metadata, created_at, actor:profiles!audit_logs_actor_id_fkey(id, full_name, biker_nickname)'
      )
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data ?? []) as unknown as AuditLog[];
  },

  async updateUserSystemRole(params: {
    targetUserId: string;
    newRole: SystemRole;
    actorId: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('profiles')
      .update({ system_role: params.newRole })
      .eq('id', params.targetUserId);

    if (error) throw error;

    await this.logAction({
      actorId: params.actorId,
      action: 'system_role.updated',
      targetTable: 'profiles',
      targetId: params.targetUserId,
      metadata: { new_role: params.newRole },
    });
  },

  async updateRankingVisibility(params: {
    targetUserId: string;
    visible: boolean;
    actorId: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('profiles')
      .update({ is_visible_in_ranking: params.visible })
      .eq('id', params.targetUserId);

    if (error) throw error;

    await this.logAction({
      actorId: params.actorId,
      action: 'profile.ranking_visibility_updated',
      targetTable: 'profiles',
      targetId: params.targetUserId,
      metadata: { is_visible_in_ranking: params.visible },
    });
  },
};
