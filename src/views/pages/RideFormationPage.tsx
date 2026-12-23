import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Trash2,
  Users,
  Sparkles,
  CheckCircle2,
  Save,
  Eye,
  SlidersHorizontal,
  UserPlus,
  Clock,
} from 'lucide-react';
import {
  useFormationController,
  type EditableFormationSlot,
} from '../../controllers/useFormationController';
import type { TacticalRole } from '../../models/types';
import {
  FormationHighwayView,
  LANE_LABELS,
  TACTICAL_ROLE_META,
} from '../components/FormationHighwayView';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';

type ViewMode = 'highway' | 'editor';

export function RideFormationPage() {
  const { rideId } = useParams<{ rideId: string }>();
  const {
    currentUserId,
    ride,
    formationType,
    setFormationType,
    isPublished,
    slots,
    availableMembersToAdd,
    myPositionSummary,
    loading,
    saving,
    error,
    feedback,
    canManageFormation,
    syncConfirmedAttendees,
    addMemberLastMinute,
    moveSlot,
    updateSlotRole,
    updateSlotNotes,
    sortMiddleByDisplacement,
    removeSlot,
    saveDraft,
    publishFormation,
  } = useFormationController(rideId);

  const [viewMode, setViewMode] = useState<ViewMode>('highway');
  const [memberToAddId, setMemberToAddId] = useState<string>('');
  const [slotToRemove, setSlotToRemove] = useState<EditableFormationSlot | null>(null);

  if (loading) {
    return (
      <div className="py-14 text-center text-xs text-zinc-400">
        Cargando orden de rodada...
      </div>
    );
  }

  if (!ride) {
    return (
      <div className="space-y-4">
        <Link
          to="/rides"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-bold text-zinc-300"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a Rodadas
        </Link>
        <ErrorBanner error={error} />
        <p className="text-center text-xs text-zinc-400">
          No se encontró la rodada solicitada.
        </p>
      </div>
    );
  }

  const confirmedCount = ride.attendees.filter((a) => a.rsvp_status === 'going').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/rides"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-bold text-zinc-300"
        >
          <ArrowLeft className="h-4 w-4" /> Rodadas
        </Link>

        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${
            isPublished
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
          }`}
        >
          {isPublished ? 'Orden Publicado' : 'En Borrador'}
        </span>
      </div>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4">
        <p className="text-[11px] font-bold tracking-wider text-amber-400 uppercase">
          Orden de Salida y Formación
        </p>
        <h2 className="mt-0.5 text-base font-extrabold text-zinc-100">{ride.title}</h2>
        <p className="mt-1 text-xs text-zinc-400">
          {ride.origin_name} → {ride.destination_name} • {slots.length} motos en formación
          ({confirmedCount} confirmados RSVP)
        </p>
      </section>

      <ErrorBanner error={error} />

      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-300">
          {feedback}
        </div>
      )}

      {canManageFormation && (
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-1">
          <button
            type="button"
            onClick={() => setViewMode('highway')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
              viewMode === 'highway'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 active:text-zinc-100'
            }`}
          >
            <Eye className="h-3.5 w-3.5" /> Vista Carretera
          </button>
          <button
            type="button"
            onClick={() => setViewMode('editor')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
              viewMode === 'editor'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 active:text-zinc-100'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Organizar ({slots.length})
          </button>
        </div>
      )}

      {/* Si es miembro sin permisos y aún no está publicado */}
      {!canManageFormation && !isPublished ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-center">
          <Clock className="mx-auto h-9 w-9 text-amber-400" />
          <h3 className="mt-2 text-sm font-extrabold text-zinc-100">
            Formación en preparación
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-300">
            El Presidente o Capitán de Ruta aún no ha publicado el orden oficial de salida
            para esta rodada. Asegúrate de confirmar tu asistencia (RSVP) con tu moto.
          </p>
        </div>
      ) : viewMode === 'highway' || !canManageFormation ? (
        <FormationHighwayView
          slots={slots}
          formationType={formationType}
          currentUserId={currentUserId}
          myPositionSummary={myPositionSummary}
        />
      ) : (
        /* Panel Organizador Táctil (HU-11) */
        <div className="space-y-3.5">
          <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/75 p-4">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-zinc-300">
                Tipo de Formación en Carretera
              </span>
              <select
                value={formationType}
                onChange={(e) =>
                  setFormationType(
                    e.target.value as 'staggered_zigzag' | 'single_file'
                  )
                }
                className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-100"
              >
                <option value="staggered_zigzag">
                  Escalonada / Zigzag (2 Huellas Izq-Der)
                </option>
                <option value="single_file">Fila India (1 Sola Columna)</option>
              </select>
            </label>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={syncConfirmedAttendees}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-extrabold text-amber-300"
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>Cargar Confirmados RSVP ({confirmedCount})</span>
              </button>

              <button
                type="button"
                disabled={slots.length < 3}
                onClick={sortMiddleByDisplacement}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-300 disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
                <span>Menor cc adelante</span>
              </button>
            </div>

            {availableMembersToAdd.length > 0 && (
              <div className="flex w-full items-center gap-1.5 border-t border-zinc-800 pt-3">
                <select
                  value={memberToAddId}
                  onChange={(e) => setMemberToAddId(e.target.value)}
                  className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-100"
                >
                  <option value="">+ Agregar motero de último minuto...</option>
                  {availableMembersToAdd.map((m) => (
                    <option key={m.profile.id} value={m.profile.id}>
                      {m.profile.biker_nickname
                        ? `"${m.profile.biker_nickname}" — ${m.profile.full_name}`
                        : m.profile.full_name}
                      {m.primaryBike?.displacement_cc
                        ? ` (${m.primaryBike.displacement_cc} cc)`
                        : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!memberToAddId}
                  onClick={() => {
                    addMemberLastMinute(memberToAddId);
                    setMemberToAddId('');
                  }}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl bg-zinc-800 px-3 text-xs font-bold text-amber-300 disabled:opacity-40"
                >
                  <UserPlus className="h-4 w-4" /> Añadir
                </button>
              </div>
            )}
          </section>

          {slots.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-400">
              Pulsa <strong>"Cargar Confirmados RSVP"</strong> arriba o añade integrantes
              manualmente para armar las posiciones.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {slots.map((slot, index) => (
                <li
                  key={slot.user_id}
                  className="space-y-2.5 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-xs font-black text-zinc-950">
                        #{slot.position_number}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-zinc-100">
                          {slot.user?.biker_nickname
                            ? `"${slot.user.biker_nickname}" — ${slot.user.full_name}`
                            : slot.user?.full_name || 'Motociclista'}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">
                          {LANE_LABELS[slot.lane_side]} •{' '}
                          {slot.motorcycle
                            ? `${slot.motorcycle.brand} ${slot.motorcycle.model}${
                                slot.motorcycle.displacement_cc
                                  ? ` (${slot.motorcycle.displacement_cc} cc)`
                                  : ''
                              }`
                            : 'Sin moto'}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveSlot(index, -1)}
                        title="Subir posición"
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-950 text-zinc-300 disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === slots.length - 1}
                        onClick={() => moveSlot(index, 1)}
                        title="Bajar posición"
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-950 text-zinc-300 disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlotToRemove(slot)}
                        title="Quitar de la formación"
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-950 text-zinc-400 active:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={slot.tactical_role}
                      onChange={(e) =>
                        updateSlotRole(slot.user_id, e.target.value as TacticalRole)
                      }
                      className="min-h-[40px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-xs font-bold text-zinc-200"
                    >
                      {(Object.keys(TACTICAL_ROLE_META) as TacticalRole[]).map((role) => (
                        <option key={role} value={role}>
                          Rol: {TACTICAL_ROLE_META[role].label}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      maxLength={80}
                      value={slot.notes}
                      onChange={(e) => updateSlotNotes(slot.user_id, e.target.value)}
                      placeholder="Nota táctica (opcional)"
                      className="min-h-[40px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 placeholder:text-zinc-500"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveDraft()}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold text-zinc-200 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              Guardar Borrador
            </button>
            <button
              type="button"
              disabled={saving || slots.length === 0}
              onClick={() => void publishFormation()}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-xs font-extrabold text-zinc-950 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'Guardando...' : 'Publicar Orden'}
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(slotToRemove)}
        title="¿Quitar de la formación?"
        description={
          slotToRemove
            ? `¿Deseas retirar a ${
                slotToRemove.user?.biker_nickname
                  ? `"${slotToRemove.user.biker_nickname}"`
                  : slotToRemove.user?.full_name || 'este motociclista'
              } de la posición #${slotToRemove.position_number}? Las posiciones restantes se renumerarán automáticamente.`
            : ''
        }
        confirmLabel="Sí, quitar"
        onCancel={() => setSlotToRemove(null)}
        onConfirm={() => {
          if (!slotToRemove) return;
          removeSlot(slotToRemove.user_id);
          setSlotToRemove(null);
        }}
      />
    </div>
  );
}
