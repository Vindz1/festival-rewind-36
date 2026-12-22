// src/components/AccountMobile.tsx — onglet « Compte » sur téléphone : la carte du compte puis une simple liste.
// Elle reprend les liens du pied de page, masqué sur téléphone.
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { InstallButton } from '@/components/InstallButton';
import { resetConsent } from '@/lib/analytics';

const row = 'flex h-[50px] w-full items-center justify-between border-b border-[var(--sl-groove)] px-4 text-sm font-bold last:border-b-0';
const Arrow = () => <ChevronRight className="h-4 w-4" aria-hidden="true" />;

interface Props {
  /** Absent : visiteur non connecté. */
  account?: { name: string; detail: string; premium: boolean };
  onSignOut?: () => void;
}

export function AccountMobile({ account, onSignOut }: Props) {
  return (
    <div className="p-3 lg:hidden" data-testid="account-mobile">
      {account ? (
        <div className="flex items-center gap-3 rounded-2xl bg-[var(--sl-ink)] px-3.5 py-3 text-[var(--sl-paper)]">
          <span className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-[var(--sl-gold)] text-xl font-black uppercase text-[var(--sl-ink)]">{account.name.charAt(0)}</span>
          <span className="min-w-0">
            <span className="block truncate text-base font-extrabold">{account.name}</span>
            <span className="block text-xs text-[var(--sl-groove)]">{account.detail}</span>
          </span>
        </div>
      ) : (
        <Link to="/auth" className="sl-btn sl-btn-ink w-full !rounded-full !py-3.5">Se connecter</Link>
      )}

      <div className="mt-3 overflow-hidden rounded-2xl border-[2.5px] border-[var(--sl-ink)] bg-[var(--sl-paper)]">
        <Link to="/subscription" className={row}><span>{account?.premium ? 'Mon abonnement' : 'Devenir Premium'}</span><Arrow /></Link>
        <InstallButton row />
        <Link to="/partage" className={row}><span>Partager Setlive</span><Arrow /></Link>
        <a href="mailto:setlive@proton.me" className={row}><span>Contact</span><Arrow /></a>
        <Link to="/legal" className={row}><span>Mentions légales</span><Arrow /></Link>
        <button type="button" onClick={resetConsent} className={row}><span>Gérer les cookies</span><Arrow /></button>
      </div>

      {onSignOut && <button type="button" onClick={onSignOut} className="sl-btn sl-btn-line mt-3 w-full !rounded-full !py-3.5">Se déconnecter</button>}

      <p className="mx-1 mt-3 text-[11px] leading-relaxed text-[var(--sl-muted)]">
        Setlive est un outil indépendant. Les setlists proviennent de la communauté{' '}
        <a href="https://www.setlist.fm" target="_blank" rel="noopener noreferrer" className="underline">setlist.fm</a>, les titres de repli d’iTunes.
        Les noms d’artistes et de festivals appartiennent à leurs détenteurs.
      </p>
    </div>
  );
}
