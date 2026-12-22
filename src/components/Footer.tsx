// src/components/Footer.tsx — pied de page noir, comme un t-shirt Setlive
import { Link } from 'react-router-dom';
import { resetConsent } from '@/lib/analytics';
import { Wordmark } from '@/components/Header';

export function Footer() {
  const a = 'hover:text-[var(--sl-gold-bright)]';
  return (
    <footer className="sl-scope mt-8 hidden border-t-[3px] border-[var(--sl-ink)] bg-[var(--sl-ink)] text-[var(--sl-paper)] lg:block">
      <div className="mx-auto flex max-w-[92rem] flex-col gap-6 px-6 py-10 md:flex-row md:items-start md:justify-between md:px-12">
        <div className="max-w-md">
          <Wordmark className="h-8" />
          <p className="mt-3 text-xs leading-relaxed text-[var(--sl-paper)]/60">
            Setlive est un outil indépendant. Les setlists proviennent de la communauté{' '}
            <a href="https://www.setlist.fm" target="_blank" rel="noopener noreferrer" className={`underline ${a}`}>setlist.fm</a>,
            les titres de repli d'iTunes. Les noms d'artistes et de festivals appartiennent à leurs détenteurs.
          </p>
        </div>
        <nav className="grid grid-cols-2 gap-x-10 gap-y-2 text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--sl-paper)]/75">
          <Link to="/" className={a}>Studio</Link>
          <Link to="/history" className={a}>Back in Time</Link>
          <Link to="/collection" className={a}>Collection</Link>
          <Link to="/subscription" className={a}>Premium</Link>
          <Link to="/partage" className={a}>Partager</Link>
          <Link to="/legal" className={a}>Mentions légales</Link>
          <a href="mailto:setlive@proton.me" className={a}>Contact</a>
          <button type="button" onClick={resetConsent} className={`text-left uppercase tracking-[0.08em] ${a}`}>Gérer les cookies</button>
        </nav>
      </div>
    </footer>
  );
}
