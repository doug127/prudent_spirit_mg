import { useState } from 'react';
import {
  Pin,
  Trash2,
  Calendar,
  MapPin,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertOctagon,
  Compass,
  Megaphone,
  Users,
} from 'lucide-react';
import type { AnnouncementCategory, AnnouncementItem } from '../../models/types';
import { RankBadge } from './RankBadge';

interface AnnouncementCardProps {
  item: AnnouncementItem;
  isFeatured: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  currentUserId: string | null;
  canManage: boolean;
  ackBusy: boolean;
  onToggleAck: (item: AnnouncementItem) => void;
  onTogglePin: (id: string, nextPinned: boolean) => void;
  onRequestDelete: (item: AnnouncementItem) => void;
}

const CATEGORY_META: Record<
  AnnouncementCategory,
  { label: string; style: string; icon: typeof Megaphone }
> = {
  urgent: {
    label: 'Urgente',
    style: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    icon: AlertOctagon,
  },
  meeting: {
    label: 'Reunión',
    style: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
    icon: Users,
  },
  trip: {
    label: 'Viaje Próximo',
    style: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    icon: Compass,
  },
  official: {
    label: 'Comunicado Oficial',
    style: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    icon: Megaphone,
  },
};

export function AnnouncementCard({
  item,
  isFeatured,
  isExpanded,
  onToggleExpand,
  currentUserId,
  canManage,
  ackBusy,
  onToggleAck,
  onTogglePin,
  onRequestDelete,
}: AnnouncementCardProps) {
  const [showReaders, setShowReaders] = useState(false);
  const meta = CATEGORY_META[item.category] ?? CATEGORY_META.official;
  const CategoryIcon = meta.icon;

  const isAcked = Boolean(
    currentUserId && item.acks.some((a) => a.user_id === currentUserId)
  );

  const authorName = item.author?.biker_nickname
    ? `"${item.author.biker_nickname}"`
    : item.author?.full_name || 'Directiva';

  return (
    <article
      className={`overflow-hidden rounded-2xl border transition ${
        isFeatured
          ? 'border-amber-500/50 bg-gradient-to-b from-amber-500/12 via-zinc-900/95 to-zinc-900/85 shadow-lg shadow-amber-500/5'
          : 'border-zinc-800/90 bg-zinc-900/70'
      }`}
    >
      {/* Cabecera de acordeón (siempre visible, permite abrir y colapsar incluso el principal) */}
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={isExpanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-zinc-800/40"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {item.is_pinned && (
              <Pin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            )}
            <h3
              className={`truncate font-extrabold ${
                isFeatured ? 'text-base text-white' : 'text-sm text-zinc-100'
              }`}
            >
              {item.title}
            </h3>
          </div>
          <p className="mt-0.5 truncate text-xs text-zinc-400">
            Publicado por <span className="font-semibold text-zinc-300">{authorName}</span>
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
        <div className="border-t border-zinc-800/80">
          {item.image_url && (
            <img
              src={item.image_url}
              alt={item.title}
              loading="lazy"
              className="max-h-60 w-full border-b border-zinc-800 object-cover"
            />
          )}

          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.style}`}
                >
                  <CategoryIcon className="h-3 w-3" />
                  {meta.label}
                </span>

                {item.is_pinned && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-zinc-950 uppercase">
                    <Pin className="h-2.5 w-2.5" /> Fijado
                  </span>
                )}
              </div>

              {canManage && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onTogglePin(item.id, !item.is_pinned)}
                    title={item.is_pinned ? 'Desfijar anuncio' : 'Fijar arriba'}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                      item.is_pinned
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 active:text-amber-300'
                    }`}
                  >
                    <Pin className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(item)}
                    title="Eliminar anuncio"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 active:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-300">
              {item.body}
            </p>

            {(item.event_date || item.location_name) && (
              <div className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5 text-xs">
                {item.event_date && (
                  <div className="flex items-center gap-2 text-amber-300">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-semibold">
                      {new Date(item.event_date).toLocaleString('es-VE', {
                        weekday: 'short',
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
                {item.location_name && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      item.location_name
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-zinc-300 underline decoration-zinc-600 underline-offset-2 active:text-amber-300"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span className="truncate">{item.location_name}</span>
                  </a>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-2.5 text-[11px] text-zinc-400">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-semibold text-zinc-300">
                  {authorName}
                </span>
                {item.author && (
                  <RankBadge
                    rank={item.author.rank}
                    systemRole={item.author.system_role}
                  />
                )}
              </div>
              <span className="shrink-0 text-[10px] text-zinc-500">
                {new Date(item.created_at).toLocaleDateString('es-VE', {
                  day: '2-digit',
                  month: 'short',
                })}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={ackBusy}
                onClick={() => onToggleAck(item)}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition disabled:opacity-60 ${
                  isAcked
                    ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-200 active:bg-zinc-700'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isAcked ? 'Enterado ✓' : 'Marcar Enterado'}
              </button>

              {canManage ? (
                <button
                  type="button"
                  onClick={() => setShowReaders((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-300"
                >
                  <span>{item.acks.length} enterados</span>
                  {showReaders ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <span className="px-2 text-xs font-semibold text-zinc-400">
                  {item.acks.length} enterados
                </span>
              )}
            </div>

            {canManage && showReaders && (
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
                <p className="mb-1.5 font-bold text-zinc-300">
                  Confirmaron lectura ({item.acks.length}):
                </p>
                {item.acks.length === 0 ? (
                  <p className="text-zinc-500">Nadie ha marcado enterado aún.</p>
                ) : (
                  <ul className="flex flex-wrap gap-1.5">
                    {item.acks.map((ack) => (
                      <li
                        key={ack.user_id}
                        className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-200"
                      >
                        {ack.user?.biker_nickname
                          ? `"${ack.user.biker_nickname}"`
                          : ack.user?.full_name || 'Miembro'}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
