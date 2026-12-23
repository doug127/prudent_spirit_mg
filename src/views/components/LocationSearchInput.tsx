import { useState } from 'react';
import { Search, LocateFixed, CheckCircle2, X } from 'lucide-react';
import {
  reverseGeocodeOsm,
  searchOsmPlaces,
  type GeoLocationOption,
} from '../../services/osmRoutingService';
import { normalizeError, type AppError } from '../../services/errorService';

interface LocationSearchInputProps {
  label: string;
  placeholder: string;
  value: GeoLocationOption | null;
  onSelect: (option: GeoLocationOption | null) => void;
  onError?: (err: AppError) => void;
}

export function LocationSearchInput({
  label,
  placeholder,
  value,
  onSelect,
  onError,
}: LocationSearchInputProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoLocationOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  async function handleSearch() {
    if (query.trim().length < 3) return;
    setSearching(true);
    try {
      const found = await searchOsmPlaces(query);
      setResults(found);
    } catch (err) {
      onError?.(normalizeError(err, 'OSM.search'));
    } finally {
      setSearching(false);
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const option = await reverseGeocodeOsm(
            pos.coords.latitude,
            pos.coords.longitude
          );
          onSelect(option);
          setResults([]);
          setQuery('');
        } catch (err) {
          onError?.(normalizeError(err, 'OSM.gps'));
        } finally {
          setLocatingGps(false);
        }
      },
      (err) => {
        setLocatingGps(false);
        onError?.(normalizeError(err.message, 'OSM.gpsPermission'));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold text-zinc-300">{label}</span>

      {value ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-zinc-100">
                {value.shortName}
              </p>
              <p className="text-[10px] text-zinc-400">
                {value.lat.toFixed(4)}, {value.lng.toFixed(4)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-zinc-400 active:text-rose-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="flex w-full items-center gap-1.5">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder={placeholder}
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={searching || query.trim().length < 3}
              onClick={() => void handleSearch()}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-zinc-800 px-2.5 text-xs font-bold text-amber-400 disabled:opacity-40"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span>{searching ? '...' : 'Buscar'}</span>
            </button>
            <button
              type="button"
              disabled={locatingGps}
              onClick={handleUseGps}
              title="Usar mi ubicación GPS actual"
              className="flex min-h-[44px] w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 active:text-amber-400 disabled:opacity-40"
            >
              <LocateFixed className="h-4 w-4" />
            </button>
          </div>

          {results.length > 0 && (
            <ul className="max-h-44 divide-y divide-zinc-800 overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950">
              {results.map((opt, idx) => (
                <li key={`${opt.lat}-${opt.lng}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(opt);
                      setResults([]);
                      setQuery('');
                    }}
                    className="w-full px-3 py-2.5 text-left active:bg-zinc-900"
                  >
                    <p className="text-xs font-bold text-zinc-100">{opt.shortName}</p>
                    <p className="truncate text-[10px] text-zinc-400">
                      {opt.displayName}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
