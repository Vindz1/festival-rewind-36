// src/components/studio/SourcePast.tsx — concerts passés : recherche setlist.fm ou profil Setlist.fm (setlists exactes)
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Search } from 'lucide-react';
import { Empty, PickRow, Spinner } from '@/components/vinyl/Ui';
import { StudioItem, Profile, concertToItem, fmtDate, parseDate, searchConcerts, sleep } from '@/lib/engine';

interface Props {
  onAdd: (items: StudioItem[]) => void;
  onRemove: (uid: string) => void;
  has: (uid: string) => boolean;
  profile: Profile;
  onLoadProfile: (username: string) => void;
  /** Volet fixé par le Studio (recherche ou profil) : le sélecteur interne est alors masqué. */
  mode?: 'search' | 'profile';
  /** Recherche pré-remplie et lancée à l'arrivée (lien d'un site partenaire, ex. « Gojira @ Hellfest 2025 ») */
  initialQuery?: string;
  /** Contenu placé sous le champ « pseudo » (onglets du téléphone). */
  afterForm?: ReactNode;
  /** Téléphone : liste des concerts passés masquée (onglet « À venir » affiché). */
  hideListOnMobile?: boolean;
}

const TYPES = [['all', 'Tout'], ['artistName', 'Artiste'], ['cityName', 'Festival / ville'], ['tourName', 'Tournée'], ['venueName', 'Salle']] as const;

const meta = (it: StudioItem) => (it.songCount ? `${it.songCount} titres` : 'sans setlist');

