import { supabase } from '../models/supabaseClient';
import { AppError } from './errorService';

export interface GeoLocationOption {
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
}

export interface RoutePointInput {
  lat: number;
  lng: number;
}

export interface CalculatedOsmRoute {
  distanceKm: number;
  durationMin: number;
  coordinates: [number, number][]; // [lat, lng][]
  encodedPolyline: string;
}

export interface CalculatedItineraryBundle {
  baseRoute: CalculatedOsmRoute;
  fullRoute: CalculatedOsmRoute;
  optionalDistanceKm: number;
}

function dedupeConsecutiveIdenticalPoints(points: RoutePointInput[]): RoutePointInput[] {
  const result: RoutePointInput[] = [];
  for (const pt of points) {
    const prev = result[result.length - 1];
    if (
      !prev ||
      Math.abs(prev.lat - pt.lat) > 0.00001 ||
      Math.abs(prev.lng - pt.lng) > 0.00001
    ) {
      result.push(pt);
    }
  }
  return result;
}

export async function searchOsmPlaces(query: string): Promise<GeoLocationOption[]> {
  const clean = query.trim();
  if (clean.length < 3) return [];

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=es&q=${encodeURIComponent(
    clean
  )}`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new AppError({
      code: 'NETWORK_ERROR',
      message: 'No se pudo consultar el buscador de lugares de OpenStreetMap.',
      context: 'OSM.searchPlaces',
      status: res.status,
      rawMessage: `Nominatim HTTP ${res.status}`,
    });
  }

  const rows = (await res.json()) as Array<{
    display_name: string;
    name?: string;
    lat: string;
    lon: string;
  }>;

  return rows.map((row) => {
    const parts = row.display_name.split(',').map((p) => p.trim());
    const shortName = row.name
      ? `${row.name}${parts[1] ? `, ${parts[1]}` : ''}`
      : parts.slice(0, 2).join(', ');

    return {
      displayName: row.display_name,
      shortName: shortName.slice(0, 90),
      lat: Number(Number(row.lat).toFixed(6)),
      lng: Number(Number(row.lon).toFixed(6)),
    };
  });
}

export async function reverseGeocodeOsm(
  lat: number,
  lng: number
): Promise<GeoLocationOption> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=es&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = (await res.json()) as { display_name?: string; name?: string };
      if (data.display_name) {
        const parts = data.display_name.split(',').map((p) => p.trim());
        const shortName = (data.name || parts.slice(0, 2).join(', ')).slice(0, 90);
        return {
          displayName: data.display_name,
          shortName,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        };
      }
    }
  } catch {
    // Fallback a coordenadas legibles si Nominatim tarda
  }

  const coordLabel = `Punto (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  return {
    displayName: coordLabel,
    shortName: coordLabel,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

async function calculateViaDirectOsrm(
  points: RoutePointInput[],
  isRoundTrip: boolean
): Promise<CalculatedOsmRoute> {
  const expanded = isRoundTrip ? [...points, points[0]] : points;
  const routePoints = dedupeConsecutiveIdenticalPoints(expanded);

  if (routePoints.length < 2) {
    throw new AppError({
      code: 'VALIDATION_ERROR',
      message: 'El punto de salida y llegada no pueden ser exactamente el mismo sin paradas intermedias.',
      context: 'OSM.calculateRoute',
      rawMessage: 'Identical consecutive points only',
    });
  }

  const coordString = routePoints.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new AppError({
      code: 'NETWORK_ERROR',
      message: 'No se pudo calcular la ruta por carretera en OpenStreetMap.',
      hint: 'Verifica tu conexión a internet y que los puntos estén sobre vías terrestres.',
      context: 'OSM.calculateRoute',
      status: res.status,
      rawMessage: `OSRM HTTP ${res.status}`,
    });
  }

  const json = (await res.json()) as {
    routes?: Array<{
      distance: number;
      duration: number;
      geometry?: { coordinates: [number, number][] };
    }>;
  };

  const route = json.routes?.[0];
  if (!route || !route.geometry?.coordinates?.length) {
    throw new AppError({
      code: 'VALIDATION_ERROR',
      message: 'No existe ruta terrestre entre los puntos seleccionados.',
      hint: 'Selecciona puntos conectados por carretera.',
      context: 'OSM.calculateRoute',
      rawMessage: 'No OSRM route returned',
    });
  }

  const rawCoords = route.geometry.coordinates;
  const step = Math.max(1, Math.ceil(rawCoords.length / 280));
  const coordinates: [number, number][] = rawCoords
    .filter((_, idx) => idx === 0 || idx === rawCoords.length - 1 || idx % step === 0)
    .map(([lng, lat]) => [Number(lat.toFixed(5)), Number(lng.toFixed(5))]);

  const distanceKm = Number((route.distance / 1000).toFixed(2));
  const durationMin = Math.max(1, Math.round(route.duration / 60));

  return {
    distanceKm,
    durationMin,
    coordinates,
    encodedPolyline: JSON.stringify(coordinates),
  };
}

export async function calculateOsmRoute(
  rawPoints: RoutePointInput[],
  isRoundTrip: boolean
): Promise<CalculatedOsmRoute> {
  const points = dedupeConsecutiveIdenticalPoints(rawPoints);
  if (points.length < 2 && !(points.length === 1 && isRoundTrip)) {
    throw new AppError({
      code: 'VALIDATION_ERROR',
      message: 'Selecciona al menos dos puntos distintos para trazar la carretera.',
      context: 'OSM.calculateRoute',
      rawMessage: 'Less than 2 distinct points',
    });
  }

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('calculate-osm-route', {
        body: { points, isRoundTrip },
      });

      if (
        !error &&
        data &&
        typeof data.distanceKm === 'number' &&
        Array.isArray(data.coordinates)
      ) {
        return {
          distanceKm: data.distanceKm,
          durationMin: data.durationMin,
          coordinates: data.coordinates as [number, number][],
          encodedPolyline: JSON.stringify(data.coordinates),
        };
      }
    } catch {
      // Fallback directo OSRM
    }
  }

  return calculateViaDirectOsrm(points, isRoundTrip);
}

