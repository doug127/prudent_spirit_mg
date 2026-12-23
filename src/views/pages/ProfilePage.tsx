import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  LogOut,
  Plus,
  Star,
  Trash2,
  Wrench,
  Gauge,
  Bike,
  Save,
  Fingerprint,
  Bell,
  BellOff,
  BellRing,
  Smartphone,
} from 'lucide-react';
import { useAuthController } from '../../controllers/AuthContext';
import { useProfileController } from '../../controllers/useProfileController';
import { usePushController } from '../../controllers/usePushController';
import { normalizeError, type AppError } from '../../services/errorService';
import { RankBadge } from '../components/RankBadge';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';
import { INPUT_LIMITS } from '../../services/validationService';
import type { Motorcycle } from '../../models/types';

export function ProfilePage() {
  const {
    isSuperAdmin,
    biometricAvailable,
    biometricMeta,
    enableBiometric,
    disableBiometric,
    signOut,
  } = useAuthController();
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricError, setBiometricError] = useState<AppError | null>(null);
  const [biometricInfo, setBiometricInfo] = useState<string | null>(null);
  const push = usePushController();
  const {
    profile,
    motorcycles,
    loadingBikes,
    saving,
    error,
    feedback,
    updateProfile,
    uploadAvatar,
    addMotorcycle,
    setPrimaryBike,
    deleteBike,
  } = useProfileController();

  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [phone, setPhone] = useState('');

  const [showBikeForm, setShowBikeForm] = useState(false);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [displacementCc, setDisplacementCc] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [bikeToDelete, setBikeToDelete] = useState<Motorcycle | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name);
      setNickname(profile.biker_nickname ?? '');
      setPhone(profile.phone ?? '');
    }
  }, [profile]);

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    await updateProfile({
      full_name: fullName,
      biker_nickname: nickname,
      phone,
    });
  }

  async function handleAvatarChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadAvatar(file);
    e.target.value = '';
  }

  async function handleAddBike(e: FormEvent) {
    e.preventDefault();
    const ok = await addMotorcycle({
      brand,
      model,
      displacement_cc: displacementCc ? Number(displacementCc) : null,
      plate_number: plateNumber,
      is_primary: motorcycles.length === 0,
    });
    if (ok) {
      setBrand('');
      setModel('');
      setDisplacementCc('');
      setPlateNumber('');
      setShowBikeForm(false);
    }
  }

  const initials = (profile?.biker_nickname || profile?.full_name || 'MG')
    .slice(0, 2)
    .toUpperCase();

  const isBiometricActiveForMe =
    Boolean(biometricMeta) && biometricMeta?.userId === profile?.id;

  async function handleToggleBiometric() {
    setBiometricError(null);
    setBiometricInfo(null);
    setBiometricBusy(true);
    try {
      if (isBiometricActiveForMe) {
        await disableBiometric();
        setBiometricInfo('Acceso biométrico desactivado en este dispositivo.');
      } else {
        await enableBiometric();
        setBiometricInfo(
          '¡Biometría activada! La próxima vez podrás entrar con tu huella o Face ID.'
        );
      }
    } catch (err) {
      setBiometricError(normalizeError(err, 'Profile.biometric'));
    } finally {
      setBiometricBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="flex items-center gap-3.5">
          <label className="relative shrink-0 cursor-pointer">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="h-16 w-16 rounded-2xl border border-amber-500/40 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/15 text-lg font-black text-amber-400">
                {initials}
              </div>
            )}
            <span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border border-zinc-900 bg-amber-500 text-zinc-950">
              <Camera className="h-3.5 w-3.5" />
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
              disabled={saving}
            />
          </label>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-extrabold text-zinc-100">
              {profile?.biker_nickname
                ? `"${profile.biker_nickname}"`
                : profile?.full_name || 'Motociclista'}
            </h2>
            <p className="truncate text-xs text-zinc-400">{profile?.full_name}</p>
            <div className="mt-1.5">
              <RankBadge rank={profile?.rank} systemRole={profile?.system_role} />
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Gauge className="h-4 w-4 text-amber-400" />
            <span>Kilometraje Oficial Aprobado</span>
          </div>
          <span className="text-base font-black text-amber-400">
            {Number(profile?.total_approved_km ?? 0).toLocaleString('es-ES')} km
          </span>
        </div>
      </section>

      {isSuperAdmin && (
        <Link
          to="/superadmin"
          className="flex min-h-[54px] items-center justify-between rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-rose-200 active:bg-rose-500/20"
        >
          <div className="flex items-center gap-3">
            <Wrench className="h-5 w-5 text-rose-400" />
            <div>
              <p className="text-sm font-extrabold">Panel de Superadmin</p>
              <p className="text-[11px] text-rose-300/80">
                Soporte técnico, Presidencia y auditoría
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-rose-300">Abrir →</span>
        </Link>
      )}

      <ErrorBanner error={error} />
      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {feedback}
        </div>
      )}

      <form
        onSubmit={handleProfileSave}
        className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
      >
        <h3 className="text-sm font-bold text-zinc-100">Datos del Motociclista</h3>

        <label className="block">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-zinc-400">Nombre completo</span>
            <span className="text-[11px] text-zinc-500">
              {fullName.length}/{INPUT_LIMITS.FULL_NAME_MAX}
            </span>
          </div>
          <input
            type="text"
            required
            maxLength={INPUT_LIMITS.FULL_NAME_MAX}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-zinc-400">Apodo de carretera</span>
            <span className="text-[11px] text-zinc-500">
              {nickname.length}/{INPUT_LIMITS.NICKNAME_MAX}
            </span>
          </div>
          <input
            type="text"
            maxLength={INPUT_LIMITS.NICKNAME_MAX}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Ej. Lobo"
            className="min-h-[46px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </label>

        <label className="block">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-zinc-400">Teléfono Venezuela (Emergencia)</span>
            <span className="text-[11px] text-zinc-500">VE (+58)</span>
          </div>
          <input
            type="tel"
            maxLength={INPUT_LIMITS.PHONE_VE_MAX}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0412-1234567 o +58 412-1234567"
            className="min-h-[46px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-sm font-bold text-zinc-950 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Guardando...' : 'Guardar Perfil'}
        </button>
      </form>

      <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bike className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-zinc-100">Mis Motocicletas</h3>
          </div>
          <button
            type="button"
            onClick={() => setShowBikeForm((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-zinc-800 px-3 text-xs font-bold text-amber-400 active:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar
          </button>
        </div>

        {showBikeForm && (
          <form
            onSubmit={handleAddBike}
            className="space-y-2.5 rounded-xl border border-amber-500/30 bg-zinc-950 p-3"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                maxLength={INPUT_LIMITS.BIKE_TEXT_MAX}
                placeholder="Marca (ej. Yamaha)"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="min-h-[44px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
              <input
                type="text"
                required
                maxLength={INPUT_LIMITS.BIKE_TEXT_MAX}
                placeholder="Modelo (ej. MT-07)"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="min-h-[44px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={50}
                max={3000}
                placeholder="Cilindrada (cc)"
                value={displacementCc}
                onChange={(e) => setDisplacementCc(e.target.value)}
                className="min-h-[44px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
              <input
                type="text"
                maxLength={INPUT_LIMITS.PLATE_MAX}
                placeholder="Placa (opcional)"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                className="min-h-[44px] min-w-0 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 text-xs text-zinc-100 uppercase focus:border-amber-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] w-full rounded-xl bg-amber-500 text-xs font-extrabold text-zinc-950 disabled:opacity-60"
            >
              Guardar Motocicleta
            </button>
          </form>
        )}

        {loadingBikes ? (
          <p className="text-xs text-zinc-400">Cargando motocicletas...</p>
        ) : motorcycles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-800 p-3 text-center text-xs text-zinc-500">
            Aún no registras ninguna moto. Agrégala para que aparezca en el orden de rodada.
          </p>
        ) : (
          <ul className="space-y-2">
            {motorcycles.map((bike) => (
              <li
                key={bike.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-zinc-100">
                      {bike.brand} {bike.model}
                    </p>
                    {bike.is_primary && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                        Principal
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400">
                    {bike.displacement_cc ? `${bike.displacement_cc} cc` : 'Cilindrada N/A'}
                    {bike.plate_number ? ` • ${bike.plate_number}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  {!bike.is_primary && (
                    <button
                      type="button"
                      onClick={() => void setPrimaryBike(bike.id)}
                      title="Marcar como principal"
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 active:text-amber-400"
                    >
                      <Star className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setBikeToDelete(bike)}
                    title="Eliminar moto"
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-zinc-400 active:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-zinc-100">
              Notificaciones Push (Tiempo Real)
            </h3>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              push.isSubscribed
                ? 'bg-emerald-500/20 text-emerald-300'
                : push.permission === 'denied'
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {push.isSubscribed
              ? 'Activas'
              : push.permission === 'denied'
                ? 'Bloqueadas'
                : 'Inactivas'}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-zinc-400">
          Recibe alertas instantáneas en tu teléfono cuando publiquen anuncios, nuevas
          rodadas, tu posición en formación o aprueben tus kilómetros.
        </p>

        {push.needsIosInstallForPush && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <p>
              <strong>En iPhone (iOS):</strong> primero pulsa{' '}
              <strong>Compartir → Agregar a pantalla de inicio</strong> y abre la app
              desde el ícono instalado para poder activar las notificaciones Push.
            </p>
          </div>
        )}

        {!push.isVapidConfigured && (
          <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-[11px] text-zinc-400">
            Las notificaciones Push no están disponibles temporalmente en esta versión.
          </div>
        )}

        <ErrorBanner error={push.error} />
        {push.feedback && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {push.feedback}
          </div>
        )}

        <button
          type="button"
          disabled={
            push.busy ||
            push.loading ||
            push.needsIosInstallForPush ||
            !push.isSupported ||
            (!push.isSubscribed && !push.isVapidConfigured)
          }
          onClick={() =>
            void (push.isSubscribed ? push.disablePush() : push.enablePush())
          }
          className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold disabled:opacity-50 ${
            push.isSubscribed
              ? 'border border-zinc-700 bg-zinc-950 text-rose-300'
              : 'border border-amber-500/40 bg-amber-500/15 text-amber-300'
          }`}
        >
          {push.isSubscribed ? (
            <>
              <BellOff className="h-4 w-4" />
              {push.busy
                ? 'Actualizando...'
                : 'Desactivar Notificaciones en este Teléfono'}
            </>
          ) : (
            <>
              <Bell className="h-4 w-4" />
              {push.busy
                ? 'Activando...'
                : 'Activar Notificaciones Push en este Teléfono'}
            </>
          )}
        </button>

        {isSuperAdmin && (
          <button
            type="button"
            disabled={push.busy || push.loading}
            onClick={() => void push.sendTestPush()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 text-xs font-extrabold text-rose-200 active:bg-rose-500/25 disabled:opacity-50"
          >
            <BellRing className="h-4 w-4 text-rose-300" />
            {push.busy
              ? 'Enviando prueba...'
              : 'Enviar Notificación de Prueba (Superadmin)'}
          </button>
        )}

        {push.deviceCount > 0 && (
          <p className="text-center text-[11px] text-zinc-500">
            Dispositivos vinculados a tu cuenta: {push.deviceCount}
          </p>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Fingerprint className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-zinc-100">
              Acceso Biométrico (Huella / Face ID)
            </h3>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isBiometricActiveForMe
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {isBiometricActiveForMe ? 'Activo' : 'Inactivo'}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-zinc-400">
          {biometricAvailable
            ? 'Vincula la huella o Face ID de este teléfono para iniciar sesión con un toque sin escribir tu contraseña.'
            : 'Disponible en Android e iPhone con bloqueo biométrico activo sobre HTTPS (o localhost).'}
        </p>

        <ErrorBanner error={biometricError} />
        {biometricInfo && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {biometricInfo}
          </div>
        )}

        <button
          type="button"
          disabled={!biometricAvailable || biometricBusy}
          onClick={() => void handleToggleBiometric()}
          className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold disabled:opacity-50 ${
            isBiometricActiveForMe
              ? 'border border-zinc-700 bg-zinc-950 text-rose-300'
              : 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
          }`}
        >
          <Fingerprint className="h-4 w-4" />
          {biometricBusy
            ? 'Verificando...'
            : isBiometricActiveForMe
              ? 'Desactivar Biometría en este Dispositivo'
              : 'Activar Huella / Face ID en este Dispositivo'}
        </button>
      </section>

      <button
        type="button"
        onClick={() => void signOut()}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 text-sm font-bold text-rose-400 active:bg-zinc-800"
      >
        <LogOut className="h-4 w-4" />
        Cerrar Sesión
      </button>

      <ConfirmModal
        open={Boolean(bikeToDelete)}
        title="¿Eliminar motocicleta?"
        description={
          bikeToDelete
            ? `¿Seguro que deseas eliminar "${bikeToDelete.brand} ${bikeToDelete.model}" de tu perfil?`
            : ''
        }
        confirmLabel="Sí, eliminar"
        loading={saving}
        onCancel={() => setBikeToDelete(null)}
        onConfirm={async () => {
          if (!bikeToDelete) return;
          await deleteBike(bikeToDelete.id);
          setBikeToDelete(null);
        }}
      />
    </div>
  );
}
