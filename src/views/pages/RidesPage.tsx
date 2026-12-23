import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Plus,
  X,
  Route,
  Trash2,
  Compass,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { useRideController } from '../../controllers/useRideController';
import type { DraftWaypointInput } from '../../models/rideModel';
import type { RideItem, WaypointStopType } from '../../models/types';
import {
  reverseGeocodeOsm,
  type CalculatedItineraryBundle,
  type GeoLocationOption,
} from '../../services/osmRoutingService';
import { INPUT_LIMITS } from '../../services/validationService';
import { OsmRouteMap, type MapMarkerPoint } from '../components/OsmRouteMap';
import { LocationSearchInput } from '../components/LocationSearchInput';
import { RideCard, STOP_LABELS } from '../components/RideCard';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';

type TapTarget = 'origin' | 'waypoint' | 'destination' | null;

export function RidesPage() {
  const {
    currentUserId,
    rides,
    myMotorcycles,
    tabFilter,
    setTabFilter,
    loading,
    calculatingRoute,
    saving,
    updatingItineraryRideId,
    rsvpBusyRideId,
    error,
    setError,
    canPlanRides,
    canManageFormation,
    computeDraftRoute,
    publishRide,
    addPointToExistingRide,
    submitRsvp,
    changeRideStatus,
    deleteRide,
  } = useRideController();

  const [showPlanner, setShowPlanner] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetupAt, setMeetupAt] = useState('');
  const [departureAt, setDepartureAt] = useState('');
  const [origin, setOrigin] = useState<GeoLocationOption | null>(null);
  const [destination, setDestination] = useState<GeoLocationOption | null>(null);
  const [waypoints, setWaypoints] = useState<DraftWaypointInput[]>([]);

  const [pendingStopType, setPendingStopType] = useState<WaypointStopType>('hotel');
  const [pendingStopLoc, setPendingStopLoc] = useState<GeoLocationOption | null>(null);
  const [pendingIsOptional, setPendingIsOptional] = useState(false);
  const [pendingReturnToPrev, setPendingReturnToPrev] = useState(false);

  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [calculatedBundle, setCalculatedBundle] =
    useState<CalculatedItineraryBundle | null>(null);
  const [tapTarget, setTapTarget] = useState<TapTarget>(null);

  const [rideToDelete, setRideToDelete] = useState<RideItem | null>(null);
  const [deletingRide, setDeletingRide] = useState(false);
  const [waypointIndexToDelete, setWaypointIndexToDelete] = useState<number | null>(
    null
  );

  // Acordeón de rodadas (tanto en Próximas como en Historial): solo la primera arranca abierta y resaltada
  const featuredRideId = rides[0]?.id ?? null;
  const [expandedRidesMap, setExpandedRidesMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!featuredRideId) return;
    setExpandedRidesMap((prev) => {
      if (featuredRideId in prev) return prev;
      return { [featuredRideId]: true };
    });
  }, [featuredRideId, tabFilter]);

  function isRideExpanded(rideId: string, index: number): boolean {
    if (rideId in expandedRidesMap) return expandedRidesMap[rideId];
    return index === 0;
  }

  function handleToggleRideExpand(rideId: string, index: number) {
    const current = isRideExpanded(rideId, index);
    setExpandedRidesMap((prev) => ({
      ...prev,
      [rideId]: !current,
    }));
  }

  function invalidateCalculated() {
    setCalculatedBundle(null);
  }

  function handleAddWaypoint() {
    if (!pendingStopLoc) return;
    const prevAnchor =
      waypoints.length > 0
        ? waypoints[waypoints.length - 1]
        : origin
          ? { name: origin.shortName, lat: origin.lat, lng: origin.lng }
          : null;

    const additions: DraftWaypointInput[] = [
      {
        name: pendingStopLoc.shortName,
        stop_type: pendingStopType,
        is_optional: pendingIsOptional,
        lat: pendingStopLoc.lat,
        lng: pendingStopLoc.lng,
      },
    ];

    if (pendingReturnToPrev && prevAnchor) {
      additions.push({
        name: `Retorno a ${prevAnchor.name}`,
        stop_type: 'return_point',
        is_optional: pendingIsOptional,
        lat: prevAnchor.lat,
        lng: prevAnchor.lng,
      });
    }

    setWaypoints((prev) => [...prev, ...additions]);
    setPendingStopLoc(null);
    setPendingReturnToPrev(false);
    invalidateCalculated();
  }

  function moveWaypoint(index: number, direction: -1 | 1) {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= waypoints.length) return;
    setWaypoints((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
    invalidateCalculated();
  }

  async function handleMapTap(lat: number, lng: number) {
    if (!tapTarget) return;
    const picked = await reverseGeocodeOsm(lat, lng);
    if (tapTarget === 'origin') {
      setOrigin(picked);
    } else if (tapTarget === 'waypoint') {
      setPendingStopLoc(picked);
    } else {
      setDestination(picked);
    }
    setTapTarget(null);
    invalidateCalculated();
  }

  async function handleCalculatePreview() {
    const res = await computeDraftRoute({
      origin,
      waypoints,
      destination,
      isRoundTrip,
    });
    if (res) {
      setCalculatedBundle(res);
    }
  }

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    const ok = await publishRide({
      title,
      description,
      meetupAt,
      departureAt,
      origin,
      waypoints,
      destination,
      isRoundTrip,
      calculatedBundle,
    });

    if (ok) {
      setTitle('');
      setDescription('');
      setMeetupAt('');
      setDepartureAt('');
      setOrigin(null);
      setDestination(null);
      setWaypoints([]);
      setPendingIsOptional(false);
      setPendingReturnToPrev(false);
      setIsRoundTrip(false);
      setCalculatedBundle(null);
      setShowPlanner(false);
      setExpandedRidesMap({});
    }
  }

  const draftMarkers = useMemo<MapMarkerPoint[]>(() => {
    const list: MapMarkerPoint[] = [];
    if (origin) {
      list.push({
        lat: origin.lat,
        lng: origin.lng,
        label: `Salida: ${origin.shortName}`,
        kind: 'origin',
      });
    }
    waypoints.forEach((wp, idx) => {
      list.push({
        lat: wp.lat,
        lng: wp.lng,
        label: `${wp.is_optional ? '[Opcional] ' : ''}#${idx + 1}: ${wp.name}`,
        kind: 'waypoint',
        order: idx + 1,
        isOptional: wp.is_optional,
      });
    });
    if (destination) {
      list.push({
        lat: destination.lat,
        lng: destination.lng,
        label: `Cierre / Destino: ${destination.shortName}`,
        kind: 'destination',
      });
    }
    return list;
  }, [origin, waypoints, destination]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-100">Rutas y Rodadas</h2>
          <p className="text-xs text-zinc-400">
            Itinerarios multipunto, paradas opcionales y RSVP
          </p>
        </div>

        {canPlanRides && (
          <button
            type="button"
            onClick={() => setShowPlanner((v) => !v)}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-xs font-extrabold text-zinc-950"
          >
            {showPlanner ? (
              <>
                <X className="h-4 w-4" /> Cerrar
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" /> Planificar
              </>
            )}
          </button>
        )}
      </div>

      <ErrorBanner error={error} />

      {canPlanRides && showPlanner && (
        <form
          onSubmit={handlePublish}
          className="space-y-3.5 rounded-2xl border border-amber-500/35 bg-zinc-900/90 p-4"
        >
          <h3 className="text-sm font-extrabold text-amber-400">
            Planificar Itinerario de Rodada (OSM)
          </h3>

          <label className="block">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Nombre de la rodada / viaje</span>
              <span className="text-[11px] text-zinc-500">
                {title.length}/{INPUT_LIMITS.RIDE_TITLE_MAX}
              </span>
            </div>
            <input
              type="text"
              required
              maxLength={INPUT_LIMITS.RIDE_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Viaje Mérida: Hotel + Ruta Páramo"
              className="min-h-[46px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-2.5">
            <label className="block">
              <span className="mb-1 block text-xs text-zinc-400">
                Concentración (Fecha y Hora)
              </span>
              <input
                type="datetime-local"
                required
                value={meetupAt}
                onChange={(e) => setMeetupAt(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs text-zinc-400">
                Hora de Salida — KSU (Fecha y Hora)
              </span>
              <input
                type="datetime-local"
                required
                value={departureAt}
                onChange={(e) => setDepartureAt(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100"
              />
            </label>
          </div>

          <LocationSearchInput
            label="Punto Inicial de Salida (A)"
            placeholder="Buscar punto de encuentro inicial..."
            value={origin}
            onSelect={(opt) => {
              setOrigin(opt);
              invalidateCalculated();
            }}
            onError={setError}
          />

          {/* Constructor multipunto: Hoteles, Puntos Turísticos, Retornos y Paradas Opcionales */}
          <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/75 p-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-extrabold text-zinc-200">
                Puntos y Tramos del Viaje ({waypoints.length})
              </span>
              <select
                value={pendingStopType}
                onChange={(e) => setPendingStopType(e.target.value as WaypointStopType)}
                className="min-h-[40px] w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs font-bold text-amber-300"
              >
                <option value="hotel">Tipo: Hotel / Hospedaje</option>
                <option value="tourism">Tipo: Punto Turístico</option>
                <option value="destination_leg">Tipo: Tramo / Destino parcial</option>
                <option value="fuel">Tipo: Combustible</option>
                <option value="food">Tipo: Comida</option>
                <option value="regroup">Tipo: Reagrupe</option>
                <option value="checkpoint">Tipo: Punto de Control</option>
              </select>
            </div>

            <LocationSearchInput
              label="Agregar tramo, hotel, paseo turístico o parada"
              placeholder="Ej. Hotel, Laguna, Mirador, Gasolinera..."
              value={pendingStopLoc}
              onSelect={setPendingStopLoc}
              onError={setError}
            />

            <div className="space-y-1.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={pendingIsOptional}
                  onChange={(e) => setPendingIsOptional(e.target.checked)}
                  className="accent-sky-400"
                />
                <span>
                  Marcar como <strong>parada / salida opcional</strong>
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={pendingReturnToPrev}
                  onChange={(e) => setPendingReturnToPrev(e.target.checked)}
                  disabled={!origin && waypoints.length === 0}
                  className="accent-amber-500"
                />
                <span>
                  Agregar también <strong>retorno al punto anterior</strong> (ej. Hotel →
                  Turismo → Hotel)
                </span>
              </label>
            </div>

            {pendingStopLoc && (
              <button
                type="button"
                onClick={handleAddWaypoint}
                className="min-h-[40px] w-full rounded-xl bg-amber-500/20 border border-amber-500/40 text-xs font-extrabold text-amber-300"
              >
                + Añadir al Itinerario
              </button>
            )}

            {waypoints.length > 0 && (
              <ul className="space-y-1.5 border-t border-zinc-800 pt-2">
                {waypoints.map((wp, idx) => {
                  const meta = STOP_LABELS[wp.stop_type] ?? STOP_LABELS.checkpoint;
                  return (
                    <li
                      key={`${wp.lat}-${wp.lng}-${idx}`}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-zinc-100">
                          #{idx + 1} • {wp.name}
                        </p>
                        <p className="text-[10px] text-zinc-400">
                          {meta.label}
                          {wp.is_optional ? ' • Opcional (+km)' : ' • Oficial'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveWaypoint(idx, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-950 text-zinc-400 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === waypoints.length - 1}
                          onClick={() => moveWaypoint(idx, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-950 text-zinc-400 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setWaypointIndexToDelete(idx)}
                          className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-950 text-zinc-400 active:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <LocationSearchInput
            label="Punto Final de Cierre / Llegada (B)"
            placeholder="Buscar destino final o punto de cierre..."
            value={destination}
            onSelect={(opt) => {
              setDestination(opt);
              invalidateCalculated();
            }}
            onError={setError}
          />

          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setTapTarget((prev) => (prev === 'origin' ? null : 'origin'))
                }
                className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold ${
                  tapTarget === 'origin'
                    ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                Pin A (Salida)
              </button>
              <button
                type="button"
                onClick={() =>
                  setTapTarget((prev) => (prev === 'waypoint' ? null : 'waypoint'))
                }
                className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold ${
                  tapTarget === 'waypoint'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                Pin Tramo
              </button>
              <button
                type="button"
                onClick={() =>
                  setTapTarget((prev) =>
                    prev === 'destination' ? null : 'destination'
                  )
                }
                className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-bold ${
                  tapTarget === 'destination'
                    ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                Pin B (Cierre)
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-xs font-bold text-zinc-300">
              <input
                type="checkbox"
                checked={isRoundTrip}
                onChange={(e) => {
                  setIsRoundTrip(e.target.checked);
                  invalidateCalculated();
                }}
                className="accent-amber-500"
              />
              <span>Incluir retorno final al punto de salida (A)</span>
            </label>
          </div>

          {tapTarget && (
            <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-[11px] font-semibold text-amber-300">
              Toca el mapa para ubicar{' '}
              {tapTarget === 'origin'
                ? 'la Salida (A)'
                : tapTarget === 'waypoint'
                  ? 'el Tramo / Parada'
                  : 'el Cierre (B)'}
              .
            </p>
          )}

          <OsmRouteMap
            markers={draftMarkers}
            polyline={calculatedBundle?.baseRoute.coordinates ?? []}
            secondaryPolyline={
              calculatedBundle && calculatedBundle.optionalDistanceKm > 0
                ? calculatedBundle.fullRoute.coordinates
                : []
            }
            heightClass="h-56"
            onMapTap={(lat, lng) => void handleMapTap(lat, lng)}
          />

          <button
            type="button"
            disabled={calculatingRoute || !origin || !destination}
            onClick={() => void handleCalculatePreview()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 text-xs font-extrabold text-amber-300 disabled:opacity-40"
          >
            <Route className="h-4 w-4" />
            {calculatingRoute
              ? 'Calculando todos los tramos en OSM...'
              : 'Trazar Itinerario y Calcular Kilómetros'}
          </button>

          {calculatedBundle && (
            <div className="space-y-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-200">Ruta Base Oficial:</span>
                <span className="font-black text-emerald-300">
                  {calculatedBundle.baseRoute.distanceKm.toLocaleString('es-VE')} km
                </span>
              </div>
              {calculatedBundle.optionalDistanceKm > 0 && (
                <>
                  <div className="flex items-center justify-between text-sky-300">
                    <span>+ Salidas / Paradas Opcionales:</span>
                    <span className="font-bold">
                      +{calculatedBundle.optionalDistanceKm.toLocaleString('es-VE')} km
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-emerald-500/20 pt-1 text-white">
                    <span className="font-bold">Total Ruta Completa:</span>
                    <span className="text-sm font-black text-amber-300">
                      {calculatedBundle.fullRoute.distanceKm.toLocaleString('es-VE')} km
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">
              Recomendaciones / Equipo obligatorio (opcional)
            </span>
            <textarea
              rows={3}
              maxLength={INPUT_LIMITS.RIDE_DESCRIPTION_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Tanque lleno, impermeable, equipaje para 2 noches..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={saving || calculatingRoute}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-extrabold text-zinc-950 disabled:opacity-60"
          >
            {saving ? 'Publicando rodada...' : 'Publicar Rodada Oficial'}
          </button>
        </form>
      )}

      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-1">
        <button
          type="button"
          onClick={() => {
            setTabFilter('upcoming');
            setExpandedRidesMap({});
          }}
          className={`min-h-[40px] rounded-xl text-xs font-bold ${
            tabFilter === 'upcoming'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          Próximas / Activas
        </button>
        <button
          type="button"
          onClick={() => {
            setTabFilter('history');
            setExpandedRidesMap({});
          }}
          className={`min-h-[40px] rounded-xl text-xs font-bold ${
            tabFilter === 'history'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          Historial
        </button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-xs text-zinc-400">Cargando rodadas...</p>
      ) : rides.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Compass className="mx-auto h-9 w-9 text-zinc-600" />
          <p className="mt-2 text-sm font-bold text-zinc-300">
            {tabFilter === 'upcoming'
              ? 'No hay rodadas programadas aún'
              : 'Aún no hay rodadas en el historial'}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {canPlanRides && tabFilter === 'upcoming'
              ? 'Toca "Planificar" arriba para armar un viaje multipunto en OpenStreetMap.'
              : 'Cuando se planifiquen nuevas rutas del grupo aparecerán aquí.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {rides.map((ride, index) => (
            <RideCard
              key={ride.id}
              ride={ride}
              isFeatured={index === 0}
              isExpanded={isRideExpanded(ride.id, index)}
              onToggleExpand={() => handleToggleRideExpand(ride.id, index)}
              currentUserId={currentUserId}
              myMotorcycles={myMotorcycles}
              canPlanRides={canPlanRides}
              canManageFormation={canManageFormation}
              rsvpBusy={rsvpBusyRideId === ride.id}
              updatingItinerary={updatingItineraryRideId === ride.id}
              onRsvp={(payload) => void submitRsvp(payload)}
              onAppendPoint={(payload) => addPointToExistingRide(payload)}
              onStatusChange={(id, st) => {
                setExpandedRidesMap({});
                void changeRideStatus(id, st);
              }}
              onRequestDelete={(target) => setRideToDelete(target)}
              onError={setError}
            />
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(rideToDelete)}
        title="¿Eliminar rodada?"
        description={
          rideToDelete
            ? `Vas a eliminar la rodada "${rideToDelete.title}" junto con su itinerario y confirmaciones. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Sí, eliminar"
        loading={deletingRide}
        onCancel={() => setRideToDelete(null)}
        onConfirm={async () => {
          if (!rideToDelete) return;
          setDeletingRide(true);
          try {
            await deleteRide(rideToDelete.id);
            setRideToDelete(null);
          } finally {
            setDeletingRide(false);
          }
        }}
      />

      <ConfirmModal
        open={waypointIndexToDelete !== null}
        title="¿Quitar punto del itinerario?"
        description={
          waypointIndexToDelete !== null && waypoints[waypointIndexToDelete]
            ? `¿Deseas quitar el punto #${waypointIndexToDelete + 1} ("${waypoints[waypointIndexToDelete].name}") del itinerario?`
            : ''
        }
        confirmLabel="Sí, quitar"
        onCancel={() => setWaypointIndexToDelete(null)}
        onConfirm={() => {
          if (waypointIndexToDelete === null) return;
          setWaypoints((prev) => prev.filter((_, i) => i !== waypointIndexToDelete));
          setWaypointIndexToDelete(null);
          invalidateCalculated();
        }}
      />
    </div>
  );
}
