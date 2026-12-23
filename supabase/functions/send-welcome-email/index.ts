import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import nodemailer from 'npm:nodemailer@6.9.16';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No autorizado' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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
      return new Response(JSON.stringify({ error: 'Sesión inválida' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Validar que quien aprueba sea superadmin, president o tenga permiso members.manage
    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('id, is_active, system_role')
      .eq('id', caller.id)
      .single();

    if (!callerProfile?.is_active) {
      return new Response(JSON.stringify({ error: 'Cuenta inactiva' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let authorized =
      callerProfile.system_role === 'superadmin' ||
      callerProfile.system_role === 'president';

    if (!authorized) {
      const { data: perm } = await adminClient
        .from('user_permissions')
        .select('id')
        .eq('user_id', caller.id)
        .eq('permission_code', 'members.manage')
        .maybeSingle();
      authorized = Boolean(perm);
    }

    if (!authorized) {
      return new Response(
        JSON.stringify({ error: 'No tienes permisos para aprobar miembros' }),
        {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = (await req.json()) as { targetUserId?: string };
    if (!body.targetUserId) {
      return new Response(JSON.stringify({ error: 'Falta targetUserId' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: targetProfile, error: targetErr } = await adminClient
      .from('profiles')
      .select('id, email, full_name, biker_nickname, is_active, rank:ranks(name)')
      .eq('id', body.targetUserId)
      .single();

    if (targetErr || !targetProfile || !targetProfile.is_active) {
      return new Response(
        JSON.stringify({ error: 'El usuario aún no figura como aprobado' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_APP_PASSWORD');

    if (!smtpUser || !smtpPass) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason:
            'Falta configurar SMTP_USER y SMTP_APP_PASSWORD en Supabase Edge Function Secrets.',
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const transporter = nodemailer.createTransport({
      host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com',
      port: Number(Deno.env.get('SMTP_PORT') ?? '587'),
      secure: false,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const displayName = targetProfile.biker_nickname
      ? `${targetProfile.full_name} ("${targetProfile.biker_nickname}")`
      : targetProfile.full_name;
    const rankObj = Array.isArray(targetProfile.rank)
      ? targetProfile.rank[0]
      : targetProfile.rank;
    const rankName = rankObj?.name ?? 'Prospecto';

    // Correo oficial de bienvenida SIN enlaces ni redirecciones a Vercel
    await transporter.sendMail({
      from: `"Prudent Spirit MG" <${smtpUser}>`,
      to: targetProfile.email,
      subject: '¡Bienvenido oficialmente a Prudent Spirit MG!',
      text: [
        `Hola ${displayName},`,
        '',
        'Tu solicitud de ingreso ha sido aprobada oficialmente por la administración de Prudent Spirit MG.',
        `Rango asignado: ${rankName}.`,
        '',
        'Ya puedes abrir la aplicación móvil instalada en tu teléfono e iniciar sesión con tu correo o apodo de carretera.',
        '',
        '¡Buenas rutas y rueda seguro!',
        'Directiva Prudent Spirit MG',
      ].join('\n'),
      html: `
        <div style="background-color:#09090b;color:#f4f4f5;font-family:system-ui,-apple-system,sans-serif;padding:28px 20px;border-radius:16px;max-width:480px;margin:0 auto;border:1px solid #27272a;">
          <div style="text-align:center;border-bottom:1px solid #27272a;padding-bottom:16px;margin-bottom:20px;">
            <span style="display:inline-block;background:#f59e0b;color:#09090b;font-weight:900;padding:6px 12px;border-radius:10px;letter-spacing:2px;font-size:13px;">PRUDENT SPIRIT MG</span>
            <h1 style="color:#ffffff;font-size:20px;margin:14px 0 4px;">¡Ingreso Aprobado!</h1>
            <p style="color:#a1a1aa;font-size:13px;margin:0;">Bienvenido oficialmente a la hermandad</p>
          </div>
          <p style="font-size:14px;line-height:1.6;color:#e4e4e7;">Hola <strong>${displayName}</strong>,</p>
          <p style="font-size:14px;line-height:1.6;color:#d4d4d8;">
            Tu registro ha sido <strong>autorizado por un administrador del grupo</strong>. A partir de este momento tu cuenta se encuentra activa dentro de la organización.
          </p>
          <div style="background:#18181b;border:1px solid #3f3f46;border-radius:12px;padding:12px 16px;margin:18px 0;">
            <p style="margin:0;font-size:13px;color:#fbbf24;"><strong>Rango actual:</strong> ${rankName}</p>
          </div>
          <p style="font-size:13px;line-height:1.6;color:#a1a1aa;">
            Ya puedes abrir la aplicación móvil en tu teléfono e ingresar con tu correo electrónico o tu apodo de carretera.
          </p>
          <p style="font-size:13px;color:#f59e0b;font-weight:700;margin-top:22px;margin-bottom:0;">
            ¡Buenas rutas y rueda seguro!<br/>
            <span style="color:#71717a;font-weight:400;font-size:12px;">Directiva Prudent Spirit MG</span>
          </p>
        </div>
      `,
    });

    return new Response(JSON.stringify({ sent: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ sent: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
