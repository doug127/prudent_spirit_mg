import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Wrench,
  Activity,
  Users,
  Eye,
  EyeOff,
  RefreshCw,
  BellRing,
} from 'lucide-react';
import { useSuperAdminController } from '../../controllers/useSuperAdminController';
import { usePushController } from '../../controllers/usePushController';
import type { ProfileWithRank, SystemRole } from '../../models/types';
import { ConfirmModal } from '../components/ConfirmModal';
import { ErrorBanner } from '../components/ErrorBanner';

type AdminTab = 'roles' | 'audit';

export function SuperAdminPage() {
  const {
    users,
    auditLogs,
    loading,
    savingUserId,
    error,
    changeSystemRole,
    toggleUserActive,
    toggleRankingVisibility,
    reload,
  } = useSuperAdminController();

  const [tab, setTab] = useState<AdminTab>('roles');
  const [userToSuspend, setUserToSuspend] = useState<ProfileWithRank | null>(null);
  const push = usePushController();
  const pendingUsers = users.filter((u) => !u.is_active);
  const activeUsers = users.filter((u) => u.is_active);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          to="/profile"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-bold text-zinc-300"
        >
          <ArrowLeft className="h-4 w-4" /> Perfil
        </Link>
        <button
          type="button"
          onClick={() => void reload()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-900 px-3 text-xs font-bold text-amber-400"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Actualizar
        </button>
      </div>

      <section className="space-y-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4">
        <div className="flex items-center gap-2 text-rose-300">
          <Wrench className="h-5 w-5" />
          <h2 className="text-base font-extrabold">Soporte Técnico • Superadmin</h2>
        </div>
        <p className="text-xs text-rose-200/80">
          Control global de Presidencia, cuentas, visibilidad en ranking, pruebas Push y bitácora de auditoría.
        </p>

        <button
          type="button"
          disabled={push.busy}
          onClick={() => void push.sendTestPush()}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-zinc-950/80 text-xs font-extrabold text-amber-300 active:bg-zinc-900 disabled:opacity-50"
        >
          <BellRing className="h-4 w-4" />
          {push.busy ? 'Enviando prueba Push...' : 'Enviar Notificación Push de Prueba'}
        </button>

        <ErrorBanner error={push.error} />
        {push.feedback && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
            {push.feedback}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-1">
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
            tab === 'roles' ? 'bg-rose-500 text-white' : 'text-zinc-400'
          }`}
        >
          <Users className="h-3.5 w-3.5" /> Cuentas y Roles
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
            tab === 'audit' ? 'bg-rose-500 text-white' : 'text-zinc-400'
          }`}
        >
          <Activity className="h-3.5 w-3.5" /> Auditoría ({auditLogs.length})
        </button>
      </div>

      <ErrorBanner error={error} />

      {loading ? (
        <p className="py-6 text-center text-xs text-zinc-400">Cargando panel técnico...</p>
      ) : tab === 'roles' ? (
        <div className="space-y-4">
          {pendingUsers.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-xs font-extrabold tracking-wider text-amber-400 uppercase">
                Pendientes de Aprobación ({pendingUsers.length})
              </h3>
              <ul className="space-y-2">
                {pendingUsers.map((u) => {
                  const busy = savingUserId === u.id;
                  return (
                    <li
                      key={u.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-zinc-100">
                          {u.biker_nickname
                            ? `"${u.biker_nickname}" — ${u.full_name}`
                            : u.full_name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-300">{u.email}</p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void toggleUserActive(u.id, true)}
                        className="min-h-[42px] shrink-0 rounded-xl bg-emerald-500 px-3.5 text-xs font-extrabold text-zinc-950 disabled:opacity-60"
                      >
                        Aprobar
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="space-y-2.5">
            <h3 className="text-xs font-extrabold tracking-wider text-zinc-400 uppercase">
              Cuentas Activas ({activeUsers.length})
            </h3>
            <ul className="space-y-2.5">
              {activeUsers.map((u) => {
                const busy = savingUserId === u.id;
                return (
                  <li
                    key={u.id}
                    className="space-y-2.5 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-zinc-100">
                          {u.full_name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">{u.email}</p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void toggleRankingVisibility(u.id, !u.is_visible_in_ranking)
                        }
                        title="Mostrar/ocultar en ranking de km"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-zinc-400"
                      >
                        {u.is_visible_in_ranking ? (
                          <Eye className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <EyeOff className="h-4 w-4 text-zinc-500" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        disabled={busy}
                        value={u.system_role}
                        onChange={(e) =>
                          void changeSystemRole(u.id, e.target.value as SystemRole)
                        }
                        className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs font-bold text-zinc-100"
                      >
                        <option value="member">Rol: Miembro</option>
                        <option value="president">Rol: Presidente</option>
                        <option value="superadmin">Rol: Superadmin</option>
                      </select>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setUserToSuspend(u)}
                        className="min-h-[42px] shrink-0 rounded-xl bg-rose-500/20 px-3 text-xs font-bold text-rose-300"
                      >
                        Suspender
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      ) : auditLogs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
          Todavía no hay registros en la bitácora de auditoría.
        </p>
      ) : (
        <ul className="space-y-2">
          {auditLogs.map((log) => (
            <li
              key={log.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-amber-400">{log.action}</span>
                <span className="text-[10px] text-zinc-500">
                  {new Date(log.created_at).toLocaleString('es-ES', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-1 text-zinc-300">
                Actor:{' '}
                <strong>
                  {log.actor?.biker_nickname || log.actor?.full_name || 'Sistema'}
                </strong>
              </p>
              {Object.keys(log.metadata ?? {}).length > 0 && (
                <pre className="mt-1.5 overflow-x-auto rounded-lg bg-zinc-950 p-2 text-[10px] text-zinc-400">
                  {JSON.stringify(log.metadata)}
                </pre>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={Boolean(userToSuspend)}
        title="¿Suspender cuenta de usuario?"
        description={
          userToSuspend
            ? `¿Confirmas suspender el acceso de ${userToSuspend.full_name} (${userToSuspend.email})? Quedará bloqueado en la aplicación hasta volver a aprobarlo.`
            : ''
        }
        confirmLabel="Sí, suspender"
        loading={Boolean(userToSuspend && savingUserId === userToSuspend.id)}
        onCancel={() => setUserToSuspend(null)}
        onConfirm={async () => {
          if (!userToSuspend) return;
          await toggleUserActive(userToSuspend.id, false);
          setUserToSuspend(null);
        }}
      />
    </div>
  );
}
