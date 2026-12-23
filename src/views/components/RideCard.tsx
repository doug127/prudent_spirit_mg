import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Fuel,
  Utensils,
  Flag,
  Users,
  Bike,
  Trash2,
  ChevronDown,
  ChevronUp,
  Navigation,
  Hotel,
  Camera,
  CornerDownLeft,
  MapPin,
  Plus,
  X,
  ListOrdered,
} from 'lucide-react';
import type {
  Motorcycle,
  RideItem,
  RideStatus,
  RsvpStatus,
  WaypointStopType,
} from '../../models/types';
import type { AppendPlacementMode } from '../../controllers/useRideController';
import {
  parseRoutePolyline,
  type GeoLocationOption,
} from '../../services/osmRoutingService';
import type { AppError } from '../../services/errorService';
import { OsmRouteMap, type MapMarkerPoint } from './OsmRouteMap';
import { LocationSearchInput } from './LocationSearchInput';
import { RankBadge } from './RankBadge';

interface RideCardProps {
  ride: RideItem;
  isFeatured: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  currentUserId: string | null;
  myMotorcycles: Motorcycle[];
  canPlanRides: boolean;
  canManageFormation: boolean;
  rsvpBusy: boolean;
  updatingItinerary: boolean;
  onRsvp: (params: {
    rideId: string;
    rsvpStatus: RsvpStatus;
    motorcycleId: string | null;
    hasPillion: boolean;
    completedOptionalWaypointIds: string[];
  }) => void;
  onAppendPoint: (params: {
    ride: RideItem;
    location: GeoLocationOption;
    stopType: WaypointStopType;
    isOptional: boolean;
    returnToAnchorAfter: boolean;
    placementMode: AppendPlacementMode;
  }) => Promise<boolean>;
  onStatusChange: (rideId: string, status: RideStatus) => void;
  onRequestDelete: (ride: RideItem) => void;
  onError?: (err: AppError) => void;
}

