import type { Rank, SystemRole } from '../../models/types';

interface RankBadgeProps {
  rank?: Rank | null;
  systemRole?: SystemRole;
}

export function RankBadge({ rank, systemRole }: RankBadgeProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {rank && (
        <span
          className="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold"
          style={{
            borderColor: `${rank.badge_color}55`,
            backgroundColor: `${rank.badge_color}1f`,
            color: rank.badge_color,
          }}
        >
          {rank.name}
        </span>
      )}
      {systemRole === 'superadmin' && (
        <span className="inline-flex items-center rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-rose-300 uppercase">
          Superadmin
        </span>
      )}
      {systemRole === 'president' && (
        <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-300 uppercase">
          Presidente
        </span>
      )}
    </div>
  );
}
