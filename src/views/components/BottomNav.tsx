import { NavLink } from 'react-router-dom';
import { Bell, Map, Gauge, Shield, User, type LucideIcon } from 'lucide-react';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio', icon: Bell, end: true },
  { to: '/rides', label: 'Rodadas', icon: Map },
  { to: '/mileage', label: 'Km', icon: Gauge },
  { to: '/club', label: 'Club', icon: Shield },
  { to: '/profile', label: 'Perfil', icon: User },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-zinc-800/90 bg-zinc-950/95 backdrop-blur-md pb-safe"
    >
      <ul className="grid grid-cols-5 px-1 pt-1.5 pb-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-amber-400'
                    : 'text-zinc-400 active:bg-zinc-900 active:text-zinc-200'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
