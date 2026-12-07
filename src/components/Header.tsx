// src/components/Header.tsx — barre de navigation, à l'image du sticker : fond blanc, contour noir, « .FR » moutarde
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Crown, Menu, User, X } from 'lucide-react';
import { useAuth } from '@/AuthContext';
import { getUserSubscription } from '@/lib/subscription';
import { InstallButton } from '@/components/InstallButton';

const NAV = [
  { to: '/', label: 'Studio', end: true, hint: 'Crée une playlist à partir de concerts ou de festivals' },
  { to: '/history', label: 'Back in Time', end: false, hint: 'Retrouve toutes les playlists que tu as déjà créées' },
  { to: '/collection', label: 'Collection', end: false, hint: 'Estime la valeur de ta collection de vinyles' },
];

/** Logo-texte du sticker (lettres blanches cernées de noir, « .FR » moutarde). */
export function Wordmark({ className = 'h-6' }: { className?: string }) {
  return <img src="/brand/setlive-wordmark.svg" alt="Setlive.fr" className={`w-auto ${className}`} />;
}

export function Header() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [isPremium, setIsPremium] = useState(false);

  useEffect(() => {
    if (!user) { setIsPremium(false); return; }
    getUserSubscription(user.id).then((s: any) => setIsPremium(s?.subscription_type === 'premium')).catch(() => setIsPremium(false));
  }, [user]);

  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-full border-2 px-3.5 py-1.5 text-[12px] font-extrabold uppercase tracking-[0.06em] transition-colors ${
      isActive ? 'border-[var(--sl-ink)] bg-[var(--sl-gold)] text-[var(--sl-ink)] shadow-[2px_2px_0_var(--sl-ink)]' : 'border-transparent text-[var(--sl-ink)] hover:border-[var(--sl-ink)]'
    }`;

  return (
    <div className="sl-scope sticky top-0 z-50 border-b-[3px] border-[var(--sl-ink)] bg-[var(--sl-paper)] text-[var(--sl-ink)]">
      <div className="mx-auto flex h-16 max-w-[92rem] items-center justify-between gap-2 px-3 sm:px-4 md:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2.5" onClick={() => setOpen(false)} aria-label="Setlive.fr — accueil">
          <img src="/logo-setlive.png" alt="" width={40} height={40} className="h-9 w-9 shrink-0 max-[379px]:hidden sm:h-10 sm:w-10" />
          <Wordmark className="h-[22px] sm:h-7" />
        </Link>

        <nav className="hidden items-center gap-2 md:flex">
          {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={link} title={n.hint}>{n.label}</NavLink>)}
          {user && !isPremium && (
            <NavLink to="/subscription" className={link}><Crown className="mr-1.5 inline h-3.5 w-3.5 text-[var(--sl-gold)]" />Premium</NavLink>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <InstallButton onDone={() => setOpen(false)} />
          <Link to={user ? '/profile' : '/auth'} className="sl-btn sl-btn-sm sl-btn-line" aria-label={user ? 'Mon compte' : 'Connexion'}>
            {isPremium ? <Crown className="h-3.5 w-3.5 text-[var(--sl-gold)]" /> : <User className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{user ? 'Mon compte' : 'Connexion'}</span>
          </Link>
          <button className="text-[var(--sl-ink)] md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="flex flex-col gap-1 border-t-2 border-[var(--sl-ink)] px-4 pb-4 pt-3 md:hidden">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)} className={(s) => `${link(s)} rounded-2xl py-2.5`}>
              {n.label}
              <span className="mt-0.5 block text-[11px] font-normal normal-case tracking-normal text-[var(--sl-muted)]">{n.hint}</span>
            </NavLink>
          ))}
          {user && !isPremium && (
            <NavLink to="/subscription" onClick={() => setOpen(false)} className={(s) => `${link(s)} rounded-2xl py-2.5`}>Premium</NavLink>
          )}
        </nav>
      )}
    </div>
  );
}
