import { Trophy, Award, ChevronRight } from 'lucide-react';
import type { MileageRankingRow, ProfileWithRank } from '../../models/types';
import type { RankingPeriod } from '../../controllers/useMileageController';
import { RankBadge } from './RankBadge';

interface MileageRankingListProps {
  rows: MileageRankingRow[];
  period: RankingPeriod;
  currentYear: number;
  currentUserId: string | null;
  onChangePeriod: (period: RankingPeriod) => void;
  onSelectMember?: (member: ProfileWithRank) => void;
}

export function MileageRankingList({
  rows,
  period,
  currentYear,
  currentUserId,
  onChangePeriod,
  onSelectMember,
}: MileageRankingListProps) {
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-1">
        <button
          type="button"
          onClick={() => onChangePeriod('year')}
          className={`min-h-[40px] rounded-xl text-xs font-bold ${
            period === 'year'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          Temporada {currentYear}
        </button>
        <button
          type="button"
          onClick={() => onChangePeriod('all')}
          className={`min-h-[40px] rounded-xl text-xs font-bold ${
            period === 'all'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          Histórico Total
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
          <Trophy className="mx-auto h-9 w-9 text-zinc-600" />
          <p className="mt-2 text-sm font-bold text-zinc-300">
            Aún no hay motociclistas en el ranking
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row, idx) => {
            const pos = idx + 1;
            const isMe = Boolean(currentUserId && row.profile.id === currentUserId);
            const medalClass =
              pos === 1
                ? 'bg-amber-400 text-zinc-950'
                : pos === 2
                  ? 'bg-zinc-300 text-zinc-950'
                  : pos === 3
                    ? 'bg-amber-700 text-white'
                    : 'border border-zinc-800 bg-zinc-950 text-zinc-400';

            return (
              <li key={row.profile.id}>
                <button
                  type="button"
                  onClick={() => onSelectMember?.(row.profile)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left active:scale-[0.99] ${
                    isMe
                      ? 'border-amber-500/60 bg-amber-500/10'
                      : 'border-zinc-800/90 bg-zinc-900/75'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black ${medalClass}`}
                    >
                      {pos <= 3 ? <Award className="h-4 w-4" /> : `#${pos}`}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-extrabold text-zinc-100">
                          {row.profile.biker_nickname
                            ? `"${row.profile.biker_nickname}"`
                            : row.profile.full_name}
                        </p>
                        {isMe && (
                          <span className="shrink-0 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-zinc-950">
                            TÚ
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-zinc-400">
                        {row.profile.full_name} • {row.tripsCount}{' '}
                        {row.tripsCount === 1 ? 'registro' : 'registros'}
                      </p>
                      <div className="mt-1">
                        <RankBadge
                          rank={row.profile.rank}
                          systemRole={row.profile.system_role}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 text-right">
                    <div>
                      <p className="text-base font-black text-amber-400">
                        {row.totalKm.toLocaleString('es-VE')}
                      </p>
                      <p className="text-[10px] font-bold text-zinc-500 uppercase">km</p>
                    </div>
                    {onSelectMember && (
                      <ChevronRight className="h-4 w-4 text-zinc-500" />
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
