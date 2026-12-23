import { useMemo, useState } from 'react';
import {
  Calendar,
  MapPin,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  RotateCcw,
  Bike,
  Compass,
  Map as MapIcon,
} from 'lucide-react';
import type { MileageLogItem } from '../../models/types';
import { parseRoutePolyline } from '../../services/osmRoutingService';
import { INPUT_LIMITS } from '../../services/validationService';
import { OsmRouteMap, type MapMarkerPoint } from './OsmRouteMap';
import { RankBadge } from './RankBadge';

interface MileageLogCardProps {
  log: MileageLogItem;
  mode: 'member' | 'approver';
  busy?: boolean;
  onRequestDelete?: (log: MileageLogItem) => void;
  onRetryRejected?: (log: MileageLogItem) => void;
  onApprove?: (params: {
    logId: string;
    approvedKm: number;
    reviewNotes?: string;
  }) => void;
  onReject?: (logId: string, reason: string) => void;
}

const STATUS_BADGE = {
  pending: {
    label: 'En Revisión',
    className: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    icon: Clock,
  },
  approved: {
    label: 'Autorizado',
    className: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rechazado',
    className: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    icon: XCircle,
  },
} as const;

export function MileageLogCard({
  log,
  mode,
  busy = false,
  onRequestDelete,
  onRetryRejected,
  onApprove,
  onReject,
}: MileageLogCardProps) {
  const [showMap, setShowMap] = useState(mode === 'approver');
  const [approvedKmInput, setApprovedKmInput] = useState<string>(
    String(log.calculated_km)
  );
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const statusMeta = STATUS_BADGE[log.status];
  const StatusIcon = statusMeta.icon;
  const effectiveKm =
    log.status === 'approved' && log.approved_km !== null
      ? log.approved_km
      : log.calculated_km;

  const polyline = useMemo(
    () => parseRoutePolyline(log.route_polyline),
    [log.route_polyline]
  );

  const markers = useMemo<MapMarkerPoint[]>(() => {
    return [
      {
        lat: Number(log.origin_lat),
        lng: Number(log.origin_lng),
        label: `Partida: ${log.origin_name}`,
        kind: 'origin',
      },
      ...log.waypoints_json.map((w, idx) => ({
        lat: Number(w.lat),
        lng: Number(w.lng),
        label: `Paso #${idx + 1}: ${w.name}`,
        kind: 'waypoint' as const,
        order: idx + 1,
      })),
      {
        lat: Number(log.destination_lat),
        lng: Number(log.destination_lng),
        label: `Llegada: ${log.destination_name}`,
        kind: 'destination',
      },
    ];
  }, [log]);

  const requesterName = log.user?.biker_nickname
    ? `"${log.user.biker_nickname}" — ${log.user.full_name}`
    : log.user?.full_name || 'Motociclista';

  return (
    <article className="space-y-3 rounded-2xl border border-zinc-800/90 bg-zinc-900/75 p-4">
      {mode === 'approver' && log.user && (
        <div className="flex items-start justify-between gap-2 border-b border-zinc-800/80 pb-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-zinc-100">
              {requesterName}
            </p>
            <div className="mt-1">
              <RankBadge rank={log.user.rank} systemRole={log.user.system_role} />
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-amber-500/20 px-2.5 py-1 text-sm font-black text-amber-300">
            {log.calculated_km.toLocaleString('es-VE')} km
          </span>
        </div>
      )}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.className}`}
            >
              <StatusIcon className="h-3 w-3" />
              {statusMeta.label}
            </span>
            {mode === 'member' && (
              <span className="rounded-full bg-zinc-950 px-2.5 py-0.5 text-xs font-black text-amber-400">
                {effectiveKm.toLocaleString('es-VE')} km
              </span>
            )}
            {log.is_round_trip && (
              <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                Ida y vuelta
              </span>
            )}
          </div>

          <p className="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              {log.origin_name} → {log.destination_name}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-[11px] font-bold text-amber-300"
        >
          <MapIcon className="h-3.5 w-3.5" />
          {showMap ? 'Ocultar' : 'Mapa'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 text-zinc-500" />
          {log.ride_date}
        </span>
        {log.motorcycle && (
          <span className="inline-flex items-center gap-1">
            <Bike className="h-3.5 w-3.5 text-zinc-500" />
            {log.motorcycle.brand} {log.motorcycle.model}
          </span>
        )}
        {log.ride && (
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <Compass className="h-3.5 w-3.5" />
            Rodada: {log.ride.title}
          </span>
        )}
      </div>

      {log.member_notes && (
        <p className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-xs text-zinc-300">
          {log.member_notes}
        </p>
      )}

      {showMap && (
        <OsmRouteMap markers={markers} polyline={polyline} heightClass="h-44" />
      )}

      {log.status === 'rejected' && log.review_notes && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-200">
          <strong>Motivo del rechazo:</strong> {log.review_notes}
        </div>
      )}

      {log.status === 'approved' && log.reviewer && (
        <p className="text-[11px] text-emerald-300/90">
          Autorizado por{' '}
          <strong>
            {log.reviewer.biker_nickname
              ? `"${log.reviewer.biker_nickname}"`
              : log.reviewer.full_name}
          </strong>
        </p>
      )}

      {/* Acciones del Miembro */}
      {mode === 'member' && log.status === 'pending' && onRequestDelete && (
        <button
          type="button"
          onClick={() => onRequestDelete(log)}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 text-xs font-bold text-rose-300 active:bg-rose-500/15"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Cancelar Solicitud Pendiente
        </button>
      )}

      {mode === 'member' && log.status === 'rejected' && onRetryRejected && (
        <button
          type="button"
          onClick={() => onRetryRejected(log)}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 text-xs font-extrabold text-amber-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Corregir y Reenviar Solicitud
        </button>
      )}

      {/* Acciones del Autorizador (HU-14) */}
      {mode === 'approver' && onApprove && onReject && (
        <div className="space-y-2.5 border-t border-zinc-800 pt-3">
          <div className="flex items-center gap-2">
            <label className="min-w-0 flex-1 text-[11px] text-zinc-400">
              Km a autorizar (OSM: {log.calculated_km} km)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={approvedKmInput}
              onChange={(e) => setApprovedKmInput(e.target.value)}
              className="min-h-[38px] w-24 shrink-0 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-right text-xs font-extrabold text-amber-300"
            />
          </div>

          {!showRejectBox ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowRejectBox(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-xs font-extrabold text-rose-300 disabled:opacity-50"
              >
                <XCircle className="h-4 w-4" /> Rechazar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onApprove({
                    logId: log.id,
                    approvedKm: Number(approvedKmInput) || log.calculated_km,
                  })
                }
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-xs font-extrabold text-zinc-950 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {busy ? 'Procesando...' : 'Autorizar Km'}
              </button>
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-rose-500/35 bg-zinc-950 p-3">
              <textarea
                rows={2}
                maxLength={INPUT_LIMITS.REVIEW_NOTES_MAX}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Motivo obligatorio del rechazo (ej. fecha duplicada o destino incorrecto)..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-2.5 text-xs text-zinc-100 focus:border-rose-500 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRejectBox(false);
                    setRejectReason('');
                  }}
                  className="min-h-[40px] rounded-xl bg-zinc-800 text-xs font-bold text-zinc-300"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onReject(log.id, rejectReason)}
                  className="min-h-[40px] rounded-xl bg-rose-500 text-xs font-extrabold text-white disabled:opacity-50"
                >
                  Confirmar Rechazo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
