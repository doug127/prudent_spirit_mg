import { useState } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  Copy,
  Check,
  ShieldAlert,
  Bike,
  Gauge,
  Calendar,
} from 'lucide-react';
import { useMemberSummaryController } from '../../controllers/useMemberSummaryController';
import type { ProfileWithRank } from '../../models/types';
import { RankBadge } from './RankBadge';
import { ErrorBanner } from './ErrorBanner';

interface MemberProfileSummaryModalProps {
  member: ProfileWithRank | null;
  onClose: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatJoinedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('es-VE', {
    month: 'short',
    year: 'numeric',
  });
}

export function MemberProfileSummaryModal({
  member,
  onClose,
}: MemberProfileSummaryModalProps) {
  const { motorcycles, loadingBikes, error, phoneLinks } =
    useMemberSummaryController(member);
  const [copied, setCopied] = useState(false);

  if (!member) return null;

  async function handleCopyPhone() {
    if (!phoneLinks) return;
    try {
      await navigator.clipboard.writeText(phoneLinks.display);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso si el navegador móvil bloquea clipboard
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-summary-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-xs sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-[400px] space-y-4 overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4 shadow-2xl"
      >
        {/* Cabecera del Perfil */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {member.avatar_url ? (
              <img
                src={member.avatar_url}
                alt={member.full_name}
                className="h-14 w-14 shrink-0 rounded-2xl border border-amber-500/40 object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15 text-base font-black text-amber-400">
                {getInitials(member.biker_nickname || member.full_name)}
              </div>
            )}

            <div className="min-w-0">
              <h3
                id="member-summary-title"
                className="truncate text-base font-extrabold text-zinc-100"
              >
                {member.biker_nickname
                  ? `"${member.biker_nickname}"`
                  : member.full_name}
              </h3>
              {member.biker_nickname && (
                <p className="truncate text-xs text-zinc-400">{member.full_name}</p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <RankBadge rank={member.rank} systemRole={member.system_role} />
                {!member.is_active && (
                  <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                    Inactivo
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar resumen de perfil"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 active:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contacto de Emergencia */}
        <section className="space-y-3 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3.5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span className="text-[11px] font-extrabold tracking-wider text-rose-300 uppercase">
              Teléfono de Emergencia
            </span>
          </div>

          {phoneLinks ? (
            <>
              <p className="text-lg font-black tracking-wide text-zinc-100">
                {phoneLinks.display}
              </p>

              <div className="grid grid-cols-3 gap-2">
                <a
                  href={phoneLinks.telHref}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-2 text-xs font-extrabold text-white active:bg-rose-600"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>Llamar</span>
                </a>

                <a
                  href={phoneLinks.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-2 text-xs font-extrabold text-zinc-950 active:bg-emerald-600"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>WhatsApp</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopyPhone()}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-2 text-xs font-bold text-zinc-200 active:bg-zinc-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span className="text-emerald-300">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-zinc-400">
              Este integrante aún no ha registrado un número telefónico de emergencia en su perfil.
            </p>
          )}
        </section>

        {/* Estadísticas Rápidas */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500 uppercase">
              <Gauge className="h-3.5 w-3.5 text-amber-400" />
              <span>Km Oficiales</span>
            </div>
            <p className="mt-1 text-base font-black text-amber-400">
              {Number(member.total_approved_km).toLocaleString('es-VE')} km
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-zinc-500 uppercase">
              <Calendar className="h-3.5 w-3.5 text-zinc-400" />
              <span>En el club</span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-zinc-200 capitalize">
              {formatJoinedDate(member.joined_at)}
            </p>
          </div>
        </div>

        {/* Motocicletas Registradas */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-zinc-300">
            <Bike className="h-4 w-4 text-amber-400" />
            <span>Motocicletas Registradas</span>
          </div>

          <ErrorBanner error={error} />

          {loadingBikes ? (
            <p className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3 text-center text-xs text-zinc-400">
              Cargando motocicletas...
            </p>
          ) : motorcycles.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/30 p-3 text-center text-xs text-zinc-500">
              Sin motocicleta registrada.
            </p>
          ) : (
            <ul className="space-y-2">
              {motorcycles.map((bike) => (
                <li
                  key={bike.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-extrabold text-zinc-100">
                        {bike.brand} {bike.model}
                      </p>
                      {bike.is_primary && (
                        <span className="shrink-0 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          Principal
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      {bike.displacement_cc ? `${bike.displacement_cc} cc` : 'Cilindraje N/D'}
                      {bike.plate_number ? ` • Placa: ${bike.plate_number}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-900 text-xs font-bold text-zinc-200 active:bg-zinc-800"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
}
