// src/components/vinyl/Ui.tsx — briques visuelles « Vinyl » partagées
import { ReactNode } from 'react';

export function Groove({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
      {[92, 76, 60, 44, 28, 12].map((r) => <circle key={r} cx="100" cy="100" r={r} />)}
    </svg>
  );
}

// Cadre de page « sticker » : carte blanche cernée de noir, titre aux lettres découpées comme le logo
export function Frame({ kicker, title, children, hero, compact = false }: { kicker: string; title: string; children: ReactNode; hero?: ReactNode; compact?: boolean }) {
  return (
    <main className="mx-auto max-w-[92rem] p-2 pb-4 md:p-8">
      <div className="overflow-hidden rounded-[22px] border-[3px] border-[var(--sl-ink)] bg-[var(--sl-paper)] shadow-[5px_5px_0_var(--sl-ink)] md:shadow-[7px_7px_0_var(--sl-ink)]">
        <header className={`relative overflow-hidden border-b-[3px] border-[var(--sl-ink)] bg-[var(--sl-paper)] ${compact ? 'px-5 py-6 md:px-10 md:py-8' : 'px-6 py-9 md:px-12 md:py-12'}`}>
          <Groove className="pointer-events-none absolute -right-14 -top-14 h-64 w-64 text-[var(--sl-ink)] opacity-[0.08]" />
          <div className="relative z-10">
            <span className="inline-block rounded-full border-2 border-[var(--sl-ink)] bg-[var(--sl-gold)] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] md:text-[11px]">{kicker}</span>
            <h1 className={`sl-display sl-outline mt-3 break-words leading-[1.02] ${compact ? 'text-4xl md:text-6xl' : 'text-[2.6rem] md:text-7xl'}`}>{title}</h1>
            {hero}
          </div>
        </header>
        <div className={compact ? 'p-2 sm:p-4 md:p-6' : 'p-4 md:p-10'}>{children}</div>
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
export function PickRow({ title, sub, meta, added, onClick }: { title: string; sub?: string; meta?: string; added: boolean; onClick: () => void }) {
  return (
    <div className="sl-row">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{title}</p>
        {sub && <p className="truncate text-xs text-[var(--sl-muted)]">{sub}</p>}
      </div>
      {meta && <span className="sl-mono hidden shrink-0 text-[10px] uppercase tracking-wide text-[var(--sl-muted)] sm:block">{meta}</span>}
      <button
        onClick={onClick}
        aria-label={added ? 'Retirer' : 'Ajouter'}
        className={`sl-btn sl-btn-sm shrink-0 ${added ? 'sl-btn-forest' : 'sl-btn-line'}`}
      >
        {added ? '✓' : '+'}
      </button>
    </div>
  );
}
