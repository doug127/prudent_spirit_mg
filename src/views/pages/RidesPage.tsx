import { useMemo, useState, type FormEvent } from 'react';
import { Plus, X, Route, Trash2, Compass } from 'lucide-react';
import { useRideController } from '../../controllers/useRideController';
import type { DraftWaypointInput } from '../../models/rideModel';
import type { WaypointStopType } from '../../models/types';
import {
  reverseGeocodeOsm,
  type CalculatedOsmRoute,
  type GeoLocationOption,
} from '../../services/osmRoutingService';
import { INPUT_LIMITS } from '../../services/validationService';
import { OsmRouteMap, type MapMarkerPoint } from '../components/OsmRouteMap';
import { LocationSearchInput } from '../components/LocationSearchInput';
import { RideCard } from '../components/RideCard';
import { ErrorBanner } from '../components/ErrorBanner';

type TapTarget = 'origin' | 'destination' | null;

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
    rsvpBusyRideId,
    error,
    setError,
    canPlanRides,
    computeDraftRoute,
    publishRide,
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
  const [pendingStopType, setPendingStopType] = useState<WaypointStopType>('fuel');
  const [pendingStopLoc, setPendingStopLoc] = useState<GeoLocationOption | null>(null);
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [calculatedRoute, setCalculatedRoute] = useState<CalculatedOsmRoute | null>(null);
  const [tapTarget, setTapTarget] = useState<TapTarget>(null);

  function invalidateCalculated() {
    setCalculatedRoute(null);
  }

  function handleAddWaypoint() {
    if (!pendingStopLoc) return;
    setWaypoints((prev) => [
      ...prev,
      {
        name: pendingStopLoc.shortName,
        stop_type: pendingStopType,
        lat: pendingStopLoc.lat,
        lng: pendingStopLoc.lng,
      },
    ]);
    setPendingStopLoc(null);
    invalidateCalculated();
  }

  async function handleMapTap(lat: number, lng: number) {
    if (!tapTarget) return;
    const picked = await reverseGeocodeOsm(lat, lng);
    if (tapTarget === 'origin') {
      setOrigin(picked);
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
      setCalculatedRoute(res);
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
      calculatedRoute,
    });

    if (ok) {
      setTitle('');
      setDescription('');
      setMeetupAt('');
      setDepartureAt('');
      setOrigin(null);
      setDestination(null);
      setWaypoints([]);
      setIsRoundTrip(false);
      setCalculatedRoute(null);
      setShowPlanner(false);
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
        label: `Parada #${idx + 1}: ${wp.name}`,
        kind: 'waypoint',
        order: idx + 1,
      });
    });
    if (destination) {
      list.push({
        lat: destination.lat,
        lng: destination.lng,
        label: `Destino: ${destination.shortName}`,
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
            Trazado en OpenStreetMap y confirmación RSVP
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
            Planificar Nueva Rodada (OSM)
          </h3>

          <label className="block">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Nombre de la rodada</span>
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
              placeholder="Ej. Rodada Dominical Colonia Tovar"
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
            label="Punto de Encuentro (Salida)"
            placeholder="Buscar ciudad, plaza o estación..."
            value={origin}
            onSelect={(opt) => {
              setOrigin(opt);
              invalidateCalculated();
            }}
            onError={setError}
          />

          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-300">
                Paradas intermedias ({waypoints.length})
              </span>
              <select
                value={pendingStopType}
                onChange={(e) => setPendingStopType(e.target.value as WaypointStopType)}
                className="min-h-[34px] rounded-lg border border-zinc-800 bg-zinc-900 px-2 text-[11px] font-bold text-amber-300"
              >
                <option value="fuel">Combustible</option>
                <option value="regroup">Reagrupe</option>
                <option value="food">Comida</option>
                <option value="checkpoint">Punto de Control</option>
              </select>
            </div>

            <LocationSearchInput
              label="Buscar lugar de parada (opcional)"
              placeholder="Ej. E/S Bohío, Encrucijada..."
              value={pendingStopLoc}
              onSelect={setPendingStopLoc}
              onError={setError}
            />

            {pendingStopLoc && (
              <button
                type="button"
                onClick={handleAddWaypoint}
                className="min-h-[38px] w-full rounded-xl bg-zinc-800 text-xs font-bold text-amber-300"
              >
                + Agregar esta parada a la ruta
              </button>
            )}

            {waypoints.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {waypoints.map((wp, idx) => (
                  <li
                    key={`${wp.lat}-${wp.lng}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate text-zinc-200">
                      <strong>#{idx + 1}:</strong> {wp.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setWaypoints((prev) => prev.filter((_, i) => i !== idx));
                        invalidateCalculated();
                      }}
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
            label="Destino Final"
            placeholder="Buscar destino de la rodada..."
            value={destination}
            onSelect={(opt) => {
              setDestination(opt);
              invalidateCalculated();
            }}
            onError={setError}
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setTapTarget((prev) => (prev === 'origin' ? null : 'origin'))
                }
                className={`min-h-[36px] rounded-xl border px-2.5 text-[11px] font-bold ${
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
                  setTapTarget((prev) =>
                    prev === 'destination' ? null : 'destination'
                  )
                }
                className={`min-h-[36px] rounded-xl border px-2.5 text-[11px] font-bold ${
                  tapTarget === 'destination'
                    ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                Marcar B en mapa
              </button>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-zinc-300">
              <input
                type="checkbox"
                checked={isRoundTrip}
                onChange={(e) => {
                  setIsRoundTrip(e.target.checked);
                  invalidateCalculated();
                }}
                className="accent-amber-500"
              />
              Ida y vuelta
            </label>
          </div>

          {tapTarget && (
            <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-[11px] font-semibold text-amber-300">
              Toca cualquier punto sobre el mapa para fijar{' '}
              {tapTarget === 'origin' ? 'la Salida (A)' : 'el Destino (B)'}.
            </p>
          )}

          <OsmRouteMap
            markers={draftMarkers}
            polyline={calculatedRoute?.coordinates ?? []}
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
              ? 'Calculando carretera y km...'
              : 'Trazar Ruta y Calcular Kilómetros'}
          </button>

          {calculatedRoute && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-emerald-200">Distancia calculada:</span>
              <span className="text-sm font-black text-emerald-300">
                {calculatedRoute.distanceKm.toLocaleString('es-VE')} km • ~
                {calculatedRoute.durationMin} min
              </span>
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
              placeholder="Ej. Tanque lleno a la llegada, impermeable, revisión de presión de cauchos..."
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
          onClick={() => setTabFilter('upcoming')}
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
          onClick={() => setTabFilter('history')}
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
              ? 'Toca "Planificar" arriba para trazar la próxima ruta en OpenStreetMap.'
              : 'Cuando se planifiquen nuevas rutas del grupo aparecerán aquí.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {rides.map((ride) => (
            <RideCard
              key={ride.id}
              ride={ride}
              currentUserId={currentUserId}
              myMotorcycles={myMotorcycles}
              canPlanRides={canPlanRides}
              rsvpBusy={rsvpBusyRideId === ride.id}
              onRsvp={(payload) => void submitRsvp(payload)}
              onStatusChange={(id, st) => void changeRideStatus(id, st)}
              onDelete={(id) => void deleteRide(id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