export default function SourcePast({ onAdd, onRemove, has, profile, onLoadProfile, mode: fixed, initialQuery, afterForm, hideListOnMobile }: Props) {
  const [showRange, setShowRange] = useState(false);
  const [chosen, setMode] = useState<'search' | 'profile'>('search');
  const mode = fixed ?? chosen;

  // ----- recherche -----
  const [q, setQ] = useState(initialQuery ?? '');
  const [type, setType] = useState('all');
  const [raw, setRaw] = useState<any[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState('');

  const run = async (reset: boolean) => {
    if (!q.trim()) return toast.error('Saisis un artiste, un festival, une tournée ou une ville');
    setLoading(true);
    const start = reset ? 1 : page + 1;
    let acc: any[] = [];
    let last = start - 1;
    let hasMore = false;
    for (let i = 0; i < 3; i++) {
      try {
        const d = await searchConcerts(q.trim(), type, start + i);
        const r = d.results || [];
        if (!r.length) { hasMore = false; break; }
        acc = acc.concat(r);
        last = start + i;
        hasMore = !!d.hasMore;
        if (!hasMore) break;
        if (i < 2) await sleep(500);
      } catch (e: any) {
        if (e.status === 429) toast.warning('Setlist.fm ralentit la recherche, réessaie dans un instant.');
        else if (i === 0) toast.error('Erreur de recherche');
        break;
      }
    }
    const merged = reset ? acc : raw.concat(acc);
    const seen = new Set<string>();
    setRaw(merged.filter((c) => (seen.has(c.id) ? false : seen.add(c.id))));
    setPage(last);
    setMore(hasMore);
    setSearched(q.trim());
    setLoading(false);
    if (reset && !acc.length) toast.error(`Aucun résultat pour « ${q.trim()} »`);
  };
  const results = useMemo(() => raw.map((c) => concertToItem(c, 'past')), [raw]);
  const autoRun = useRef(false);
  useEffect(() => {
    if (!initialQuery || autoRun.current) return;
    autoRun.current = true;
    run(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- profil -----
  const [username, setUsername] = useState(() => localStorage.getItem('setlistfm_username') || '');
  const [filter, setFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const filtered = useMemo(() => {
    const f = filter.toLowerCase().trim();
    const a = from ? new Date(from + 'T00:00:00') : null;
    const b = to ? new Date(to + 'T23:59:59') : null;
    return profile.pastItems.filter((it) => {
      const d = parseDate(it.eventDate);
      if (a && (!d || d < a)) return false;
      if (b && (!d || d > b)) return false;
      if (!f) return true;
      return `${it.artist} ${it.sub} ${it.eventDate}`.toLowerCase().includes(f);
    });
  }, [profile.pastItems, filter, from, to]);

  const addAll = () => {
    // ordre chronologique : pratique pour reconstituer un festival jour par jour
    const sorted = [...filtered].sort((x, y) => (parseDate(x.eventDate)?.getTime() ?? 0) - (parseDate(y.eventDate)?.getTime() ?? 0));
    onAdd(sorted);
  };
  // Tout ajouter (ex. un festival entier) : dans l'ordre chronologique
  const addAllResults = () => {
    const sorted = [...results].sort((x, y) => (parseDate(x.eventDate)?.getTime() ?? 0) - (parseDate(y.eventDate)?.getTime() ?? 0));
    onAdd(sorted);
  };
  const toggle = (it: StudioItem) => (has(it.uid) ? onRemove(it.uid) : onAdd([it]));

  const loadProfile = () => {
    const u = username.trim();
    if (!u) return toast.error('Saisis ton pseudo Setlist.fm');
    localStorage.setItem('setlistfm_username', u);
    onLoadProfile(u);
  };

  return (
    <div>
      {!fixed && (
        <div className="sl-seg mb-4">
          <button className={mode === 'search' ? 'on' : ''} onClick={() => setMode('search')}>Rechercher</button>
          <button className={mode === 'profile' ? 'on' : ''} onClick={() => setMode('profile')}>Mon profil Setlist.fm</button>
        </div>
      )}

      {mode === 'search' && (
        <div>
          <form onSubmit={(e) => { e.preventDefault(); run(true); }} className="flex gap-2">
            <input className="sl-input min-w-0 flex-1" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Artiste, festival, tournée ou ville (ex. Gojira, Hellfest 2025)" />
            <select className="sl-input hidden lg:block lg:w-40" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">Tout (conseillé)</option>
              <option value="artistName">Artiste</option>
              <option value="cityName">Festival / ville</option>
              <option value="tourName">Tournée</option>
              <option value="venueName">Salle / scène</option>
            </select>
            <button type="submit" className="sl-btn sl-btn-ink shrink-0 max-lg:!w-12 max-lg:!p-0" disabled={loading} aria-label="Chercher">
              {loading ? <Spinner /> : <Search className="h-4 w-4 lg:h-3.5 lg:w-3.5" />} <span className="hidden lg:inline">Chercher</span>
            </button>
          </form>
          <div className="-mx-3 mt-2.5 flex gap-1.5 overflow-x-auto px-3 pb-0.5 lg:hidden" role="group" aria-label="Type de recherche">
            {TYPES.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)}
                className={`shrink-0 whitespace-nowrap rounded-full border-2 border-[var(--sl-ink)] px-3 py-1.5 text-xs font-bold ${type === id ? 'bg-[var(--sl-ink)] text-[var(--sl-paper)]' : 'bg-[var(--sl-paper)]'}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="sl-card mt-2.5 overflow-hidden lg:mt-4">
            {!results.length ? (
              <Empty title={searched ? 'Aucun concert' : 'Prêt à fouiller'} text={searched ? 'Essaie une autre orthographe, ou la ville du festival (ex. Clisson 2025).' : 'Un artiste, un festival (ex. Hellfest 2025), une tournée ou une ville : tout est dans les archives de setlist.fm.'} />
            ) : (
              <div className="sl-scroll lg:max-h-[520px] lg:overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sl-groove)] bg-[var(--sl-paper-dim)] px-3 py-2">
                  <span className="sl-label">{results.length} concert(s) affiché(s)</span>
                  <button className="sl-btn sl-btn-gold sl-btn-sm sl-m-link max-lg:!py-0" onClick={addAllResults}>Tout ajouter ({results.length})</button>
                </div>
                {results.map((it) => (
                  <PickRow key={it.uid} title={`${it.artist}`} sub={`${fmtDate(it.eventDate)} · ${it.sub}`} date={parseDate(it.eventDate)} place={it.sub} meta={meta(it)} added={has(it.uid)} onClick={() => toggle(it)} />
                ))}
                {more && (
                  <div className="p-3 text-center">
                    <button className="sl-btn sl-btn-line" onClick={() => run(false)} disabled={loading}>
                      {loading ? <Spinner /> : '+'} Charger plus de dates
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'profile' && (
        <div>
          <form onSubmit={(e) => { e.preventDefault(); loadProfile(); }} className="flex gap-2">
            <input className="sl-input min-w-0 flex-1" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Ton pseudo Setlist.fm" />
            <button type="submit" className="sl-btn sl-btn-ink shrink-0 max-lg:!px-3" disabled={profile.loading}>
              {profile.loading ? <Spinner /> : null} {profile.loaded ? 'Recharger' : <><span className="lg:hidden">Charger</span><span className="hidden lg:inline">Charger mes concerts</span></>}
            </button>
          </form>
          {profile.partial && (
            <p className="mt-3 rounded border-l-4 border-[var(--sl-wine)] bg-[var(--sl-paper-dim)] p-3 text-xs">
              ⚠ Setlist.fm a limité le débit : la liste est peut-être incomplète. Utilise « Recharger ».
            </p>
          )}

          {afterForm}

          {profile.loaded && (
            <div className={hideListOnMobile ? 'hidden lg:block' : ''}>
              <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto] gap-2 lg:mt-4 lg:grid-cols-[1fr_auto_auto_auto]">
                <input className="sl-input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Filtrer ${filtered.length}/${profile.pastItems.length} concerts (artiste, lieu, date)`} />
                <div className="flex lg:hidden">
                  <button type="button" className={`sl-btn sl-btn-sm !shadow-none ${showRange || from || to ? 'sl-btn-ink' : 'sl-btn-line'}`} aria-expanded={showRange} onClick={() => setShowRange((v) => !v)}>Période</button>
                </div>
                <input type="date" className={`sl-input min-w-0 lg:w-40 ${showRange ? '' : 'max-lg:hidden'} max-lg:col-span-2`} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Du" />
                <input type="date" className={`sl-input min-w-0 lg:w-40 ${showRange ? '' : 'max-lg:hidden'} max-lg:col-span-2`} value={to} onChange={(e) => setTo(e.target.value)} aria-label="Au" />
                <button className="sl-btn sl-btn-gold sl-m-link max-lg:col-span-2 max-lg:justify-self-end max-lg:!py-0" onClick={addAll} disabled={!filtered.length}>Tout ajouter ({filtered.length})</button>
              </div>
              <p className="sl-label mt-2 hidden lg:block">Astuce : choisis une plage de dates pour ajouter d’un coup tous les concerts d’un festival.</p>
              <div className="sl-card mt-3 overflow-hidden">
                {!filtered.length ? <Empty title="Aucun concert" text="Change les filtres ou recharge le profil." /> : (
                  <div className="sl-scroll lg:max-h-[520px] lg:overflow-y-auto">
                    {filtered.map((it) => (
                      <PickRow key={it.uid} title={it.artist} sub={`${fmtDate(it.eventDate)} · ${it.sub}`} date={parseDate(it.eventDate)} place={it.sub} meta={meta(it)} added={has(it.uid)} onClick={() => toggle(it)} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
