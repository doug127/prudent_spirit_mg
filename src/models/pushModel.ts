import { supabase } from './supabaseClient';

export type PushDevicePlatform = 'android' | 'ios' | 'other';

export interface PushSubscriptionRecord {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh_key: string;
  auth_key: string;
  device_platform: PushDevicePlatform;
  user_agent: string | null;
  created_at: string;
  last_used_at: string;
}

export type PushNotificationEvent =
  | 'announcement.created'
  | 'ride.created'
  | 'ride.formation_published'
  | 'mileage.approved'
  | 'mileage.rejected'
  | 'admin.test';

export interface PushDispatchPayload {
  event: PushNotificationEvent;
  title: string;
  body: string;
  url: string;
  tag?: string;
  /** Si se omite, se envía a todos los miembros activos suscritos */
  targetUserIds?: string[];
  /** Si es true, no notifica al propio emisor */
  excludeSelf?: boolean;
}

export interface PushDispatchResult {
  sent: number;
  failed: number;
  cleaned: number;
  skipped?: boolean;
  reason?: string;
}

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export const pushModel = {
  async upsertSubscription(params: {
    userId: string;
    endpoint: string;
    p256dhKey: string;
    authKey: string;
    devicePlatform: PushDevicePlatform;
    userAgent: string;
  }): Promise<void> {
    const client = requireSupabase();
    const { error } = await client.from('push_subscriptions').upsert(
      {
        user_id: params.userId,
        endpoint: params.endpoint,
        p256dh_key: params.p256dhKey,
        auth_key: params.authKey,
        device_platform: params.devicePlatform,
        user_agent: params.userAgent.slice(0, 300),
        last_used_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    );

    if (error) throw error;
  },

  async deleteSubscriptionByEndpoint(endpoint: string): Promise<void> {
    const client = requireSupabase();
    const { error } = await client
      .from('push_subscriptions')
      .delete()
      .eq('endpoint', endpoint);

    if (error) throw error;
  },

  async listUserSubscriptions(userId: string): Promise<PushSubscriptionRecord[]> {
    const client = requireSupabase();
    const { data, error } = await client
      .from('push_subscriptions')
      .select('*')
      .eq('user_id', userId)
      .order('last_used_at', { ascending: false });

    if (error) throw error;
    return (data ?? []) as PushSubscriptionRecord[];
  },

  async dispatchPush(payload: PushDispatchPayload): Promise<PushDispatchResult> {
    const client = requireSupabase();
    const { data, error } = await client.functions.invoke('send-push-notification', {
      body: payload,
    });

    if (error) throw error;
    return (data ?? { sent: 0, failed: 0, cleaned: 0 }) as PushDispatchResult;
  },

  /**
   * Dispara una notificación Push en segundo plano sin interrumpir el flujo principal
   * si VAPID aún no está configurado en el servidor.
   */
  async dispatchPushSafe(payload: PushDispatchPayload): Promise<void> {
    try {
      await pushModel.dispatchPush(payload);
    } catch (err) {
      console.warn('No se pudo despachar notificación Push:', err);
    }
  },
};
