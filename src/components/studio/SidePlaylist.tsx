// src/components/studio/SidePlaylist.tsx — téléphone pliant ouvert (ou tablette) : la sélection reste visible à côté de la recherche
import { X } from 'lucide-react';
import { StudioItem, fmtDate } from '@/lib/engine';

export default function SidePlaylist({ items, onRemove }: { items: StudioItem[]; onRemove: (uid: string) => void }) {
  return (
    <aside className="hidden min-w-0 self-start min-[700px]:max-lg:block" data-testid="side-playlist">
      <p className="sl-label mb-2">Ma playlist · {items.length}</p>
      <div className="sl-card overflow-hidden">
        {!items.length ? (
          <p className="px-4 py-8 text-center text-xs text-[var(--sl-muted)]">Ajoute un concert ou un artiste avec le bouton « + » : il s’affiche ici.</p>
        ) : items.map((it) => (
          <div key={it.uid} className="sl-row !py-1.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{it.artist}</p>
              <p className="truncate text-[11px] text-[var(--sl-muted)]">{[it.day, it.eventDate ? fmtDate(it.eventDate) : ''].filter(Boolean).join(' · ') || 'À venir'}</p>
            </div>
            <button type="button" aria-label={`Enlever ${it.artist}`} className="p-2 text-[var(--sl-muted)]" onClick={() => onRemove(it.uid)}><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </aside>
  );
}
