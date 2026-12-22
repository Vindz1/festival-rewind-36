// src/components/studio/SourceFuture.tsx — Face A : concerts à venir (setlist devinée)
// Deux choix seulement : « Un groupe ou artiste » ou « Plusieurs groupes ou artistes » ; chacun ouvre son encadré.
import { useEffect, useState } from 'react';
import { Search, User, Users } from 'lucide-react';
import { Empty, PickRow, Spinner } from '@/components/vinyl/Ui';
import { toast } from 'sonner';
import { BULK_SECONDS_PER_ARTIST, BULK_THRESHOLD, LINEUP_MAX, Profile, StudioItem, artistItem, daysOf, fmtDate, parseLineupEntries, searchArtists } from '@/lib/engine';

interface Props {
  onAdd: (items: StudioItem[]) => void;
  onRemove: (uid: string) => void;
  has: (uid: string) => boolean;
  profile: Profile;
  /** Volet fixé par le Studio : un artiste, une affiche collée, ou les concerts à venir du profil. Les deux tuiles sont alors masquées. */
  mode?: 'one' | 'lineup' | 'profile';
}

interface Suggestion { mbid: string; name: string; disambiguation: string }

type Mode = 'one' | 'many';

const TILES = [
  { id: 'one' as Mode, icon: User, title: 'Un groupe ou artiste', text: 'La setlist probable de son prochain concert' },
  { id: 'many' as Mode, icon: Users, title: 'Plusieurs groupes ou artistes', text: 'Une affiche de festival, ou tes concerts à venir' },
];

