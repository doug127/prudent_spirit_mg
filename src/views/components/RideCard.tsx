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
} from 'lucide-react';
import type {
  Motorcycle,
  RideItem,
  RideStatus,
  RsvpStatus,
  WaypointStopType,
} from '../../models/types';
import { parseRoutePolyline } from '../../services/osmRoutingService';
import { OsmRouteMap, type MapMarkerPoint } from './OsmRouteMap';
import { RankBadge } from './RankBadge';

interface RideCardProps {
  ride: RideItem;
  currentUserId: string | null;
  myMotorcycles: Motorcycle[];
  canPlanRides: boolean;
  rsvpBusy: boolean;
  onRsvp: (params: {
    rideId: string;
    rsvpStatus: RsvpStatus;
    motorcycleId: string | null;
    hasPillion: boolean;
  }) => void;
  onStatusChange: (rideId: string, status: RideStatus) => void;
  onDelete: (rideId: string) => void;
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

const STOP_LABELS: Record<WaypointStopType, { label: string; icon: typeof Flag }> = {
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
  currentUserId,
  myMotorcycles,
  canPlanRides,
  rsvpBusy,
  onRsvp,
  onStatusChange,
  onDelete,
}: RideCardProps) {
  const myAttendance = ride.attendees.find((a) => a.user_id === currentUserId) ?? null;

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
  const [showMap, setShowMap] = useState<boolean>(true);
  const [showRoster, setShowRoster] = useState<boolean>(false);

  const goingList = ride.attendees.filter((a) => a.rsvp_status === 'going');
  const maybeList = ride.attendees.filter((a) => a.rsvp_status === 'maybe');

  const polyline = useMemo(
    () => parseRoutePolyline(ride.route_polyline),
    [ride.route_polyline]
  );

  const markers = useMemo<MapMarkerPoint[]>(() => {
    const list: MapMarkerPoint[] = [
      {
        lat: Number(ride.origin_lat),
        lng: Number(ride.origin_lng),
        label: `Salida: ${ride.origin_name}`,
        kind: 'origin',
      },
      ...ride.waypoints.map((w) => ({
        lat: Number(w.lat),
        lng: Number(w.lng),
        label: `Parada #${w.step_order}: ${w.name}`,
        kind: 'waypoint' as const,
        order: w.step_order,
      })),
      {
        lat: Number(ride.destination_lat),
        lng: Number(ride.destination_lng),
        label: `Destino: ${ride.destination_name}`,
        kind: 'destination',
      },
    ];
    return list;
  }, [ride]);

  const statusMeta = STATUS_STYLE[ride.status];
  const isEditableRsvp = ride.status === 'scheduled' || ride.status === 'in_progress';

  return (
    <article className="space-y-3.5 rounded-2xl border border-zinc-800/90 bg-zinc-900/75 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.className}`}
            >
              {statusMeta.label}
            </span>
            <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-300">
              {Number(ride.estimated_distance_km).toLocaleString('es-VE')} km{' '}
              {ride.is_round_trip ? '(Ida y vuelta)' : '(Solo ida)'}
            </span>
            {ride.estimated_duration_min && (
              <span className="text-[11px] font-semibold text-zinc-400">
                • {formatDuration(ride.estimated_duration_min)}
              </span>
            )}
          </div>
          <h3 className="text-base font-extrabold text-zinc-100">{ride.title}</h3>
        </div>

        {canPlanRides && (
          <button
            type="button"
            onClick={() => onDelete(ride.id)}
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
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-zinc-300">
            <Navigation className="h-3.5 w-3.5 text-amber-400" />
            {ride.origin_name} → {ride.destination_name}
          </span>
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className="text-[11px] font-bold text-amber-400"
          >
            {showMap ? 'Ocultar mapa' : 'Ver mapa'}
          </button>
        </div>

        {showMap && (
          <OsmRouteMap markers={markers} polyline={polyline} heightClass="h-52" />
        )}

        {ride.waypoints.length > 0 && (
          <ul className="space-y-1 rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-xs">
            {ride.waypoints.map((wp) => {
              const stopMeta = STOP_LABELS[wp.stop_type] ?? STOP_LABELS.checkpoint;
              const StopIcon = stopMeta.icon;
              return (
                <li key={wp.id} className="flex items-center gap-2 text-zinc-300">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[10px] font-black text-zinc-950">
                    {wp.step_order}
                  </span>
                  <StopIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate">
                    <strong>{stopMeta.label}:</strong> {wp.name}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {isEditableRsvp && (
        <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-200">
              Confirmar Asistencia (RSVP)
            </span>
            {myMotorcycles.length === 0 && (
              <Link
                to="/profile"
                className="text-[11px] font-bold text-amber-400 underline"
              >
                + Registrar mi moto
              </Link>
            )}
          </div>

          {myMotorcycles.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                value={selectedBikeId}
                onChange={(e) => setSelectedBikeId(e.target.value)}
                className="min-h-[40px] flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-100"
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

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => setShowRoster((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-200"
        >
          <Bike className="h-3.5 w-3.5 text-amber-400" />
          <span>
            {goingList.length} confirmados
            {maybeList.length > 0 ? ` • ${maybeList.length} en duda` : ''}
          </span>
          {showRoster ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {canPlanRides && (
          <select
            value={ride.status}
            onChange={(e) => onStatusChange(ride.id, e.target.value as RideStatus)}
            className="min-h-[40px] rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-xs font-bold text-zinc-300"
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
    </article>
  );
}