export async function calculateItineraryRoutes(params: {
  origin: RoutePointInput;
  waypoints: Array<RoutePointInput & { is_optional: boolean }>;
  destination: RoutePointInput;
  isRoundTrip: boolean;
}): Promise<CalculatedItineraryBundle> {
  const mandatoryWaypoints = params.waypoints.filter((w) => !w.is_optional);
  const hasOptional = params.waypoints.some((w) => w.is_optional);

  const basePoints: RoutePointInput[] = [
    params.origin,
    ...mandatoryWaypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
    params.destination,
  ];

  const baseRoute = await calculateOsmRoute(basePoints, params.isRoundTrip);

  if (!hasOptional) {
    return {
      baseRoute,
      fullRoute: baseRoute,
      optionalDistanceKm: 0,
    };
  }

  const allPoints: RoutePointInput[] = [
    params.origin,
    ...params.waypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
    params.destination,
  ];

  const fullRoute = await calculateOsmRoute(allPoints, params.isRoundTrip);
  const optionalDistanceKm = Number(
    Math.max(0, fullRoute.distanceKm - baseRoute.distanceKm).toFixed(2)
  );

  return {
    baseRoute,
    fullRoute,
    optionalDistanceKm,
  };
}

export function parseRoutePolyline(polyline: string | null): [number, number][] {
  if (!polyline) return [];
  try {
    const parsed = JSON.parse(polyline) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (pair): pair is [number, number] =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          typeof pair[0] === 'number' &&
          typeof pair[1] === 'number'
      );
    }
  } catch {
    // Ignore malformed polyline
  }
  return [];
}
