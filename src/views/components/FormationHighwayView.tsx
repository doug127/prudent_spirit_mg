import { Navigation, Shield, Bike } from 'lucide-react';
import type { EditableFormationSlot } from '../../controllers/useFormationController';
import type { FormationType, LaneSide, TacticalRole } from '../../models/types';
import { RankBadge } from './RankBadge';

export const TACTICAL_ROLE_META: Record<
  TacticalRole,
  { label: string; badgeClass: string }
> = {
  leader: {
    label: 'Líder / Punta',
    badgeClass: 'border-amber-500/50 bg-amber-500 text-zinc-950 font-black',
  },
  road_captain: {
    label: 'Capitán de Ruta',
    badgeClass: 'border-blue-500/40 bg-blue-500/20 text-blue-300 font-bold',
  },
  blocker: {
    label: 'Cortador / Cruces',
    badgeClass: 'border-purple-500/40 bg-purple-500/20 text-purple-300 font-bold',
  },
  rider: {
    label: 'Rodador',
    badgeClass: 'border-zinc-700 bg-zinc-800/90 text-zinc-300 font-semibold',
  },
  support: {
    label: 'Sargento / Apoyo',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300 font-bold',
  },
  sweeper: {
    label: 'Escoba / Cierre',
    badgeClass: 'border-rose-500/50 bg-rose-500/20 text-rose-300 font-extrabold',
  },
};

export const LANE_LABELS: Record<LaneSide, string> = {
  left: 'Huella Izquierda',
  right: 'Huella Derecha',
  center: 'Fila Central',
};

function formatRiderShort(slot: EditableFormationSlot | null): string {
  if (!slot) return '';
  const name = slot.user?.biker_nickname
    ? `"${slot.user.biker_nickname}"`
    : slot.user?.full_name || 'Motociclista';
  const bike = slot.motorcycle
    ? `${slot.motorcycle.brand} ${slot.motorcycle.model}`
    : '';
  return bike ? `#${slot.position_number} ${name} (${bike})` : `#${slot.position_number} ${name}`;
}

interface FormationHighwayViewProps {
  slots: EditableFormationSlot[];
  formationType: FormationType;
  currentUserId: string | null;
  myPositionSummary: {
    mySlot: EditableFormationSlot;
    aheadSlot: EditableFormationSlot | null;
    behindSlot: EditableFormationSlot | null;
  } | null;
}

export function FormationHighwayView({
  slots,
  formationType,
  currentUserId,
  myPositionSummary,
}: FormationHighwayViewProps) {
  if (slots.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
        <Bike className="mx-auto h-9 w-9 text-zinc-600" />
        <p className="mt-2 text-sm font-bold text-zinc-300">
          Aún no hay motocicletas asignadas en la formación
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Cuando el encargado ordene las motos confirmadas verás aquí el esquema de carretera.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Tarjeta destacada: Mi posición exacta en la rodada (HU-12) */}
      {myPositionSummary && (
        <section className="space-y-3 rounded-2xl border border-amber-500/50 bg-gradient-to-br from-amber-500/15 via-zinc-900 to-zinc-950 p-4 shadow-lg shadow-amber-500/5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold tracking-wider text-amber-400 uppercase">
                Tu Posición Asignada
              </p>
              <h3 className="text-lg font-black text-white">
                Posición #{myPositionSummary.mySlot.position_number} •{' '}
                {LANE_LABELS[myPositionSummary.mySlot.lane_side]}
              </h3>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] ${
                TACTICAL_ROLE_META[myPositionSummary.mySlot.tactical_role].badgeClass
              }`}
            >
              {TACTICAL_ROLE_META[myPositionSummary.mySlot.tactical_role].label}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-2.5">
              <p className="text-[10px] font-bold text-zinc-500 uppercase">
                Rueda delante de ti
              </p>
              <p className="mt-0.5 truncate font-bold text-emerald-300">
                {myPositionSummary.aheadSlot
                  ? formatRiderShort(myPositionSummary.aheadSlot)
                  : 'Nadie — Vas en Punta (#1)'}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-2.5">
              <p className="text-[10px] font-bold text-zinc-500 uppercase">
                Rueda detrás de ti
              </p>
              <p className="mt-0.5 truncate font-bold text-sky-300">
                {myPositionSummary.behindSlot
                  ? formatRiderShort(myPositionSummary.behindSlot)
                  : 'Nadie — Cierras el grupo'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Esquema visual vertical de carretera */}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 px-3 py-4">
        <div className="mb-3 flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 py-1.5 text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
          <Navigation className="h-3.5 w-3.5" />
          Dirección de Marcha •{' '}
          {formationType === 'staggered_zigzag'
            ? 'Formación Zigzag (2 Huellas)'
            : 'Fila India (1 Columna)'}
        </div>

        <div className="relative space-y-2.5 py-1">
          {/* Línea central divisoria de huellas en modo Zigzag */}
          {formationType === 'staggered_zigzag' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 border-l-2 border-dashed border-amber-500/20"
            />
          )}

          {slots.map((slot) => {
            const isMe = Boolean(currentUserId && slot.user_id === currentUserId);
            const roleMeta = TACTICAL_ROLE_META[slot.tactical_role];
            const alignClass =
              formationType === 'single_file'
                ? 'mx-auto w-[94%]'
                : slot.lane_side === 'left'
                  ? 'mr-auto w-[84%]'
                  : 'ml-auto w-[84%]';

            return (
              <div
                key={slot.user_id}
                className={`relative z-10 rounded-2xl border p-3 transition ${alignClass} ${
                  isMe
                    ? 'border-amber-400 bg-gradient-to-r from-amber-500/20 via-zinc-900 to-zinc-900 shadow-lg shadow-amber-500/10'
                    : 'border-zinc-800 bg-zinc-900/95'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                        isMe
                          ? 'bg-amber-400 text-zinc-950'
                          : 'bg-zinc-950 text-amber-400 border border-zinc-800'
                      }`}
                    >
                      #{slot.position_number}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-extrabold text-zinc-100">
                          {slot.user?.biker_nickname
                            ? `"${slot.user.biker_nickname}"`
                            : slot.user?.full_name || 'Motociclista'}
                        </p>
                        {isMe && (
                          <span className="shrink-0 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-zinc-950">
                            TÚ
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-zinc-400">
                        {slot.user?.full_name}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${roleMeta.badgeClass}`}
                  >
                    {roleMeta.label}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-zinc-800/80 pt-2 text-[11px]">
                  <span className="truncate font-semibold text-zinc-300">
                    {slot.motorcycle
                      ? `${slot.motorcycle.brand} ${slot.motorcycle.model}${
                          slot.motorcycle.displacement_cc
                            ? ` (${slot.motorcycle.displacement_cc} cc)`
                            : ''
                        }`
                      : 'Moto sin especificar'}
                  </span>
                  <span className="shrink-0 font-bold text-amber-400/90">
                    {LANE_LABELS[slot.lane_side]}
                  </span>
                </div>

                {slot.user?.rank && (
                  <div className="mt-1.5">
                    <RankBadge
                      rank={slot.user.rank}
                      systemRole={slot.user.system_role}
                    />
                  </div>
                )}

                {slot.notes && (
                  <p className="mt-1.5 rounded-lg bg-zinc-950/90 px-2.5 py-1 text-[11px] text-zinc-300">
                    Nota: {slot.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 py-1.5 text-[11px] font-extrabold tracking-wider text-rose-300 uppercase">
          <Shield className="h-3.5 w-3.5" />
          Cierre de Formación • Escoba
        </div>
      </section>
    </div>
  );
}
