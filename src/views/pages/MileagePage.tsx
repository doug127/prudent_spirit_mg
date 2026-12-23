import { useMemo, useState, type FormEvent } from 'react';
import {
  Gauge,
  Plus,
  X,
  Route,
  CheckCircle2,
  Trophy,
  Trash2,
} from 'lucide-react';
import { useMileageController } from '../../controllers/useMileageController';
import type {
  MileageLogItem,
  MileageWaypointPoint,
  ProfileWithRank,
} from '../../models/types';
import {
  reverseGeocodeOsm,
  type CalculatedOsmRoute,
  type GeoLocationOption,
} from '../../services/osmRoutingService';
import { INPUT_LIMITS } from '../../services/validationService';
import { LocationSearchInput } from '../components/LocationSearchInput';
import { OsmRouteMap, type MapMarkerPoint } from '../components/OsmRouteMap';
import { MileageLogCard } from '../components/MileageLogCard';
import { MileageRankingList } from '../components/MileageRankingList';
import { MemberProfileSummaryModal } from '../components/MemberProfileSummaryModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';

type MileageTab = 'my' | 'ranking' | 'approvals';
type TapTarget = 'origin' | 'destination' | null;

function todayLocalDate(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function MileagePage() {
  const {
    currentUserId,
    myLogs,
    pendingApprovals,
    myMotorcycles,
    officialRides,
    ranking,
    rankingPeriod,
    setRankingPeriod,
    stats,
    loading,
    calculatingRoute,
    saving,
    reviewingId,
    error,
    setError,
    feedback,
    canApprove,
    computeRoutePreview,
    submitMileageRequest,
    approveRequest,
    rejectRequest,
    deletePendingRequest,
  } = useMileageController();

  const [activeTab, setActiveTab] = useState<MileageTab>('my');
  const [showForm, setShowForm] = useState(false);

  const [linkedRideId, setLinkedRideId] = useState<string>('');
  const [rideDate, setRideDate] = useState<string>(todayLocalDate);
  const [motorcycleId, setMotorcycleId] = useState<string>('');
  const [origin, setOrigin] = useState<GeoLocationOption | null>(null);
  const [destination, setDestination] = useState<GeoLocationOption | null>(null);
  const [waypoints, setWaypoints] = useState<MileageWaypointPoint[]>([]);
  const [pendingStepLoc, setPendingStepLoc] = useState<GeoLocationOption | null>(null);
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [memberNotes, setMemberNotes] = useState('');
  const [calculatedRoute, setCalculatedRoute] = useState<CalculatedOsmRoute | null>(
    null
  );
  const [tapTarget, setTapTarget] = useState<TapTarget>(null);

  const [logToDelete, setLogToDelete] = useState<MileageLogItem | null>(null);
  const [deletingLog, setDeletingLog] = useState(false);
  const [stepIdxToDelete, setStepIdxToDelete] = useState<number | null>(null);
  const [selectedMember, setSelectedMember] = useState<ProfileWithRank | null>(null);

  const selectedBikeId =
    motorcycleId ||
    myMotorcycles.find((b) => b.is_primary)?.id ||
    myMotorcycles[0]?.id ||
    '';

  function handleSelectOfficialRide(rideId: string) {
    setLinkedRideId(rideId);
    setCalculatedRoute(null);
    if (!rideId) return;

    const found = officialRides.find((r) => r.id === rideId);
    if (!found) return;

    setRideDate(found.meetup_at.slice(0, 10));
    setOrigin({
      shortName: found.origin_name,
      displayName: found.origin_name,
      lat: Number(found.origin_lat),
      lng: Number(found.origin_lng),
    });
    setDestination({
      shortName: found.destination_name,
      displayName: found.destination_name,
      lat: Number(found.destination_lat),
      lng: Number(found.destination_lng),
    });

    // Precargar tramos obligatorios + tramos opcionales que el usuario haya marcado en RSVP
    const myRsvp = found.attendees.find((a) => a.user_id === currentUserId);
    const chosenOptionalSet = new Set(myRsvp?.completed_optional_waypoint_ids ?? []);
    const preloadedSteps: MileageWaypointPoint[] = found.waypoints
      .filter((w) => !w.is_optional || chosenOptionalSet.has(w.id))
      .map((w) => ({
        name: w.name,
        lat: Number(w.lat),
        lng: Number(w.lng),
      }));

    setWaypoints(preloadedSteps);
    setIsRoundTrip(found.is_round_trip);
    if (myRsvp?.motorcycle_id) {
      setMotorcycleId(myRsvp.motorcycle_id);
    }
  }

  function handleRetryRejected(log: MileageLogItem) {
    setLinkedRideId(log.ride_id ?? '');
    setRideDate(log.ride_date);
    setMotorcycleId(log.motorcycle_id ?? '');
    setOrigin({
      shortName: log.origin_name,
      displayName: log.origin_name,
      lat: Number(log.origin_lat),
      lng: Number(log.origin_lng),
    });
    setDestination({
      shortName: log.destination_name,
      displayName: log.destination_name,
      lat: Number(log.destination_lat),
      lng: Number(log.destination_lng),
    });
    setWaypoints(log.waypoints_json ?? []);
    setIsRoundTrip(log.is_round_trip);
    setMemberNotes(log.member_notes ?? '');
    setCalculatedRoute(null);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleMapTap(lat: number, lng: number) {
    if (!tapTarget) return;
    const picked = await reverseGeocodeOsm(lat, lng);
    if (tapTarget === 'origin') setOrigin(picked);
    else setDestination(picked);
    setTapTarget(null);
    setCalculatedRoute(null);
  }

  async function handleCalculate() {
    const res = await computeRoutePreview({
      origin,
      waypoints,
      destination,
      isRoundTrip,
    });
    if (res) setCalculatedRoute(res);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const ok = await submitMileageRequest({
      rideDate,
      motorcycleId: selectedBikeId || null,
      rideId: linkedRideId || null,
      origin,
      waypoints,
      destination,
      isRoundTrip,
      calculatedRoute,
      memberNotes,
    });

    if (ok) {
      setLinkedRideId('');
      setOrigin(null);
      setDestination(null);
      setWaypoints([]);
      setIsRoundTrip(false);
      setMemberNotes('');
      setCalculatedRoute(null);
      setShowForm(false);
    }
  }

  const draftMarkers = useMemo<MapMarkerPoint[]>(() => {
    const list: MapMarkerPoint[] = [];
    if (origin) {
      list.push({
        lat: origin.lat,
        lng: origin.lng,
        label: `Partida: ${origin.shortName}`,
        kind: 'origin',
      });
    }
    waypoints.forEach((w, idx) => {
      list.push({
        lat: w.lat,
        lng: w.lng,
        label: `Paso #${idx + 1}: ${w.name}`,
        kind: 'waypoint',
        order: idx + 1,
      });
    });
    if (destination) {
      list.push({
        lat: destination.lat,
        lng: destination.lng,
        label: `Llegada: ${destination.shortName}`,
        kind: 'destination',
      });
    }
    return list;
  }, [origin, waypoints, destination]);

  const effectiveTab: MileageTab =
    activeTab === 'approvals' && !canApprove ? 'my' : activeTab;

  return (
    <div className="space-y-4">
      <div
        className={`grid gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-1 ${
          canApprove ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab('my')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
            effectiveTab === 'my'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          <Gauge className="h-3.5 w-3.5" /> Mi Km
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ranking')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
            effectiveTab === 'ranking'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          <Trophy className="h-3.5 w-3.5" /> Ranking
        </button>

        {canApprove && (
          <button
            type="button"
            onClick={() => setActiveTab('approvals')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
              effectiveTab === 'approvals'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 active:text-zinc-100'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Autorizar</span>
            {pendingApprovals.length > 0 && (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-black text-white">
                {pendingApprovals.length}
              </span>
            )}
          </button>
        )}
      </div>

      <ErrorBanner error={error} />

      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-300">
          {feedback}
        </div>
      )}

      {effectiveTab === 'my' && (
        <div className="space-y-4">
          {/* Odómetro Oficial del Motociclista */}
          <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/15 via-zinc-900 to-zinc-950 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-extrabold tracking-wider text-amber-400 uppercase">
                  Odómetro Oficial Autorizado
                </p>
                <p className="mt-0.5 text-3xl font-black text-white">
                  {stats.approvedKm.toLocaleString('es-VE')}{' '}
                  <span className="text-base font-bold text-amber-400">km</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-xs font-extrabold text-zinc-950"
              >
                {showForm ? (
                  <>
                    <X className="h-4 w-4" /> Cerrar
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" /> Registrar Km
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-800/80 pt-3 text-xs">
              <div className="rounded-xl bg-zinc-950/75 p-2.5">
                <p className="text-[10px] text-zinc-500 uppercase">
                  Año {stats.currentYear}
                </p>
                <p className="font-extrabold text-emerald-300">
                  {stats.yearApprovedKm.toLocaleString('es-VE')} km
                </p>
              </div>
              <div className="rounded-xl bg-zinc-950/75 p-2.5">
                <p className="text-[10px] text-zinc-500 uppercase">En Revisión</p>
                <p className="font-extrabold text-amber-300">
                  {stats.pendingKm.toLocaleString('es-VE')} km
                </p>
              </div>
            </div>
          </section>

          {/* Formulario HU-13: Partida -> Llegada (OSM) */}
          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="space-y-3.5 rounded-2xl border border-amber-500/35 bg-zinc-900/90 p-4"
            >
              <h3 className="text-sm font-extrabold text-amber-400">
                Registrar Kilometraje (Partida → Llegada)
              </h3>

              {officialRides.length > 0 && (
                <label className="block">
                  <span className="mb-1 block text-xs text-zinc-400">
                    Vincular a Rodada Oficial (opcional — precarga la ruta)
                  </span>
                  <select
                    value={linkedRideId}
                    onChange={(e) => handleSelectOfficialRide(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100"
                  >
                    <option value="">Recorrido individual (sin rodada vinculada)</option>
                    {officialRides.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({Number(r.estimated_distance_km)} km base)
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs text-zinc-400">
                    Fecha del recorrido
                  </span>
                  <input
                    type="date"
                    required
                    value={rideDate}
                    onChange={(e) => setRideDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs text-zinc-400">Motocicleta</span>
                  <select
                    value={selectedBikeId}
                    onChange={(e) => setMotorcycleId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100"
                  >
                    {myMotorcycles.length === 0 ? (
                      <option value="">Sin moto registrada</option>
                    ) : (
                      myMotorcycles.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.brand} {b.model}
                        </option>
                      ))
                    )}
                  </select>
                </label>
              </div>

              <LocationSearchInput
                label="Punto de Partida (A)"
                placeholder="¿Desde dónde saliste?"
                value={origin}
                onSelect={(opt) => {
                  setOrigin(opt);
                  setCalculatedRoute(null);
                }}
                onError={setError}
              />

              {/* Puntos de paso opcionales (hasta 3) */}
              <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                <span className="block text-xs font-bold text-zinc-300">
                  Puntos de paso intermedios ({waypoints.length}/3 opcionales)
                </span>
                {waypoints.length < 3 && (
                  <>
                    <LocationSearchInput
                      label="Agregar punto de paso"
                      placeholder="Ej. Hotel, Punto turístico, Peaje..."
                      value={pendingStepLoc}
                      onSelect={setPendingStepLoc}
                      onError={setError}
                    />
                    {pendingStepLoc && (
                      <button
                        type="button"
                        onClick={() => {
                          setWaypoints((prev) => [
                            ...prev,
                            {
                              name: pendingStepLoc.shortName,
                              lat: pendingStepLoc.lat,
                              lng: pendingStepLoc.lng,
                            },
                          ]);
                          setPendingStepLoc(null);
                          setCalculatedRoute(null);
                        }}
                        className="min-h-[38px] w-full rounded-xl bg-zinc-800 text-xs font-bold text-amber-300"
                      >
                        + Agregar punto de paso
                      </button>
                    )}
                  </>
                )}

                {waypoints.length > 0 && (
                  <ul className="space-y-1.5">
                    {waypoints.map((w, idx) => (
                      <li
                        key={`${w.lat}-${w.lng}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate text-zinc-200">
                          #{idx + 1} • {w.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setStepIdxToDelete(idx)}
                          className="text-zinc-400 active:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <LocationSearchInput
                label="Punto de Llegada (B)"
                placeholder="¿Hasta dónde rodaste?"
                value={destination}
                onSelect={(opt) => {
                  setDestination(opt);
                  setCalculatedRoute(null);
                }}
                onError={setError}
              />

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setTapTarget((p) => (p === 'origin' ? null : 'origin'))
                    }
                    className={`min-h-[38px] rounded-xl border text-xs font-bold ${
                      tapTarget === 'origin'
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                    }`}
                  >
                    Marcar A en mapa
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTapTarget((p) => (p === 'destination' ? null : 'destination'))
                    }
                    className={`min-h-[38px] rounded-xl border text-xs font-bold ${
                      tapTarget === 'destination'
                        ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                    }`}
                  >
                    Marcar B en mapa
                  </button>
                </div>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-xs font-bold text-zinc-300">
                  <input
                    type="checkbox"
                    checked={isRoundTrip}
                    onChange={(e) => {
                      setIsRoundTrip(e.target.checked);
                      setCalculatedRoute(null);
                    }}
                    className="accent-amber-500"
                  />
                  <span>Recorrido de Ida y Vuelta (retorné al punto A)</span>
                </label>
              </div>

              {tapTarget && (
                <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-[11px] font-semibold text-amber-300">
                  Toca sobre el mapa para marcar{' '}
                  {tapTarget === 'origin' ? 'tu Partida (A)' : 'tu Llegada (B)'}.
                </p>
              )}

              <OsmRouteMap
                markers={draftMarkers}
                polyline={calculatedRoute?.coordinates ?? []}
                heightClass="h-48"
                onMapTap={(lat, lng) => void handleMapTap(lat, lng)}
              />

              <button
                type="button"
                disabled={calculatingRoute || !origin || !destination}
                onClick={() => void handleCalculate()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 text-xs font-extrabold text-amber-300 disabled:opacity-40"
              >
                <Route className="h-4 w-4" />
                {calculatingRoute
                  ? 'Calculando distancia real en OSM...'
                  : 'Calcular Kilómetros en OpenStreetMap'}
              </button>

              {calculatedRoute && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-emerald-200">
                    Kilómetros calculados:
                  </span>
                  <span className="text-base font-black text-emerald-300">
                    {calculatedRoute.distanceKm.toLocaleString('es-VE')} km
                  </span>
                </div>
              )}

              <label className="block">
                <span className="mb-1 block text-xs text-zinc-400">
                  Nota para el autorizador (opcional)
                </span>
                <textarea
                  rows={2}
                  maxLength={INPUT_LIMITS.MILEAGE_NOTES_MAX}
                  value={memberNotes}
                  onChange={(e) => setMemberNotes(e.target.value)}
                  placeholder="Ej. Salí desde mi casa al punto de encuentro y completé la rodada..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={saving || calculatingRoute}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-extrabold text-zinc-950 disabled:opacity-60"
              >
                {saving ? 'Enviando...' : 'Enviar a Autorización'}
              </button>
            </form>
          )}

          {/* Historial Personal de Solicitudes */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold tracking-wider text-zinc-400 uppercase">
              Mi Historial de Kilometraje ({myLogs.length})
            </h3>

            {loading ? (
              <p className="py-8 text-center text-xs text-zinc-400">
                Cargando tus registros...
              </p>
            ) : myLogs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-7 text-center">
                <Gauge className="mx-auto h-9 w-9 text-zinc-600" />
                <p className="mt-2 text-sm font-bold text-zinc-300">
                  Aún no has registrado kilómetros
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Toca <strong>"+ Registrar Km"</strong> arriba, indica tu punto de
                  partida y llegada y envíalo a autorización.
                </p>
              </div>
            ) : (
              myLogs.map((log) => (
                <MileageLogCard
                  key={log.id}
                  log={log}
                  mode="member"
                  onRequestDelete={(target) => setLogToDelete(target)}
                  onRetryRejected={handleRetryRejected}
                />
              ))
            )}
          </div>
        </div>
      )}

      {effectiveTab === 'ranking' && (
        <MileageRankingList
          rows={ranking}
          period={rankingPeriod}
          currentYear={stats.currentYear}
          currentUserId={currentUserId}
          onChangePeriod={setRankingPeriod}
          onSelectMember={setSelectedMember}
        />
      )}

      {effectiveTab === 'approvals' && canApprove && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            Revisa el mapa <strong>Partida → Llegada</strong> de cada solicitud. Al pulsar{' '}
            <strong>Autorizar Km</strong>, se suman automáticamente al odómetro oficial y al
            ranking del club.
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-zinc-400">
              Cargando bandeja de aprobaciones...
            </p>
          ) : pendingApprovals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500/70" />
              <p className="mt-2 text-sm font-bold text-zinc-200">
                ¡Bandeja al día!
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                No hay solicitudes de kilometraje pendientes por autorizar.
              </p>
            </div>
          ) : (
            pendingApprovals.map((log) => (
              <MileageLogCard
                key={log.id}
                log={log}
                mode="approver"
                busy={reviewingId === log.id}
                onApprove={(payload) => void approveRequest(payload)}
                onReject={(id, reason) => void rejectRequest(id, reason)}
              />
            ))
          )}
        </div>
      )}

      <MemberProfileSummaryModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
      />

      <ConfirmModal
        open={Boolean(logToDelete)}
        title="¿Cancelar solicitud de kilometraje?"
        description={
          logToDelete
            ? `Vas a eliminar tu solicitud pendiente de ${logToDelete.calculated_km} km (${logToDelete.origin_name} → ${logToDelete.destination_name}).`
            : ''
        }
        confirmLabel="Sí, eliminar"
        loading={deletingLog}
        onCancel={() => setLogToDelete(null)}
        onConfirm={async () => {
          if (!logToDelete) return;
          setDeletingLog(true);
          try {
            await deletePendingRequest(logToDelete.id);
            setLogToDelete(null);
          } finally {
            setDeletingLog(false);
          }
        }}
      />

      <MemberProfileSummaryModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
      />

      <ConfirmModal
        open={stepIdxToDelete !== null}
        title="¿Quitar punto de paso?"
        description={
          stepIdxToDelete !== null && waypoints[stepIdxToDelete]
            ? `¿Deseas quitar "${waypoints[stepIdxToDelete].name}" de tu recorrido?`
            : ''
        }
        confirmLabel="Sí, quitar"
        onCancel={() => setStepIdxToDelete(null)}
        onConfirm={() => {
          if (stepIdxToDelete === null) return;
          setWaypoints((prev) => prev.filter((_, i) => i !== stepIdxToDelete));
          setStepIdxToDelete(null);
          setCalculatedRoute(null);
        }}
      />
    </div>
  );
}
