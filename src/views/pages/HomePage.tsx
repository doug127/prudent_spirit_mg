import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Plus, X, ImagePlus, Pin, Megaphone } from 'lucide-react';
import {
  useAnnouncementController,
  type CategoryFilter,
} from '../../controllers/useAnnouncementController';
import type { AnnouncementCategory, AnnouncementItem } from '../../models/types';
import { INPUT_LIMITS } from '../../services/validationService';
import { AnnouncementCard } from '../components/AnnouncementCard';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';

const FILTERS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'urgent', label: 'Urgentes' },
  { value: 'meeting', label: 'Reuniones' },
  { value: 'trip', label: 'Viajes' },
  { value: 'official', label: 'Oficiales' },
];

export function HomePage() {
  const {
    currentUserId,
    announcements,
    filter,
    setFilter,
    loading,
    saving,
    ackBusyId,
    error,
    canManage,
    createAnnouncement,
    togglePin,
    deleteAnnouncement,
    toggleAcknowledge,
  } = useAnnouncementController();

  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<AnnouncementCategory>('official');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [locationName, setLocationName] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [flyerFile, setFlyerFile] = useState<File | null>(null);

  // Control del acordeón: por defecto solo el anuncio principal (primero fijado o último creado) inicia abierto
  const featuredId = announcements[0]?.id ?? null;
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [pendingDelete, setPendingDelete] = useState<AnnouncementItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!featuredId) return;
    setExpandedMap((prev) => {
      if (featuredId in prev) return prev;
      return { [featuredId]: true };
    });
  }, [featuredId]);

  function isCardExpanded(id: string, index: number): boolean {
    if (id in expandedMap) return expandedMap[id];
    return index === 0;
  }

  function handleToggleExpand(id: string, index: number) {
    const current = isCardExpanded(id, index);
    setExpandedMap((prev) => ({
      ...prev,
      [id]: !current,
    }));
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setFlyerFile(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const ok = await createAnnouncement({
      title,
      body,
      category,
      eventDate,
      locationName,
      isPinned,
      flyerFile,
    });

    if (ok) {
      setTitle('');
      setBody('');
      setCategory('official');
      setEventDate('');
      setLocationName('');
      setIsPinned(false);
      setFlyerFile(null);
      setShowForm(false);
      setExpandedMap({});
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || !canManage) return;
    setDeleting(true);
    try {
      await deleteAnnouncement(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-100">Cartelera Oficial</h2>
          <p className="text-xs text-zinc-400">
            Reuniones, viajes próximos y comunicados del club
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 text-xs font-extrabold text-zinc-950 active:scale-[0.99]"
          >
            {showForm ? (
              <>
                <X className="h-4 w-4" /> Cerrar
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" /> Publicar
              </>
            )}
          </button>
        )}
      </div>

      <ErrorBanner error={error} />

      {canManage && showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-2xl border border-amber-500/35 bg-zinc-900/90 p-4"
        >
          <h3 className="text-sm font-extrabold text-amber-400">
            Nuevo Anuncio Oficial
          </h3>

          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Categoría</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
              className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-100 focus:border-amber-500 focus:outline-none"
            >
              <option value="official">Comunicado Oficial</option>
              <option value="meeting">Reunión</option>
              <option value="trip">Viaje Próximo</option>
              <option value="urgent">Urgente</option>
            </select>
          </label>

          <label className="block">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Título</span>
              <span className="text-[11px] text-zinc-500">
                {title.length}/{INPUT_LIMITS.ANNOUNCEMENT_TITLE_MAX}
              </span>
            </div>
            <input
              type="text"
              required
              maxLength={INPUT_LIMITS.ANNOUNCEMENT_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Reunión general este jueves"
              className="min-h-[46px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Mensaje / Detalles</span>
              <span className="text-[11px] text-zinc-500">
                {body.length}/{INPUT_LIMITS.ANNOUNCEMENT_BODY_MAX}
              </span>
            </div>
            <textarea
              required
              rows={4}
              maxLength={INPUT_LIMITS.ANNOUNCEMENT_BODY_MAX}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Escribe toda la información importante para el grupo..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-2.5">
            <label className="block">
              <span className="mb-1 block text-xs text-zinc-400">
                Fecha y hora del evento (opcional)
              </span>
              <input
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs text-zinc-400">
                Punto / Ubicación (opcional)
              </span>
              <input
                type="text"
                maxLength={INPUT_LIMITS.ANNOUNCEMENT_LOCATION_MAX}
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="Ej. Sede Prudent Spirit MG / E/S Altamira"
                className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="inline-flex min-h-[42px] min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-300">
              <ImagePlus className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="truncate">
                {flyerFile ? flyerFile.name : 'Adjuntar Flyer'}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setIsPinned((v) => !v)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
                isPinned
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              Fijar arriba
            </button>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-amber-500 text-sm font-extrabold text-zinc-950 disabled:opacity-60"
          >
            {saving ? 'Publicando...' : 'Publicar en la Cartelera'}
          </button>
        </form>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
              filter === f.value
                ? 'bg-amber-500 text-zinc-950'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-400'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="py-10 text-center text-xs text-zinc-400">
          Cargando cartelera oficial...
        </p>
      ) : announcements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Megaphone className="mx-auto h-9 w-9 text-zinc-600" />
          <p className="mt-2 text-sm font-bold text-zinc-300">
            No hay anuncios publicados todavía
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {canManage
              ? 'Toca "Publicar" arriba para crear el primer comunicado o reunión.'
              : 'Cuando la directiva publique reuniones o viajes aparecerán aquí.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {announcements.map((item, index) => (
            <AnnouncementCard
              key={item.id}
              item={item}
              isFeatured={index === 0}
              isExpanded={isCardExpanded(item.id, index)}
              onToggleExpand={() => handleToggleExpand(item.id, index)}
              currentUserId={currentUserId}
              canManage={canManage}
              ackBusy={ackBusyId === item.id}
              onToggleAck={(ann) => void toggleAcknowledge(ann)}
              onTogglePin={(id, next) => {
                setExpandedMap({});
                void togglePin(id, next);
              }}
              onRequestDelete={(ann) => setPendingDelete(ann)}
            />
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="¿Eliminar anuncio?"
        description={
          pendingDelete
            ? `Vas a eliminar "${pendingDelete.title}" de la cartelera oficial. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Sí, eliminar"
        loading={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