export default function SourceFuture({ onAdd, onRemove, has, profile, mode: fixed }: Props) {
  const [chosen, setMode] = useState<Mode | null>(null);
  const mode: Mode | null = fixed ? (fixed === 'one' ? 'one' : 'many') : chosen;
  const showLineup = mode === 'many' && fixed !== 'profile';
  const showProfile = mode === 'many' && fixed !== 'lineup';

  // ----- un artiste -----
  const [q, setQ] = useState('');
  const [date, setDate] = useState('');
  const [sugg, setSugg] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) { setSugg([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      try { setSugg((await searchArtists(q.trim())).artists || []); } catch { setSugg([]); }
      setLoading(false);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const add = (name: string, mbid?: string) => {
    onAdd([artistItem(name, mbid, date || undefined, 'future')]);
    setQ('');
    setSugg([]);
  };

  // ----- plusieurs artistes : affiche collée -----
  const [lineup, setLineup] = useState('');
  const parsed = parseLineupEntries(lineup);
  const lineupDays = daysOf(parsed);
  const addLineup = () => {
    if (!parsed.length) return toast.error('Colle d’abord une liste d’artistes');
    // Le jour (si l'affiche en contient) suit le groupe jusqu'au résultat : une playlist par jour
    onAdd(parsed.map((e) => ({ ...artistItem(e.name, undefined, undefined, 'future'), ...(e.day ? { day: e.day } : {}) })));
    setLineup('');
  };
  const waitMin = Math.max(1, Math.round((parsed.length * BULK_SECONDS_PER_ARTIST) / 60));
  const toggle = (it: StudioItem) => (has(it.uid) ? onRemove(it.uid) : onAdd([it]));

  return (
    <div>
      {!fixed && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TILES.map((t) => {
          const on = mode === t.id;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={on}
              onClick={() => setMode(on ? null : t.id)}
              className={`flex items-start gap-3 rounded-lg border-2 p-4 text-left transition-colors ${on ? 'border-[var(--sl-gold)] bg-[var(--sl-ink)] text-[var(--sl-paper)]' : 'border-[var(--sl-groove)] bg-[var(--sl-paper)] hover:border-[var(--sl-gold)]'}`}
            >
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${on ? 'text-[var(--sl-gold-bright)]' : 'text-[var(--sl-gold)]'}`} />
              <span className="min-w-0">
                <span className="sl-display block text-xl leading-none">{t.title}</span>
                <span className={`mt-1 block text-xs ${on ? 'text-[var(--sl-paper)]/70' : 'text-[var(--sl-muted)]'}`}>{t.text}</span>
              </span>
            </button>
          );
        })}
      </div>}

      {mode === 'one' && (
        <div className={fixed ? '' : 'mt-4'}>
          <h2 className="sl-mh mb-2.5 text-[19px] lg:hidden">Quel artiste vas-tu voir ?</h2>
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-[1fr_11rem]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sl-muted)]" />
              <input
                className="sl-input pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) add(q.trim(), sugg[0]?.name.toLowerCase() === q.trim().toLowerCase() ? sugg[0].mbid : undefined); }}
                placeholder="Nom de l’artiste…"
              />
              {loading && <Spinner className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--sl-muted)]" />}
            </div>
            <div className="flex items-center gap-2 max-lg:order-last max-lg:mt-1.5">
              <span className="shrink-0 text-[13px] font-bold lg:hidden">Date <span className="font-normal text-[var(--sl-muted)]">(facultatif)</span></span>
              <input type="date" className="sl-input min-w-0" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date du concert (facultatif)" />
            </div>
          </div>

          {sugg.length > 0 && (
            <div className="sl-card mt-2 overflow-hidden">
              {sugg.map((s) => (
                <button key={s.mbid} className="sl-row w-full text-left" onClick={() => add(s.name, s.mbid)}>
                  <span className="flex-1 text-sm font-semibold">{s.name}</span>
                  {s.disambiguation && <span className="text-xs text-[var(--sl-muted)]">{s.disambiguation}</span>}
                  <span className="sl-btn sl-btn-sm sl-btn-line">+</span>
                </button>
              ))}
            </div>
          )}
          <p className="sl-label mt-2 hidden lg:block">Entrée = ajouter le nom tel quel · la date est facultative</p>
        </div>
      )}

      {mode === 'many' && (
        <div className={`space-y-5 ${fixed ? '' : 'mt-4'}`}>
          {showLineup && <div className="sl-card-dim sl-m-flat p-4">
            <h2 className="sl-mh text-[19px] lg:hidden">Colle l’affiche du festival</h2>
            <p className="mb-2.5 mt-1 text-xs text-[var(--sl-muted)] lg:hidden">Un nom par ligne ou séparés par des virgules. Scènes, heures et doublons sont ignorés. Jusqu’à {LINEUP_MAX} artistes.</p>
            <p className="sl-display hidden text-xl lg:block">Un festival ? Colle l’affiche</p>
            <p className="mb-3 mt-1 hidden text-xs text-[var(--sl-muted)] lg:block">
              Copie la liste des groupes depuis le site du festival (un nom par ligne, ou séparés par des virgules). Les scènes, heures et doublons sont ignorés ; si l’affiche est découpée par jours, tu pourras exporter une playlist par jour. Jusqu’à {LINEUP_MAX} artistes.
            </p>
            <textarea
              className="sl-input min-h-[240px] font-mono text-xs lg:min-h-[120px]"
              value={lineup}
              onChange={(e) => setLineup(e.target.value)}
              placeholder={'Gojira\nMastodon\nAlcest\n…'}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="sl-label">{parsed.length ? `${parsed.length} artiste(s) reconnus${lineupDays.length > 1 ? ` · ${lineupDays.length} jours` : ''}` : 'Aucun artiste reconnu'}</span>
              <div className="sl-dock sl-noprint">
                <button className="sl-btn sl-btn-gold sl-dock-main" onClick={addLineup} disabled={!parsed.length}>
                  <span className="hidden lg:inline">Ajouter à ma playlist</span>
                  <span className="lg:hidden">{parsed.length ? `Ajouter les ${parsed.length} artiste${parsed.length > 1 ? 's' : ''} →` : 'Ajouter les artistes'}</span>
                </button>
              </div>
            </div>
            {parsed.length > BULK_THRESHOLD && (
              <p className="mt-2 text-[11px] text-[var(--sl-muted)]">
                Grosse affiche : compte environ {waitMin} min la première fois. Les groupes déjà connus de ton navigateur sont instantanés.
              </p>
            )}
          </div>}

          {showProfile && (fixed !== 'profile' || (profile.loaded && profile.futureItems.length > 0)) && <div>
            <p className="sl-label mb-2">{fixed ? 'Tes concerts à venir · setlist probable' : 'Mes concerts à venir (profil Setlist.fm)'}</p>
            <div className="sl-card overflow-hidden">
              {!profile.loaded ? (
                <Empty title="Profil non chargé" text="Charge ton profil dans l’onglet « Concerts passés » pour retrouver ici tes concerts à venir." />
              ) : !profile.futureItems.length ? (
                <Empty title="Rien de prévu" text="Aucun concert à venir sur ton profil." />
              ) : (
                <div className="sl-scroll lg:max-h-[320px] lg:overflow-y-auto">
                  {profile.futureItems.map((it) => (
                    <PickRow key={it.uid} title={it.artist} sub={[fmtDate(it.eventDate), it.sub].filter(Boolean).join(' · ')} added={has(it.uid)} onClick={() => toggle(it)} />
                  ))}
                </div>
              )}
            </div>
            {profile.loaded && profile.futureItems.length > 0 && (
              <button className="sl-btn sl-btn-gold mt-3" onClick={() => onAdd(profile.futureItems)}>Tout ajouter ({profile.futureItems.length})</button>
            )}
          </div>}
        </div>
      )}
    </div>
  );
}