const STATUS_STYLE: Record<RideStatus, { label: string; className: string }> = {
  scheduled: {
    label: 'Programada',
    className: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  in_progress: {
    label: 'En Ruta',
    className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  completed: {
    label: 'Finalizada',
    className: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
  },
  cancelled: {
    label: 'Cancelada',
    className: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
};

export const STOP_LABELS: Record<
  WaypointStopType,
  { label: string; icon: typeof Flag }
> = {
  hotel: { label: 'Hotel / Hospedaje', icon: Hotel },
  tourism: { label: 'Punto Turístico', icon: Camera },
  destination_leg: { label: 'Tramo / Parada', icon: MapPin },
  return_point: { label: 'Retorno', icon: CornerDownLeft },
  fuel: { label: 'Combustible', icon: Fuel },
  regroup: { label: 'Reagrupe', icon: Users },
  food: { label: 'Comida', icon: Utensils },
  checkpoint: { label: 'Control', icon: Flag },
};

function formatDuration(minutes: number | null): string {
  if (!minutes || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m} min`;
}

export function RideCard({
  ride,
  isFeatured,
  isExpanded,
  onToggleExpand,
  currentUserId,
  myMotorcycles,
  canPlanRides,
  canManageFormation,
  rsvpBusy,
  updatingItinerary,
  onRsvp,
  onAppendPoint,
  onStatusChange,
  onRequestDelete,
  onError,
}: RideCardProps) {
  const myAttendance = ride.attendees.find((a) => a.user_id === currentUserId) ?? null;
  const optionalWaypoints = useMemo(
    () => ride.waypoints.filter((w) => w.is_optional),
    [ride.waypoints]
  );

  const [selectedBikeId, setSelectedBikeId] = useState<string>(
    () =>
      myAttendance?.motorcycle_id ??
      myMotorcycles.find((b) => b.is_primary)?.id ??
      myMotorcycles[0]?.id ??
      ''
  );
  const [hasPillion, setHasPillion] = useState<boolean>(
    () => myAttendance?.has_pillion ?? false
  );
  const [selectedOptionalIds, setSelectedOptionalIds] = useState<string[]>(
    () => myAttendance?.completed_optional_waypoint_ids ?? []
  );

  const [showMap, setShowMap] = useState<boolean>(true);
  const [showRoster, setShowRoster] = useState<boolean>(false);

  // Estado para agregar nuevo punto/salida sobre la marcha (ej. desde el hotel)
  const [showAddPoint, setShowAddPoint] = useState<boolean>(false);
  const [newPointLoc, setNewPointLoc] = useState<GeoLocationOption | null>(null);
  const [newPointType, setNewPointType] = useState<WaypointStopType>('tourism');
  const [newPointOptional, setNewPointOptional] = useState<boolean>(false);
  const [newPointReturnAfter, setNewPointReturnAfter] = useState<boolean>(true);
  const [placementMode, setPlacementMode] =
    useState<AppendPlacementMode>('before_destination');

  const goingList = ride.attendees.filter((a) => a.rsvp_status === 'going');
  const maybeList = ride.attendees.filter((a) => a.rsvp_status === 'maybe');

  const basePolyline = useMemo(
    () => parseRoutePolyline(ride.route_polyline),
    [ride.route_polyline]
  );
  const fullPolyline = useMemo(
    () =>
      ride.optional_distance_km > 0
        ? parseRoutePolyline(ride.full_route_polyline)
        : [],
    [ride.full_route_polyline, ride.optional_distance_km]
  );

  const markers = useMemo<MapMarkerPoint[]>(() => {
    return [
      {
        lat: Number(ride.origin_lat),
        lng: Number(ride.origin_lng),
        label: `Salida: ${ride.origin_name}`,
        kind: 'origin',
      },
      ...ride.waypoints.map((w) => ({
        lat: Number(w.lat),
        lng: Number(w.lng),
        label: `${w.is_optional ? '[Opcional] ' : ''}#${w.step_order}: ${w.name}`,
        kind: 'waypoint' as const,
        order: w.step_order,
        isOptional: w.is_optional,
      })),
      {
        lat: Number(ride.destination_lat),
        lng: Number(ride.destination_lng),
        label: `Cierre / Destino: ${ride.destination_name}`,
        kind: 'destination',
      },
    ];
  }, [ride]);

  const statusMeta = STATUS_STYLE[ride.status];
  const isEditableRide = ride.status === 'scheduled' || ride.status === 'in_progress';
  const baseKm = Number(ride.estimated_distance_km);
  const optionalKm = Number(ride.optional_distance_km ?? 0);
  const totalFullKm = Number((baseKm + optionalKm).toFixed(2));

  // Km estimados personales según las paradas opcionales marcadas por el motociclista
  const myEstimatedKm = useMemo(() => {
    if (optionalWaypoints.length === 0 || optionalKm <= 0) return baseKm;
    const ratio = selectedOptionalIds.length / optionalWaypoints.length;
    return Number((baseKm + optionalKm * ratio).toFixed(2));
  }, [baseKm, optionalKm, optionalWaypoints.length, selectedOptionalIds.length]);

  function toggleOptionalSelection(waypointId: string) {
    setSelectedOptionalIds((prev) =>
      prev.includes(waypointId)
        ? prev.filter((id) => id !== waypointId)
        : [...prev, waypointId]
    );
  }

  async function handleSaveNewPoint() {
    if (!newPointLoc) return;
    const ok = await onAppendPoint({
      ride,
      location: newPointLoc,
      stopType: newPointType,
      isOptional: newPointOptional,
      returnToAnchorAfter: newPointReturnAfter,
      placementMode,
    });
    if (ok) {
      setNewPointLoc(null);
      setShowAddPoint(false);
    }
  }

  const creatorName = ride.creator?.biker_nickname
    ? `"${ride.creator.biker_nickname}"`
    : ride.creator?.full_name || 'Directiva';

  return (
    <article
      className={`overflow-hidden rounded-2xl border transition ${
        isFeatured
          ? 'border-amber-500/50 bg-gradient-to-b from-amber-500/12 via-zinc-900/95 to-zinc-900/85 shadow-lg shadow-amber-500/5'
          : 'border-zinc-800/90 bg-zinc-900/70'
      }`}
    >
      {/* Cabecera de acordeón (siempre visible, permite abrir y colapsar incluso la principal) */}
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-zinc-800/40"
      >
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
              {totalFullKm.toLocaleString('es-VE')} km
            </span>
            <span className="text-[10px] font-semibold text-zinc-400">
              •{' '}
              {new Date(ride.meetup_at).toLocaleDateString('es-VE', {
                day: '2-digit',
                month: 'short',
              })}
            </span>
          </div>

          <h3
            className={`truncate font-extrabold ${
              isFeatured ? 'text-base text-white' : 'text-sm text-zinc-100'
            }`}
          >
            {ride.title}
          </h3>

          <p className="mt-0.5 truncate text-xs text-zinc-400">
            {ride.origin_name} → {ride.destination_name} • Por{' '}
            <span className="font-semibold text-zinc-300">{creatorName}</span>
          </p>
        </div>

        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-zinc-950/80 text-zinc-400">
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-amber-400" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </button>

      {/* Cuerpo desplegable del acordeón */}
      {isExpanded && (
        <div className="space-y-3.5 border-t border-zinc-800/80 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
                {baseKm.toLocaleString('es-VE')} km base
                {ride.is_round_trip ? ' (Ida/Vuelta)' : ''}
              </span>
              {optionalKm > 0 && (
                <span className="rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                  +{optionalKm.toLocaleString('es-VE')} km opc. (Total:{' '}
                  {totalFullKm.toLocaleString('es-VE')} km)
                </span>
              )}
              {ride.estimated_duration_min && (
                <span className="text-[11px] font-semibold text-zinc-400">
                  • {formatDuration(ride.estimated_duration_min)}
                </span>
              )}
            </div>

            {canPlanRides && (
              <button
                type="button"
                onClick={() => onRequestDelete(ride)}
                title="Eliminar rodada"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 active:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

      {ride.description && (
        <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-300">
          {ride.description}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/90 p-2.5 text-xs">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="text-[10px] text-zinc-500 uppercase">Concentración</p>
            <p className="font-bold text-zinc-200">
              {new Date(ride.meetup_at).toLocaleString('es-VE', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-emerald-400" />
          <div>
            <p className="text-[10px] text-zinc-500 uppercase">Salida (KSU)</p>
            <p className="font-bold text-zinc-200">
              {new Date(ride.departure_at).toLocaleTimeString('es-VE', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-zinc-300">
            <Navigation className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              {ride.origin_name} → {ride.destination_name}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="shrink-0 text-[11px] font-bold text-amber-400"
          >
            {showMap ? 'Ocultar mapa' : 'Ver mapa'}
          </button>
        </div>

        {showMap && (
          <OsmRouteMap
            markers={markers}
            polyline={basePolyline}
            secondaryPolyline={fullPolyline}
            heightClass="h-56"
          />
        )}

        {/* Itinerario paso a paso */}
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/75 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wide text-zinc-400 uppercase">
              Itinerario del Viaje ({ride.waypoints.length + 2} puntos)
            </span>
            {canPlanRides && isEditableRide && (
              <button
                type="button"
                onClick={() => setShowAddPoint((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-extrabold text-amber-300"
              >
                {showAddPoint ? (
                  <>
                    <X className="h-3 w-3" /> Cerrar
                  </>
                ) : (
                  <>
                    <Plus className="h-3 w-3" /> Agregar Tramo
                  </>
                )}
              </button>
            )}
          </div>

          <ul className="space-y-1.5 pt-1">
            <li className="flex items-center gap-2 text-zinc-200">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-black text-zinc-950">
                A
              </span>
              <span className="truncate">
                <strong>Salida:</strong> {ride.origin_name}
              </span>
            </li>

            {ride.waypoints.map((wp) => {
              const stopMeta = STOP_LABELS[wp.stop_type] ?? STOP_LABELS.checkpoint;
              const StopIcon = stopMeta.icon;
              return (
                <li key={wp.id} className="flex items-center gap-2 text-zinc-300">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black text-zinc-950 ${
                      wp.is_optional ? 'bg-sky-400' : 'bg-amber-500'
                    }`}
                  >
                    {wp.step_order}
                  </span>
                  <StopIcon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      wp.is_optional ? 'text-sky-400' : 'text-amber-400'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    <strong>{stopMeta.label}:</strong> {wp.name}
                  </span>
                  {wp.is_optional && (
                    <span className="shrink-0 rounded-md border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                      Opcional
                    </span>
                  )}
                </li>
              );
            })}

            <li className="flex items-center gap-2 text-zinc-200">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white">
                B
              </span>
              <span className="truncate">
                <strong>Cierre / Llegada:</strong> {ride.destination_name}
                {ride.is_round_trip ? ' (+ Retorno a Salida A)' : ''}
              </span>
            </li>
          </ul>
        </div>

        {/* Panel en vivo para sumar salidas desde el hotel / puntos opcionales */}
        {canPlanRides && isEditableRide && showAddPoint && (
          <div className="space-y-2.5 rounded-xl border border-amber-500/40 bg-zinc-950 p-3 text-xs">
            <p className="font-extrabold text-amber-300">
              Sumar Nuevo Punto o Salida al Itinerario
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={newPointType}
                onChange={(e) => setNewPointType(e.target.value as WaypointStopType)}
                className="min-h-[40px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-bold text-zinc-100"
              >
                <option value="tourism">Punto Turístico</option>
                <option value="hotel">Hotel / Hospedaje</option>
                <option value="destination_leg">Tramo / Destino</option>
                <option value="food">Comida</option>
                <option value="fuel">Combustible</option>
                <option value="regroup">Reagrupe</option>
                <option value="checkpoint">Control</option>
              </select>

              <select
                value={placementMode}
                onChange={(e) =>
                  setPlacementMode(e.target.value as AppendPlacementMode)
                }
                disabled={newPointOptional}
                className="min-h-[40px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-bold text-zinc-100 disabled:opacity-50"
              >
                <option value="before_destination">Antes del cierre (B)</option>
                <option value="extend_destination">Extender cierre (B)</option>
              </select>
            </div>

            <LocationSearchInput
              label="Ubicación del nuevo punto"
              placeholder="Ej. Mirador, Playa, Hotel, Laguna..."
              value={newPointLoc}
              onSelect={setNewPointLoc}
              onError={onError}
            />

            <div className="flex flex-col gap-2 pt-0.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={newPointOptional}
                  onChange={(e) => {
                    setNewPointOptional(e.target.checked);
                    if (e.target.checked) setPlacementMode('before_destination');
                  }}
                  className="accent-sky-400"
                />
                <span>
                  Es una <strong>parada / salida opcional</strong> (suma km extra a quien
                  la ruede)
                </span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={newPointReturnAfter}
                  onChange={(e) => setNewPointReturnAfter(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>
                  Incluir <strong>retorno al punto anterior</strong> (ej. Hotel → Paseo →
                  Hotel)
                </span>
              </label>
            </div>

            <button
              type="button"
              disabled={!newPointLoc || updatingItinerary}
              onClick={() => void handleSaveNewPoint()}
              className="min-h-[42px] w-full rounded-xl bg-amber-500 text-xs font-extrabold text-zinc-950 disabled:opacity-50"
            >
              {updatingItinerary
                ? 'Recalculando km en OpenStreetMap...'
                : 'Guardar Punto y Recalcular Kilómetros'}
            </button>
          </div>
        )}
      </div>

      {isEditableRide && (
        <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-200">
              Confirmar Asistencia (RSVP)
            </span>
            {myMotorcycles.length === 0 ? (
              <Link
                to="/profile"
                className="text-[11px] font-bold text-amber-400 underline"
              >
                + Registrar mi moto
              </Link>
            ) : (
              <span className="text-[11px] font-extrabold text-amber-300">
                Tu ruta: {myEstimatedKm.toLocaleString('es-VE')} km
              </span>
            )}
          </div>

          {myMotorcycles.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={selectedBikeId}
                onChange={(e) => setSelectedBikeId(e.target.value)}
                className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-100"
              >
                {myMotorcycles.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.brand} {b.model}
                    {b.displacement_cc ? ` (${b.displacement_cc} cc)` : ''}
                  </option>
                ))}
              </select>

              <label className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 text-[11px] font-semibold text-zinc-300">
                <input
                  type="checkbox"
                  checked={hasPillion}
                  onChange={(e) => setHasPillion(e.target.checked)}
                  className="accent-amber-500"
                />
                Copiloto
              </label>
            </div>
          )}

          {optionalWaypoints.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-sky-500/25 bg-sky-500/5 p-2.5 text-xs">
              <p className="text-[11px] font-bold text-sky-300">
                Salidas / paradas opcionales que también rodaré:
              </p>
              {optionalWaypoints
                .filter((w) => w.stop_type !== 'return_point')
                .map((optWp) => (
                  <label
                    key={optWp.id}
                    className="flex cursor-pointer items-center gap-2 text-zinc-200"
                  >
                    <input
                      type="checkbox"
                      checked={selectedOptionalIds.includes(optWp.id)}
                      onChange={() => toggleOptionalSelection(optWp.id)}
                      className="accent-sky-400"
                    />
                    <span className="truncate">{optWp.name}</span>
                  </label>
                ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { code: 'going', label: 'Asistiré' },
                { code: 'maybe', label: 'Tal vez' },
                { code: 'not_going', label: 'No puedo' },
              ] as const
            ).map((opt) => {
              const active = myAttendance?.rsvp_status === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  disabled={rsvpBusy}
                  onClick={() =>
                    onRsvp({
                      rideId: ride.id,
                      rsvpStatus: opt.code,
                      motorcycleId: selectedBikeId || null,
                      hasPillion,
                      completedOptionalWaypointIds: selectedOptionalIds,
                    })
                  }
                  className={`min-h-[42px] rounded-xl text-xs font-extrabold transition disabled:opacity-50 ${
                    active
                      ? opt.code === 'going'
                        ? 'bg-emerald-500 text-zinc-950'
                        : opt.code === 'maybe'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-rose-500 text-white'
                      : 'border border-zinc-800 bg-zinc-900 text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Link
        to={`/rides/${ride.id}/formation`}
        className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3 text-xs font-extrabold transition ${
          ride.formation_published
            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 active:bg-emerald-500/25'
            : canManageFormation
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300 active:bg-amber-500/25'
              : 'border-zinc-800 bg-zinc-950 text-zinc-400'
        }`}
      >
        <ListOrdered className="h-4 w-4 shrink-0" />
        <span>
          {ride.formation_published
            ? canManageFormation
              ? 'Ver / Editar Orden Oficial de Rodada'
              : 'Ver Mi Posición en la Formación'
            : canManageFormation
              ? 'Organizar Orden de Rodada (Formación)'
              : 'Orden de Rodada (En preparación)'}
        </span>
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setShowRoster((v) => !v)}
          className="inline-flex min-h-[40px] min-w-0 items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-200"
        >
          <Bike className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate">
            {goingList.length} confirmados
            {maybeList.length > 0 ? ` • ${maybeList.length} en duda` : ''}
          </span>
          {showRoster ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" />
          )}
        </button>

        {canPlanRides && (
          <select
            value={ride.status}
            onChange={(e) => onStatusChange(ride.id, e.target.value as RideStatus)}
            className="min-h-[40px] min-w-0 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-xs font-bold text-zinc-300"
          >
            <option value="scheduled">Estado: Programada</option>
            <option value="in_progress">Estado: En Ruta</option>
            <option value="completed">Estado: Finalizada</option>
            <option value="cancelled">Estado: Cancelada</option>
          </select>
        )}
      </div>

      {showRoster && (
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
          {goingList.length === 0 ? (
            <p className="text-zinc-500">Aún no hay motociclistas confirmados.</p>
          ) : (
            <ul className="space-y-2">
              {goingList.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center justify-between gap-2 border-b border-zinc-900 pb-1.5 last:border-none last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-zinc-100">
                      {att.user?.biker_nickname
                        ? `"${att.user.biker_nickname}" — ${att.user.full_name}`
                        : att.user?.full_name || 'Motociclista'}
                    </p>
                    <p className="truncate text-[11px] text-zinc-400">
                      {att.motorcycle
                        ? `${att.motorcycle.brand} ${att.motorcycle.model}${
                            att.motorcycle.displacement_cc
                              ? ` (${att.motorcycle.displacement_cc} cc)`
                              : ''
                          }`
                        : 'Sin moto especificada'}
                      {att.has_pillion ? ' • +Copiloto' : ''}
                      {att.completed_optional_waypoint_ids.length > 0
                        ? ` • +${att.completed_optional_waypoint_ids.length} opc.`
                        : ''}
                    </p>
                  </div>
                  {att.user && (
                    <RankBadge
                      rank={att.user.rank}
                      systemRole={att.user.system_role}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
        </div>
      )}
    </article>
  );
}
