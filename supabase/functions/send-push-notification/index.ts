import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type PushEvent =
  | 'announcement.created'
  | 'ride.created'
  | 'ride.formation_published'
  | 'mileage.approved'
  | 'mileage.rejected'
  | 'admin.test';

interface PushRequestBody {
  event: PushEvent;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  targetUserIds?: string[];
  excludeSelf?: boolean;
}

const EVENT_REQUIRED_PERMISSION: Record<PushEvent, string | null> = {
  'announcement.created': 'announcements.manage',
  'ride.created': 'rides.plan',
  'ride.formation_published': 'rides.formation',
  'mileage.approved': 'mileage.approve',
  'mileage.rejected': 'mileage.approve',
  'admin.test': null, // Solo superadmin o president
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'No autorizado' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user: caller },
      error: callerErr,
    } = await callerClient.auth.getUser();

    if (callerErr || !caller) {
      return jsonResponse({ error: 'Sesión inválida' }, 401);
    }

    const payload = (await req.json()) as PushRequestBody;
    if (!payload?.event || !payload?.title || !payload?.body) {
      return jsonResponse({ error: 'Payload de notificación incompleto' }, 400);
    }

    if (!(payload.event in EVENT_REQUIRED_PERMISSION)) {
      return jsonResponse({ error: 'Evento de notificación no permitido' }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: callerProfile, error: callerProfileErr } = await adminClient
      .from('profiles')
      .select('id, is_active, system_role')
      .eq('id', caller.id)
      .single();

    if (callerProfileErr) {
      return jsonResponse(
        { error: `Error validando perfil del emisor: ${callerProfileErr.message}` },
        500
      );
    }

    if (!callerProfile?.is_active) {
      return jsonResponse({ error: 'Cuenta inactiva' }, 403);
    }

    let authorized =
      callerProfile.system_role === 'superadmin' ||
      callerProfile.system_role === 'president';

    const requiredPerm = EVENT_REQUIRED_PERMISSION[payload.event];
    if (!authorized && requiredPerm) {
      const { data: perm } = await adminClient
        .from('user_permissions')
        .select('id')
        .eq('user_id', caller.id)
        .eq('permission_code', requiredPerm)
        .maybeSingle();
      authorized = Boolean(perm);
    }

    if (!authorized) {
      return jsonResponse(
        { error: 'No tienes permisos para despachar esta notificación' },
        403
      );
    }

    const vapidPublicKey = (Deno.env.get('VAPID_PUBLIC_KEY') ?? '').trim();
    const vapidPrivateKey = (Deno.env.get('VAPID_PRIVATE_KEY') ?? '').trim();
    const vapidSubject = (
      Deno.env.get('VAPID_SUBJECT') ?? 'mailto:soporte@prudentspiritmg.app'
    ).trim();

    if (!vapidPublicKey || !vapidPrivateKey) {
      return jsonResponse({
        sent: 0,
        failed: 0,
        cleaned: 0,
        skipped: true,
        reason:
          'Faltan los secretos VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY en Supabase Edge Functions.',
      });
    }

    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

    // Determinar usuarios destinatarios (solo miembros activos)
    let recipientIds: string[] = [];
    if (Array.isArray(payload.targetUserIds) && payload.targetUserIds.length > 0) {
      const { data: activeTargets } = await adminClient
        .from('profiles')
        .select('id')
        .eq('is_active', true)
        .in('id', payload.targetUserIds);
      recipientIds = (activeTargets ?? []).map((row) => row.id as string);
    } else {
      const { data: allActive } = await adminClient
        .from('profiles')
        .select('id')
        .eq('is_active', true);
      recipientIds = (allActive ?? []).map((row) => row.id as string);
    }

    if (payload.excludeSelf) {
      recipientIds = recipientIds.filter((id) => id !== caller.id);
    }

    if (recipientIds.length === 0) {
      return jsonResponse({ sent: 0, failed: 0, cleaned: 0 });
    }

    const { data: subscriptions, error: subErr } = await adminClient
      .from('push_subscriptions')
      .select('id, endpoint, p256dh_key, auth_key')
      .in('user_id', recipientIds);

    if (subErr) throw subErr;

    const subs = subscriptions ?? [];
    if (subs.length === 0) {
      return jsonResponse({ sent: 0, failed: 0, cleaned: 0 });
    }

    const notificationJson = JSON.stringify({
      title: payload.title.slice(0, 120),
      body: payload.body.slice(0, 240),
      url: payload.url || '/',
      tag: payload.tag || `psmg-${payload.event}`,
    });

    let sent = 0;
    let failed = 0;
    const expiredIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint as string,
              keys: {
                p256dh: sub.p256dh_key as string,
                auth: sub.auth_key as string,
              },
            },
            notificationJson,
            { TTL: 86400 }
          );
          sent += 1;
        } catch (err: unknown) {
          failed += 1;
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            expiredIds.push(sub.id as string);
          }
        }
      })
    );

    if (expiredIds.length > 0) {
      await adminClient
        .from('push_subscriptions')
        .delete()
        .in('id', expiredIds);
    }

    return jsonResponse({
      sent,
      failed,
      cleaned: expiredIds.length,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Error interno enviando notificación push';
    return jsonResponse({ error: message }, 500);
  }
});
