import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerPoint {
  lat: number;
  lng: number;
  label: string;
  kind: 'origin' | 'waypoint' | 'destination';
  order?: number;
  isOptional?: boolean;
}

interface OsmRouteMapProps {
  markers: MapMarkerPoint[];
  polyline?: [number, number][];
  secondaryPolyline?: [number, number][];
  heightClass?: string;
  onMapTap?: (lat: number, lng: number) => void;
}

function buildBadgeIcon(marker: MapMarkerPoint): L.DivIcon {
  const bg =
    marker.kind === 'origin'
      ? '#10b981'
      : marker.kind === 'destination'
        ? '#ef4444'
        : marker.isOptional
          ? '#38bdf8'
          : '#f59e0b';
  const shortText =
    marker.kind === 'origin'
      ? 'A'
      : marker.kind === 'destination'
        ? 'B'
        : String(marker.order ?? '•');

  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#09090b;font-weight:900;font-size:12px;display:flex;align-items:center;justify-content:center;border:2px solid #09090b;box-shadow:0 2px 8px rgba(0,0,0,0.6);">${shortText}</div>`,
  });
}

export function OsmRouteMap({
  markers,
  polyline = [],
  secondaryPolyline = [],
  heightClass = 'h-56',
  onMapTap,
}: OsmRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tapCallbackRef = useRef(onMapTap);
  tapCallbackRef.current = onMapTap;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [10.4806, -66.9036],
      zoom: 6,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    layerGroupRef.current = group;
    mapRef.current = map;

    requestAnimationFrame(() => {
      map.invalidateSize();
    });

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (tapCallbackRef.current) {
        tapCallbackRef.current(
          Number(ev.latlng.lat.toFixed(6)),
          Number(ev.latlng.lng.toFixed(6))
        );
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: [number, number][] = [];

    // Polilínea secundaria punteada (tramos/paradas opcionales)
    if (secondaryPolyline.length >= 2) {
      L.polyline(secondaryPolyline, {
        color: '#38bdf8',
        weight: 4,
        opacity: 0.85,
        dashArray: '6, 8',
      }).addTo(group);

      for (const pt of secondaryPolyline) {
        boundsPoints.push(pt);
      }
    }

    // Polilínea principal oficial (ámbar)
    if (polyline.length >= 2) {
      L.polyline(polyline, {
        color: '#09090b',
        weight: 7,
        opacity: 0.75,
      }).addTo(group);

      L.polyline(polyline, {
        color: '#f59e0b',
        weight: 4.5,
        opacity: 0.95,
      }).addTo(group);

      for (const pt of polyline) {
        boundsPoints.push(pt);
      }
    }

    for (const m of markers) {
      const leafletMarker = L.marker([m.lat, m.lng], {
        icon: buildBadgeIcon(m),
      });
      leafletMarker.bindPopup(
        `<div style="font-size:12px;color:#18181b;"><strong>${m.label}</strong></div>`
      );
      leafletMarker.addTo(group);
      boundsPoints.push([m.lat, m.lng]);
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14);
    } else if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [26, 26],
        maxZoom: 15,
      });
    }
  }, [markers, polyline, secondaryPolyline]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl border border-zinc-800 ${heightClass}`}
    />
  );
}
