// src/components/Header.tsx — barre de navigation, à l'image du sticker : fond blanc, contour noir, « .FR » moutarde
import { type ReactNode, useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Crown, User } from 'lucide-react';
import { useAuth } from '@/AuthContext';
import { getUserSubscription } from '@/lib/subscription';
import { InstallButton } from '@/components/InstallButton';
import { MobileNav } from '@/components/MobileNav';

const NAV = [
  { to: '/', label: 'Studio', end: true, hint: 'Crée une playlist à partir de concerts ou de festivals' },
  { to: '/history', label: 'Back in Time', end: false, hint: 'Retrouve toutes les playlists que tu as déjà créées' },
  { to: '/collection', label: 'Collection', end: false, hint: 'Estime la valeur de ta collection de vinyles' },
];

/** Logo-texte du sticker (lettres blanches cernées de noir, « .FR » moutarde). */
export function Wordmark({ className = 'h-6' }: { className?: string }) {
  return <img src="/brand/setlive-wordmark.svg" alt="Setlive.fr" className={`w-auto ${className}`} />;
}

/** Sur téléphone, le menu est en bas (MobileNav) ; l'en-tête ne garde que le logo et l'action de la page (mobileRight). */
export function Header({ mobileRight, onStudio }: { mobileRight?: ReactNode; onStudio?: () => void } = {}) {
  const { user } = useAuth();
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
    <>
      <div className="sl-scope sticky top-0 z-50 border-b-[3px] border-[var(--sl-ink)] bg-[var(--sl-paper)] text-[var(--sl-ink)]">
        <div className="mx-auto flex h-[52px] max-w-[92rem] items-center justify-between gap-2 px-3 sm:px-4 md:px-8 lg:h-16">
          <Link to="/" className="flex min-w-0 items-center gap-2 lg:gap-2.5" onClick={onStudio} aria-label="Setlive.fr — accueil">
            <img src="/logo-setlive.png" alt="" width={40} height={40} className="h-[34px] w-[34px] shrink-0 max-[359px]:hidden lg:h-10 lg:w-10" />
            <Wordmark className="h-[21px] lg:h-7" />
          </Link>

          <nav className="hidden items-center gap-2 lg:flex">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={link} title={n.hint}>{n.label}</NavLink>)}
            {user && !isPremium && (
              <NavLink to="/subscription" className={link}><Crown className="mr-1.5 inline h-3.5 w-3.5 text-[var(--sl-gold)]" />Premium</NavLink>
            )}
          </nav>

          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            <InstallButton />
            <Link to={user ? '/profile' : '/auth'} className="sl-btn sl-btn-sm sl-btn-line" aria-label={user ? 'Mon compte' : 'Connexion'}>
              {isPremium ? <Crown className="h-3.5 w-3.5 text-[var(--sl-gold)]" /> : <User className="h-3.5 w-3.5" />}
              <span>{user ? 'Mon compte' : 'Connexion'}</span>
            </Link>
          </div>
          {mobileRight && <div className="flex shrink-0 items-center lg:hidden">{mobileRight}</div>}
        </div>
      </div>
      <MobileNav onStudio={onStudio} />
    </>
  );
}
