// src/components/studio/Basket.tsx — la sélection et les options (étape « Ma playlist » du Studio)
import { useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { Empty, FaceTitle, Spinner } from '@/components/vinyl/Ui';
import { BULK_SECONDS_PER_ARTIST, BULK_THRESHOLD, SONGS_CAP, StudioItem, WEIGHT_LABELS, Weight, daysOf, estimateSongs, fmtDate, isGuessed, nextWeight, songsFor } from '@/lib/engine';

interface Props {
  items: StudioItem[];
  name: string;
  setName: (v: string) => void;
  topCount: number;
  setTopCount: (n: number) => void;
  preferLive: boolean;
  setPreferLive: (b: boolean) => void;
  onMove: (i: number, dir: -1 | 1) => void;
  onRemove: (uid: string) => void;
  onWeight: (uid: string, w: Weight) => void;
  onClear: () => void;
  onGenerate: () => void;
  busy: boolean;
  progress: string;
  /** Sans cadre ni titre : le volet du Studio fournit déjà les siens. */
  bare?: boolean;
  /** Téléphone : retour au choix des concerts (bouton « + Ajouter »). */
  onBrowse?: () => void;
}

const ORIGIN = { past: 'Passé', future: 'À venir', festival: 'Festival' } as const;
const SONGS_MIN = 3;
const SONGS_MAX = SONGS_CAP;
/** TuneMyMusic : transfert gratuit limité à 500 titres. */
const TMM_LIMIT = 500;

/** Petite jauge façon vumètre : 1, 2 ou 3 barres allumées. Un clic passe au réglage suivant. */
function Gauge({ weight, count, onClick }: { weight?: Weight; count: number; onClick: () => void }) {
  const w = weight ?? 2;
  const label = `${WEIGHT_LABELS[w]} : ${count} titre${count > 1 ? 's' : ''}`;
  return (
    <button
      type="button"
      onClick={onClick}
      className="sl-gauge flex shrink-0 items-center gap-1 rounded px-1 py-1 transition-colors hover:bg-[var(--sl-paper-dim)]"
      aria-label={`${label}. Cliquer pour changer la dose de titres`}
      title={`${label} · clique pour changer`}
      data-testid="gauge"
      data-weight={w}
    >
      <span className="hidden h-3.5 items-end gap-[2px] lg:flex" aria-hidden="true">
        {[1, 2, 3].map((b) => (
          <span key={b} className="w-[3px] rounded-sm transition-colors" style={{ height: `${34 + (b - 1) * 33}%`, background: b <= w ? 'var(--sl-gold)' : 'var(--sl-groove)' }} />
        ))}
      </span>
      <span className="sl-gauge-count sl-mono w-4 text-left text-[10px] tabular-nums text-[var(--sl-muted)]">{count}</span>
    </button>
  );
}

/** Réglage du curseur le plus haut qui garde ces éléments sous la limite TuneMyMusic (0 si impossible). */
function fitBase(items: StudioItem[]): number {
  for (let b = SONGS_MAX; b >= SONGS_MIN; b--) if (estimateSongs(items, b) <= TMM_LIMIT) return b;
  return 0;
}

export default function Basket(p: Props) {
  // Téléphone : les flèches n'apparaissent qu'en mode « Réorganiser »
  const [reorder, setReorder] = useState(false);
  // Le curseur ne sert que pour les setlists devinées : artistes seuls (concerts à venir, festival) ou concerts sans setlist
  const guessedItems = p.items.filter(isGuessed);
  const needsSlider = guessedItems.length > 0;
  const guessed = guessedItems.length;
  const estimate = estimateSongs(p.items, p.topCount);
  // Affiche découpée par jours : on exporte jour par jour, c'est donc la journée la plus chargée qui compte
  const days = daysOf(p.items);
  const byDay = days.map((d) => ({ day: d, items: p.items.filter((it) => it.day === d) }));
  const busiest = byDay.reduce<{ day: string; items: StudioItem[]; n: number } | null>((best, g) => {
    const n = estimateSongs(g.items, p.topCount);
    return !best || n > best.n ? { ...g, n } : best;
  }, null);
  const perDay = days.length > 1 && busiest !== null;
  const overLimit = perDay ? busiest!.n > TMM_LIMIT : estimate > TMM_LIMIT;
  // Réglage du curseur qui garde la playlist (ou la journée la plus chargée) sous la limite gratuite de TuneMyMusic
  const fitPerGroup = fitBase(perDay ? busiest!.items : p.items);
  // Grosse affiche : on prévient de l'attente (première fois seulement) ; barre d'avancement pendant la génération
  const waitMin = guessed > BULK_THRESHOLD ? Math.max(1, Math.round((guessed * BULK_SECONDS_PER_ARTIST) / 60)) : 0;
  const prog = /^(\d+)\/(\d+)/.exec(p.progress);
  const pct = p.busy && prog ? Math.round((+prog[1] / +prog[2]) * 100) : null;
  return (
    <section id="playlist" className={p.bare ? '' : 'sl-card-dim p-4 md:p-5'}>
      {(() => {
        const clear = p.items.length ? <button onClick={p.onClear} className="sl-mono text-[10px] uppercase tracking-widest text-[var(--sl-muted)] underline hover:text-[var(--sl-wine)]">Vider</button> : undefined;
        return p.bare
          ? (
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="sl-label hidden lg:inline">{p.items.length} élément{p.items.length > 1 ? 's' : ''}</span>
              {p.items.length > 0 && (
                <>
                  <button type="button" onClick={p.onBrowse} className="mr-auto py-1 text-[13px] font-extrabold lg:hidden">+ Ajouter</button>
                  {p.items.length > 1 && <button type="button" onClick={() => setReorder((v) => !v)} aria-pressed={reorder} className="py-1 text-[13px] font-bold underline lg:hidden">{reorder ? 'Terminé' : 'Réorganiser'}</button>}
                </>
              )}
              {clear}
            </div>
          )
          : <FaceTitle face="Face B" title="Ma playlist" right={clear} />;
      })()}

      <div className="sl-card overflow-hidden">
        {!p.items.length ? (
          <Empty title="Rien pour l’instant" text="Ajoute des concerts ou des artistes avec le bouton « + »." />
        ) : (
          <div className="sl-scroll lg:max-h-[340px] lg:overflow-y-auto">
            {p.items.map((it, i) => (
              <div key={it.uid} className="sl-row !gap-2">
                <span className="sl-mono hidden w-6 shrink-0 text-right text-[10px] text-[var(--sl-muted)] sm:inline">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{it.artist}</p>
                  <p className="truncate text-[11px] text-[var(--sl-muted)]">
                    <span className="sl-mono uppercase">{ORIGIN[it.origin]}</span>
                    {it.day ? ` · ${it.day}` : ''}
                    {it.eventDate ? ` · ${fmtDate(it.eventDate)}` : ''}
                  </p>
                </div>
                {isGuessed(it) && (
                  <Gauge weight={it.weight} count={songsFor(it.weight, p.topCount)} onClick={() => p.onWeight(it.uid, nextWeight(it.weight))} />
                )}
                <button aria-label="Monter" className={`${reorder ? '' : 'max-lg:hidden'} p-1.5 text-[var(--sl-muted)] hover:text-[var(--sl-ink)] disabled:opacity-30 lg:p-1`} disabled={i === 0} onClick={() => p.onMove(i, -1)}><ArrowUp className="h-4 w-4" /></button>
                <button aria-label="Descendre" className={`${reorder ? '' : 'max-lg:hidden'} p-1.5 text-[var(--sl-muted)] hover:text-[var(--sl-ink)] disabled:opacity-30 lg:p-1`} disabled={i === p.items.length - 1} onClick={() => p.onMove(i, 1)}><ArrowDown className="h-4 w-4" /></button>
                <button aria-label="Retirer" className="p-2 lg:p-1 text-[var(--sl-muted)] hover:text-[var(--sl-wine)]" onClick={() => p.onRemove(it.uid)}><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-2.5 space-y-2.5 lg:mt-4 lg:space-y-4">
        <div>
          <label className="sl-label mb-1 block">Nom de la playlist</label>
          <input className="sl-input" aria-label="Nom de la playlist" value={p.name} onChange={(e) => p.setName(e.target.value)} placeholder="Automatique si vide" />
        </div>
        {needsSlider && (
          <div className="rounded-lg border border-[var(--sl-groove)] bg-[var(--sl-paper)] px-3.5 py-2.5 lg:p-4" data-testid="songs-slider">
            <div className="flex items-center justify-between gap-3 lg:items-end">
              <div>
                <p className="sl-label">Titres par groupe<span className="lg:hidden"> à venir</span></p>
                <p className="mt-0.5 hidden lg:block text-[11px] leading-snug text-[var(--sl-muted)]">
                  Pour les concerts à venir (setlist devinée) : on garde les titres les plus probables. La petite jauge à côté de chaque groupe en met moins, ou le double.
                </p>
              </div>
              <p className="sl-display shrink-0 text-3xl leading-none lg:text-5xl text-[var(--sl-ink)]">{p.topCount}</p>
            </div>
            <input
              type="range"
              min={SONGS_MIN}
              max={SONGS_MAX}
              step={1}
              value={p.topCount}
              onChange={(e) => p.setTopCount(+e.target.value)}
              className="sl-slider mt-2 lg:mt-4"
              style={{ ['--pct' as any]: `${((p.topCount - SONGS_MIN) / (SONGS_MAX - SONGS_MIN)) * 100}%` }}
              aria-label="Nombre de titres par groupe"
            />
            <div className="sl-mono mt-1.5 hidden justify-between lg:flex text-[10px] text-[var(--sl-muted)]">
              <span>{SONGS_MIN}</span><span>5</span><span>10</span><span>15</span><span>{SONGS_MAX}</span>
            </div>
            <p className="mt-1.5 border-t border-[var(--sl-groove)] pt-1.5 lg:mt-3 lg:pt-2 text-[11px] text-[var(--sl-muted)]">
              {guessed} artiste(s) à setlist devinée · jusqu’à <strong className="text-[var(--sl-ink)]">{estimate} titres</strong> au total
              {perDay && <> · {days.length} jours, jusqu’à <strong className="text-[var(--sl-ink)]">{busiest!.n}</strong> le {busiest!.day.toLowerCase()}</>}
            </p>
            {waitMin > 0 && (
              <p className="mt-1 text-[11px] text-[var(--sl-muted)]">Grosse affiche : compte environ {waitMin} min la première fois (les groupes déjà connus sont instantanés).</p>
            )}
            {perDay && !overLimit && estimate > TMM_LIMIT && (
              <p className="mt-2 rounded border-l-4 border-[var(--sl-forest)] bg-[var(--sl-paper-dim)] p-2 text-[11px] leading-snug text-[var(--sl-ink)]" data-testid="tmm-per-day">
                Toute l’affiche dépasse les {TMM_LIMIT} titres du transfert gratuit TuneMyMusic, mais chaque jour tient dessous : après la génération, exporte jour par jour.
              </p>
            )}
            {overLimit && (
              <div className="mt-2 rounded border-l-4 border-[var(--sl-gold)] bg-[var(--sl-paper-dim)] p-2 text-[11px] leading-snug text-[var(--sl-ink)]" data-testid="tmm-warning">
                <p>
                  TuneMyMusic limite les transferts gratuits à <strong>{TMM_LIMIT} titres</strong> :{' '}
                  {perDay ? `le ${busiest!.day.toLowerCase()} en compte jusqu’à ${busiest!.n}.` : `ta playlist en compte jusqu’à ${estimate}.`}
                </p>
                {fitPerGroup >= SONGS_MIN ? (
                  <button type="button" className="sl-btn sl-btn-gold sl-btn-sm mt-2" onClick={() => p.setTopCount(fitPerGroup)}>
                    Passer à {fitPerGroup} titres par groupe (sous {TMM_LIMIT})
                  </button>
                ) : (
                  <p className="mt-1 text-[var(--sl-muted)]">Même à {SONGS_MIN} titres par groupe, la limite est dépassée : retire quelques groupes, baisse leur jauge ou fais plusieurs playlists.</p>
                )}
              </div>
            )}
          </div>
        )}
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--sl-groove)] bg-[var(--sl-paper)] px-3.5 py-2.5 text-xs lg:items-start lg:border-0 lg:bg-transparent lg:p-0">
          <input type="checkbox" checked={p.preferLive} onChange={(e) => p.setPreferLive(e.target.checked)} className="sl-switch accent-[var(--sl-gold)] max-lg:order-last lg:mt-0.5" />
          <span className="flex-1 text-[13px] font-bold lg:hidden">Versions « (Live) »</span>
          <span className="hidden lg:inline">Ajouter « (Live) » aux titres de setlist <span className="text-[var(--sl-muted)]">— pour retrouver les versions live sur ta plateforme (expérimental)</span></span>
        </label>
        <div className="sl-dock-space lg:hidden" />
        <div className={`sl-dock sl-noprint ${p.items.length ? '' : 'max-lg:hidden'} lg:space-y-4`}>
        <button className="sl-btn sl-btn-ink sl-dock-main w-full !py-4" onClick={p.onGenerate} disabled={p.busy || !p.items.length}>
          {p.busy ? <><Spinner /> {p.progress || 'Analyse…'}</> : `Générer la playlist${p.items.length ? ` (${p.items.length})` : ''}`}
        </button>
        {pct !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--sl-groove)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-[var(--sl-gold)] transition-all" style={{ width: `${pct}%` }} />
          </div>
        )}
        </div>
      </div>
    </section>
  );
}
