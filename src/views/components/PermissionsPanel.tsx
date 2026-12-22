import { KeyRound, ShieldCheck } from 'lucide-react';
import { usePermissionController } from '../../controllers/usePermissionController';
import { RankBadge } from './RankBadge';

export function PermissionsPanel() {
  const {
    catalog,
    members,
    selectedMember,
    selectedMemberId,
    setSelectedMemberId,
    selectedPermissions,
    loading,
    togglingCode,
    error,
    togglePermission,
  } = usePermissionController();

  if (loading) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 text-center text-xs text-zinc-400">
        Cargando panel de permisos...
      </div>
    );
  }

  const hasAllNative =
    selectedMember?.system_role === 'superadmin' ||
    selectedMember?.system_role === 'president';

  return (
    <div className="space-y-3.5">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
        <div className="flex items-center gap-2 text-amber-400">
          <KeyRound className="h-4 w-4" />
          <h3 className="text-sm font-extrabold text-zinc-100">Panel de Permisos (RBAC)</h3>
        </div>
        <p className="mt-1 text-xs text-zinc-400">
          Selecciona un integrante para habilitar o revocar permisos operativos dentro de la app.
        </p>

        <label className="mt-3 block">
          <span className="mb-1 block text-[11px] font-semibold text-zinc-400 uppercase">
            Miembro seleccionado
          </span>
          <select
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.biker_nickname ? `"${m.biker_nickname}" — ` : ''}
                {m.full_name} ({m.rank?.name ?? 'Sin rango'})
              </option>
            ))}
          </select>
        </label>

        {selectedMember && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2">
            <span className="text-xs text-zinc-400">{selectedMember.email}</span>
            <RankBadge rank={selectedMember.rank} systemRole={selectedMember.system_role} />
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {selectedMember && hasAllNative && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p>
            Este usuario tiene rol <strong>{selectedMember.system_role}</strong> y posee{' '}
            <strong>todos los permisos operativos por defecto</strong>.
          </p>
        </div>
      )}

      {selectedMember && (
        <div className="space-y-2.5">
          {catalog.map((perm) => {
            const active = hasAllNative || selectedPermissions.includes(perm.code);
            const busy = togglingCode === perm.code;

            return (
              <div
                key={perm.code}
                className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-zinc-100">{perm.name}</p>
                  <p className="mt-0.5 text-xs leading-snug text-zinc-400">
                    {perm.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  disabled={hasAllNative || busy}
                  onClick={() => void togglePermission(selectedMember.id, perm.code)}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                    active ? 'bg-amber-500' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-zinc-950 shadow transition-transform ${
                      active ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
