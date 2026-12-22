// src/components/InstallButton.tsx — bouton « Installer » de l'en-tête (masqué si l'appli est déjà installée
// ou si le navigateur ne sait pas installer de site, comme Firefox sur ordinateur).
import { useState } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useInstall } from '@/lib/install';

/** `row` : présenté comme une ligne de liste (page Compte, sur téléphone). */
export function InstallButton({ onDone, row = false }: { onDone?: () => void; row?: boolean }) {
  const { mode, install } = useInstall();
  const [help, setHelp] = useState(false);
  if (!mode) return null;

  const click = async () => {
    onDone?.();
    if (mode === 'ios') { setHelp(true); return; }
    if (await install()) toast.success('Setlive est installé : retrouve-le avec tes applis.');
  };

  return (
    <>
      {row ? (
        <button type="button" onClick={click} data-testid="install-row" className="flex h-[50px] w-full items-center justify-between border-b border-[var(--sl-groove)] px-4 text-sm font-bold">
          <span>Installer l’application</span><Download className="h-4 w-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={click}
          data-testid="install"
          className="sl-btn sl-btn-sm sl-btn-gold"
          title="Installer Setlive comme une appli (écran d’accueil ou bureau)"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Installer</span>
        </button>
      )}

      {help && (
        <div className="sl-scope fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={() => setHelp(false)} role="dialog" aria-modal="true" aria-label="Installer Setlive">
          <div className="w-full max-w-sm rounded-[20px] border-[3px] border-[var(--sl-ink)] shadow-[6px_6px_0_var(--sl-ink)] bg-[var(--sl-paper)] p-5 text-[var(--sl-ink)]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center gap-3">
              <img src="/icons/icon-192.png" alt="" className="h-12 w-12 rounded-xl" />
              <p className="sl-display flex-1 text-2xl leading-none">Installer Setlive</p>
              <button onClick={() => setHelp(false)} aria-label="Fermer" className="p-1 text-[var(--sl-muted)]"><X className="h-5 w-5" /></button>
            </div>
            <ol className="space-y-3 text-sm">
              <li className="flex items-center gap-3">
                <span className="sl-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sl-ink)] text-[var(--sl-gold-bright)]">1</span>
                <span>Touche <Share className="mx-0.5 inline h-4 w-4 align-[-3px]" /> <strong>Partager</strong> dans la barre de Safari</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="sl-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sl-ink)] text-[var(--sl-gold-bright)]">2</span>
                <span>Choisis <SquarePlus className="mx-0.5 inline h-4 w-4 align-[-3px]" /> <strong>Sur l’écran d’accueil</strong> (fais défiler si besoin)</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="sl-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sl-ink)] text-[var(--sl-gold-bright)]">3</span>
                <span>Touche <strong>Ajouter</strong> : l’icône Setlive apparaît avec tes applis</span>
              </li>
            </ol>
            <button className="sl-btn sl-btn-ink mt-5 w-full" onClick={() => setHelp(false)}>J’ai compris</button>
          </div>
        </div>
      )}
    </>
  );
}
