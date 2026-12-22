// src/components/MobileNav.tsx — menu du bas sur téléphone (remplace le menu « hamburger »)
import { Link, useLocation } from 'react-router-dom';
import { Disc3, History, Library, User } from 'lucide-react';

const TABS = [
  { to: '/', label: 'Studio', icon: Disc3, also: [] as string[] },
  { to: '/history', label: 'Back in Time', icon: History, also: [] as string[] },
  { to: '/collection', label: 'Collection', icon: Library, also: [] as string[] },
  // le compte regroupe aussi l'abonnement, le partage et les mentions légales
  { to: '/profile', label: 'Compte', icon: User, also: ['/auth', '/subscription', '/success', '/partage', '/legal'] },
];

export function MobileNav({ onStudio }: { onStudio?: () => void }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Menu principal" className="sl-scope sl-noprint fixed inset-x-0 bottom-0 z-50 grid h-[var(--sl-tabbar)] grid-cols-4 bg-[var(--sl-ink)] pb-[env(safe-area-inset-bottom)] lg:hidden">
      {TABS.map((t) => {
        const on = pathname === t.to || t.also.includes(pathname);
        const Icon = t.icon;
        return (
          <Link
            key={t.to}
            to={t.to}
            aria-current={on ? 'page' : undefined}
            onClick={() => {
              if (t.to === '/') onStudio?.();
              window.scrollTo?.({ top: 0 });
            }}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 text-[10.5px] font-extrabold ${on ? 'text-[var(--sl-gold-bright)]' : 'text-[var(--sl-groove)]'}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="max-w-full truncate">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
