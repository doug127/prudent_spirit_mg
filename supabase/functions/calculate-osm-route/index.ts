import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface GeoPoint {
  lat: number;
  lng: number;
}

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
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authErr,
    } = await callerClient.auth.getUser();

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Sesión inválida' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = (await req.json()) as {
      points?: GeoPoint[];
      isRoundTrip?: boolean;
    };

    const rawPoints = body.points ?? [];
    if (rawPoints.length < 2) {
      return new Response(
        JSON.stringify({ error: 'Se requieren al menos punto de partida y destino.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const routePoints: GeoPoint[] = body.isRoundTrip
      ? [...rawPoints, rawPoints[0]]
      : rawPoints;

    const orsApiKey = Deno.env.get('ORS_API_KEY');

    // 1. Si hay ORS_API_KEY en Supabase Secrets, usar OpenRouteService (2,000/día gratis)
    if (orsApiKey) {
      const orsRes = await fetch(
        'https://api.openrouteservice.org/v2/directions/driving-car/geojson',
        {
          method: 'POST',
          headers: {
            Authorization: orsApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            coordinates: routePoints.map((p) => [p.lng, p.lat]),
          }),
        }
      );

      if (orsRes.ok) {
        const orsJson = await orsRes.json();
        const feature = orsJson.features?.[0];
        const summary = feature?.properties?.summary;
        const rawCoords: [number, number][] = feature?.geometry?.coordinates ?? [];

        if (summary && rawCoords.length > 0) {
          const distanceKm = Number((summary.distance / 1000).toFixed(2));
          const durationMin = Math.max(1, Math.round(summary.duration / 60));
          // Simplificar puntos si la ruta es muy larga para guardar ligero en PostgreSQL
          const step = Math.max(1, Math.ceil(rawCoords.length / 250));
          const coordinates = rawCoords
            .filter((_, idx) => idx === 0 || idx === rawCoords.length - 1 || idx % step === 0)
            .map(([lng, lat]) => [Number(lat.toFixed(5)), Number(lng.toFixed(5))]);

          return new Response(
            JSON.stringify({ provider: 'ors', distanceKm, durationMin, coordinates }),
            {
              status: 200,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }
      }
    }

    // 2. Motor OSRM gratuito basado en OpenStreetMap (cero configuración requerida)
    const coordString = routePoints.map((p) => `${p.lng},${p.lat}`).join(';');
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;
    const osrmRes = await fetch(osrmUrl, {
      headers: { 'User-Agent': 'PrudentSpiritMG-PWA/1.0' },
    });

    if (!osrmRes.ok) {
      return new Response(
        JSON.stringify({ error: 'No se pudo calcular la ruta por carretera en OSM.' }),
        {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const osrmJson = await osrmRes.json();
    const route = osrmJson.routes?.[0];
    if (!route) {
      return new Response(
        JSON.stringify({
          error: 'No se encontró carretera conectando los puntos seleccionados.',
        }),
        {
          status: 422,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const rawCoords: [number, number][] = route.geometry?.coordinates ?? [];
    const step = Math.max(1, Math.ceil(rawCoords.length / 250));
    const coordinates = rawCoords
      .filter((_, idx) => idx === 0 || idx === rawCoords.length - 1 || idx % step === 0)
      .map(([lng, lat]) => [Number(lat.toFixed(5)), Number(lng.toFixed(5))]);

    const distanceKm = Number((route.distance / 1000).toFixed(2));
    const durationMin = Math.max(1, Math.round(route.duration / 60));

    return new Response(
      JSON.stringify({ provider: 'osrm', distanceKm, durationMin, coordinates }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
