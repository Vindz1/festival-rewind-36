// src/components/vinyl/Ui.tsx — briques visuelles « Vinyl » partagées
import { ReactNode } from 'react';

export function Groove({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
      {[92, 76, 60, 44, 28, 12].map((r) => <circle key={r} cx="100" cy="100" r={r} />)}
    </svg>
  );
}

// Cadre de page « sticker » : carte blanche cernée de noir, titre aux lettres découpées comme le logo.
// Sur téléphone, pas de grand cadre : un titre simple, puis le contenu.
export function Frame({ kicker, title, children, hero, compact = false, noMobileTitle = false }: { kicker: string; title: string; children: ReactNode; hero?: ReactNode; compact?: boolean; noMobileTitle?: boolean }) {
  return (
    <main className="mx-auto max-w-[92rem] p-3 pb-4 lg:p-8">
      <div className="lg:overflow-hidden lg:rounded-[22px] lg:border-[3px] lg:border-[var(--sl-ink)] lg:bg-[var(--sl-paper)] lg:shadow-[7px_7px_0_var(--sl-ink)]">
        <header className={`relative mb-3 lg:mb-0 lg:overflow-hidden lg:border-b-[3px] lg:border-[var(--sl-ink)] lg:bg-[var(--sl-paper)] ${noMobileTitle ? 'hidden lg:block' : ''} ${compact ? 'lg:px-10 lg:py-8' : 'lg:px-12 lg:py-12'}`}>
          <Groove className="pointer-events-none absolute -right-14 -top-14 hidden h-64 w-64 text-[var(--sl-ink)] opacity-[0.08] lg:block" />
          <div className="relative z-10">
            <span className="hidden rounded-full border-2 border-[var(--sl-ink)] bg-[var(--sl-gold)] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] lg:inline-block">{kicker}</span>
            <h1 className={`sl-display sl-outline sl-frame-title break-words text-[23px] leading-[1.1] lg:mt-3 lg:leading-none ${compact ? 'lg:text-6xl' : 'lg:text-7xl'}`}>{title}</h1>
            {hero && <div className="hidden lg:block">{hero}</div>}
          </div>
        </header>
        <div className={compact ? 'lg:p-6' : 'lg:p-10'}>{children}</div>
      </div>
    </main>
  );
}

export function FaceTitle({ face, title, right }: { face: string; title: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="sl-faceTab">{face}</span>
      <span className="sl-display text-2xl">{title}</span>
      <span className="flex-grow border-t-2 border-[var(--sl-ink)]" />
      {right}
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <Groove className="mb-3 h-16 w-16 text-[var(--sl-groove)]" />
      <p className="sl-display text-xl">{title}</p>
      {text && <p className="mt-1 max-w-xs text-xs text-[var(--sl-muted)]">{text}</p>}
    </div>
  );
}

// Ligne cliquable « + / ✓ » utilisée par les listes de concerts et d'artistes
export function PickRow({ title, sub, meta, added, onClick, date, place }: { title: string; sub?: string; meta?: string; added: boolean; onClick: () => void; date?: Date | null; place?: string }) {
  return (
    <div className="sl-row">
      {date && (
        <span className="flex w-11 shrink-0 flex-col items-center leading-[1.05] lg:hidden" aria-hidden="true">
          <span className="text-lg font-black">{String(date.getDate()).padStart(2, '0')}</span>
          <span className="whitespace-nowrap text-[9.5px] font-bold uppercase text-[var(--sl-muted)]">{date.toLocaleDateString('fr-FR', { month: 'short' })} {String(date.getFullYear()).slice(2)}</span>
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{title}</p>
        {sub && <p className={`truncate text-xs text-[var(--sl-muted)] ${date ? 'hidden lg:block' : ''}`}>{sub}</p>}
        {date && <p className="truncate text-xs text-[var(--sl-muted)] lg:hidden">{place}</p>}
      </div>
      {meta && <span className="sl-mono hidden shrink-0 text-[10px] uppercase tracking-wide text-[var(--sl-muted)] sm:block">{meta}</span>}
      <button
        onClick={onClick}
        aria-label={added ? 'Retirer' : 'Ajouter'}
        className={`sl-btn sl-btn-sm sl-m-round shrink-0 ${added ? 'sl-btn-forest' : 'sl-btn-line'}`}
      >
        {added ? '✓' : '+'}
      </button>
    </div>
  );
}
