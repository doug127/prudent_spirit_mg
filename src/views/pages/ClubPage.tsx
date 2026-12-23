import { useState, type FormEvent } from 'react';
import {
  Search,
  Shield,
  Users,
  KeyRound,
  Plus,
  UserCheck,
  UserX,
  Phone,
  ChevronRight,
} from 'lucide-react';
import { useClubController } from '../../controllers/useClubController';
import { RankBadge } from '../components/RankBadge';
import { PermissionsPanel } from '../components/PermissionsPanel';
import { ConfirmModal } from '../components/ConfirmModal';
import { MemberProfileSummaryModal } from '../components/MemberProfileSummaryModal';
import { ErrorBanner } from '../components/ErrorBanner';
import { INPUT_LIMITS } from '../../services/validationService';
import type { ProfileWithRank } from '../../models/types';

type ClubTab = 'members' | 'permissions' | 'ranks';

export function ClubPage() {
  const {
    members,
    allMembersCount,
    ranks,
    search,
    setSearch,
    loading,
    saving,
    error,
    canManageMembers,
    canManagePermissions,
    updateMemberRank,
    toggleMemberActive,
    createRank,
  } = useClubController();

  const pendingMembers = members.filter((m) => !m.is_active);
  const activeMembers = members.filter((m) => m.is_active);

  const [activeTab, setActiveTab] = useState<ClubTab>('members');
  const [newRankName, setNewRankName] = useState('');
  const [newRankOrder, setNewRankOrder] = useState('9');
  const [newRankColor, setNewRankColor] = useState('#f59e0b');
  const [memberToDeactivate, setMemberToDeactivate] =
    useState<ProfileWithRank | null>(null);
  const [selectedMember, setSelectedMember] = useState<ProfileWithRank | null>(null);

  async function handleCreateRank(e: FormEvent) {
    e.preventDefault();
    const ok = await createRank({
      name: newRankName,
      hierarchy_order: Number(newRankOrder) || ranks.length + 1,
      badge_color: newRankColor,
    });
    if (ok) {
      setNewRankName('');
      setNewRankOrder(String(ranks.length + 2));
    }
  }

  const effectiveTab: ClubTab =
    activeTab === 'permissions' && !canManagePermissions ? 'members' : activeTab;

  return (
    <div className="space-y-4">
      <div
        className={`grid gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-1 ${
          canManagePermissions ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
            effectiveTab === 'members'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Miembros</span>
          {canManageMembers && pendingMembers.length > 0 && (
            <span className="rounded-full bg-rose-500 px-1.5 py-0.2 text-[10px] font-black text-white">
              {pendingMembers.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ranks')}
          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
            effectiveTab === 'ranks'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          <Shield className="h-3.5 w-3.5" />
          Rangos
        </button>

        {canManagePermissions && (
          <button
            type="button"
            onClick={() => setActiveTab('permissions')}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
              effectiveTab === 'permissions'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 active:text-zinc-100'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Permisos
          </button>
        )}
      </div>

      <ErrorBanner error={error} />

      {effectiveTab === 'members' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Buscar entre ${allMembersCount} motociclistas...`}
              className="min-h-[46px] w-full rounded-xl border border-zinc-800 bg-zinc-900 pr-3.5 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          {loading ? (
            <p className="py-6 text-center text-xs text-zinc-400">Cargando directorio...</p>
          ) : (
            <>
              {canManageMembers && pendingMembers.length > 0 && (
                <section className="space-y-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5">
                  <h3 className="text-xs font-extrabold tracking-wider text-amber-300 uppercase">
                    Solicitudes Pendientes de Aprobación ({pendingMembers.length})
                  </h3>
                  <ul className="space-y-2">
                    {pendingMembers.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-amber-500/30 bg-zinc-950/90 p-3"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedMember(member)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-sm font-bold text-zinc-100">
                            {member.biker_nickname
                              ? `"${member.biker_nickname}" — ${member.full_name}`
                              : member.full_name}
                          </p>
                          <p className="truncate text-[11px] text-zinc-400">
                            {member.email}
                          </p>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void toggleMemberActive(member.id, true)}
                          className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-emerald-500 px-3.5 text-xs font-extrabold text-zinc-950 disabled:opacity-60"
                        >
                          <UserCheck className="h-3.5 w-3.5" /> Aprobar
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {activeMembers.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                  No se encontraron integrantes activos con ese filtro.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {activeMembers.map((member) => (
                    <li
                      key={member.id}
                      className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedMember(member)}
                        className="flex w-full items-start justify-between gap-2 text-left"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {member.avatar_url ? (
                            <img
                              src={member.avatar_url}
                              alt={member.full_name}
                              className="h-10 w-10 shrink-0 rounded-xl border border-zinc-700 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-black text-amber-400">
                              {(member.biker_nickname || member.full_name)
                                .trim()
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-zinc-100">
                              {member.biker_nickname
                                ? `"${member.biker_nickname}" — ${member.full_name}`
                                : member.full_name}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <RankBadge
                                rank={member.rank}
                                systemRole={member.system_role}
                              />
                              {member.phone && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                  <Phone className="h-2.5 w-2.5" /> SOS
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <span className="rounded-lg bg-zinc-950 px-2 py-1 text-xs font-black text-amber-400">
                            {Number(member.total_approved_km).toLocaleString('es-VE')} km
                          </span>
                          <ChevronRight className="h-4 w-4 text-zinc-500" />
                        </div>
                      </button>

                      {canManageMembers && member.system_role !== 'superadmin' && (
                        <div className="mt-3 flex items-center gap-2 border-t border-zinc-800 pt-2.5">
                          <select
                            disabled={saving}
                            value={member.rank_id ?? ''}
                            onChange={(e) =>
                              void updateMemberRank(member.id, e.target.value || null)
                            }
                            className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                          >
                            <option value="">Sin rango</option>
                            {ranks.map((r) => (
                              <option key={r.id} value={r.id}>
                                #{r.hierarchy_order} {r.name}
                              </option>
                            ))}
                          </select>

                          {member.system_role !== 'president' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => setMemberToDeactivate(member)}
                              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-zinc-800 px-3 text-xs font-bold text-rose-300 active:bg-rose-500/20"
                            >
                              <UserX className="h-3.5 w-3.5" /> Baja
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {effectiveTab === 'ranks' && (
        <div className="space-y-3">
          {canManageMembers && (
            <form
              onSubmit={handleCreateRank}
              className="space-y-2.5 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
            >
              <p className="text-xs font-bold text-zinc-200">Agregar nuevo rango</p>
              <input
                type="text"
                required
                maxLength={INPUT_LIMITS.RANK_NAME_MAX}
                placeholder="Nombre del rango (ej. Tesorero)"
                value={newRankName}
                onChange={(e) => setNewRankName(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={newRankOrder}
                  onChange={(e) => setNewRankOrder(e.target.value)}
                  className="min-h-[44px] w-20 shrink-0 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                  placeholder="Orden"
                />
                <input
                  type="color"
                  value={newRankColor}
                  onChange={(e) => setNewRankColor(e.target.value)}
                  className="h-[44px] w-12 shrink-0 cursor-pointer rounded-xl border border-zinc-800 bg-zinc-950 p-1"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1 rounded-xl bg-amber-500 px-2 text-xs font-extrabold text-zinc-950 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span className="truncate">Crear Rango</span>
                </button>
              </div>
            </form>
          )}

          <ul className="space-y-2">
            {ranks.map((rank) => (
              <li
                key={rank.id}
                className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/70 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-xs font-black text-zinc-400">
                    #{rank.hierarchy_order}
                  </span>
                  <RankBadge rank={rank} />
                </div>
                <span className="text-[11px] text-zinc-500">{rank.code}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {effectiveTab === 'permissions' && canManagePermissions && <PermissionsPanel />}

      <MemberProfileSummaryModal
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
      />

      <ConfirmModal
        open={Boolean(memberToDeactivate)}
        title="¿Dar de baja al integrante?"
        description={
          memberToDeactivate
            ? `¿Confirmas dar de baja a ${
                memberToDeactivate.biker_nickname
                  ? `"${memberToDeactivate.biker_nickname}" (${memberToDeactivate.full_name})`
                  : memberToDeactivate.full_name
              }? No podrá acceder a la aplicación hasta que un administrador lo reactive.`
            : ''
        }
        confirmLabel="Sí, dar de baja"
        loading={saving}
        onCancel={() => setMemberToDeactivate(null)}
        onConfirm={async () => {
          if (!memberToDeactivate) return;
          await toggleMemberActive(memberToDeactivate.id, false);
          setMemberToDeactivate(null);
        }}
      />
    </div>
  );
}
