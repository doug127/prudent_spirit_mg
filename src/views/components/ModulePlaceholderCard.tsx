import type { LucideIcon } from 'lucide-react';

interface ModulePlaceholderCardProps {
  sprint: string;
  title: string;
  description: string;
  icon: LucideIcon;
  highlights?: string[];
}

export function ModulePlaceholderCard({
  sprint,
  title,
  description,
  icon: Icon,
  highlights = [],
}: ModulePlaceholderCardProps) {
  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold tracking-wider text-amber-400 uppercase">
              {sprint}
            </span>
            <h2 className="text-base font-bold text-zinc-100">{title}</h2>
          </div>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-zinc-300">{description}</p>

      {highlights.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-zinc-800 pt-3">
          {highlights.map((item) => (
            <li key={item} className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
