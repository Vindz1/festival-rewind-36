// src/pages/Index.tsx — le Studio, étape par étape : point de départ → choix → ma playlist → résultat.
// Une seule étape ouverte à la fois ; les autres sont rangées comme des pochettes de vinyles empilées (voir StepStack).
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, CalendarClock, Disc3, ListMusic, Plus, RotateCcw, Tent, UserRound } from 'lucide-react';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Frame } from '@/components/vinyl/Ui';
import SourcePast from '@/components/studio/SourcePast';
import SourceFuture from '@/components/studio/SourceFuture';
import Basket from '@/components/studio/Basket';
import Result from '@/components/studio/Result';
import StepStack, { type StackStep } from '@/components/studio/StepStack';
import SidePlaylist from '@/components/studio/SidePlaylist';
import { useAuth } from '@/AuthContext';
import { saveToHistory } from '@/lib/history';
import { checkExportQuota, type ExportQuota } from '@/lib/subscription';
import { toStored, trackExportWithTracks } from '@/lib/playlists';
import { loadStudio, saveStudio } from '@/lib/studioState';
import { DEEP_KEYS, PARTNERS, readDeepLink } from '@/lib/deepLink';
import {
  ItemReport, Profile, StudioItem, Track, Weight,
  LINEUP_MAX, SONGS_CAP, accessFor, artistItem, buildPlaylist, daysOf, downloadFile, loadProfile, toCsv, toText,
} from '@/lib/engine';

const EMPTY_PROFILE: Profile = { username: '', pastItems: [], futureItems: [], loading: false, loaded: false, partial: false };

type SourceId = 'past' | 'profile' | 'upcoming' | 'lineup';

const SOURCES: Record<SourceId, { icon: typeof Disc3; title: string; text: string; panel: string; tag: string; short: string; shortText: string }> = {
  past: { icon: Disc3, title: 'Un concert passé', text: 'Un artiste, une tournée, une ville ou un festival passé (ex. Hellfest 2025) : on reprend la vraie setlist.', panel: 'Trouve tes concerts', tag: 'Setlist exacte', short: 'Concert passé', shortText: 'La vraie setlist jouée' },
  profile: { icon: UserRound, title: 'Mon profil Setlist.fm', text: 'Tous les concerts où tu es allé, et ceux où tu vas aller.', panel: 'Mon profil Setlist.fm', tag: 'Passés & à venir', short: 'Mon profil Setlist.fm', shortText: 'Mes concerts passés et à venir' },
  upcoming: { icon: CalendarClock, title: 'Un concert à venir', text: 'Un groupe ou un artiste : la setlist la plus probable de sa tournée.', panel: 'Choisis l’artiste', tag: 'Setlist probable', short: 'Concert à venir', shortText: 'La setlist probable d’un artiste' },
  lineup: { icon: Tent, title: 'Un festival à venir', text: 'Colle l’affiche : une playlist pour tout le festival, ou une par jour.', panel: 'Colle l’affiche', tag: `Jusqu’à ${LINEUP_MAX} groupes`, short: 'Festival', shortText: `Colle l’affiche, jusqu’à ${LINEUP_MAX} groupes` },
};
const ORDER: SourceId[] = ['past', 'profile', 'upcoming', 'lineup'];

// Toutes les pochettes de la même couleur : l'étape se repère à son numéro, pas à sa teinte
const SLEEVE = { color: 'var(--sl-ink)', fg: 'var(--sl-paper)' };

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

function defaultName(items: StudioItem[]) {
  if (items.length === 1) return items[0].origin === 'past' ? `${items[0].artist} Live` : `${items[0].artist} — Setlive`;
  return items.every((i) => i.origin === 'past') ? 'Mes concerts' : 'Ma playlist Setlive';
}

export default function Index() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  // Lien d'entrée d'un site partenaire (ex. SkullsTV) : la sélection arrive pré-remplie (voir deepLink.ts)
  const deep = useRef(readDeepLink(params)).current;
  const deepItems: StudioItem[] | null = deep?.kind === 'artist'
    ? [artistItem(deep.name, undefined, undefined, 'future')]
    : deep?.kind === 'lineup'
      ? deep.entries.map((e) => ({ ...artistItem(e.name, undefined, undefined, 'future'), ...(e.day ? { day: e.day } : {}) }))
      : null;
  const partner = deep?.from ? PARTNERS[deep.from] : undefined;
  // Grosses affiches : on laisse le visiteur lancer la génération (plusieurs minutes)
  const autoGenerate = !!deepItems && deepItems.length <= 12;

  // Sélection et dernier résultat retrouvés après un passage par « Se connecter » (voir studioState.ts)
  const saved = useRef(deep ? {} as ReturnType<typeof loadStudio> : loadStudio()).current;
  const [items, setItems] = useState<StudioItem[]>(deepItems ?? saved.items ?? []);
  const [name, setName] = useState(deep?.kind === 'lineup' ? deep.name ?? '' : saved.name ?? '');
  // Un seul groupe arrivé par lien : sa setlist entière (jusqu'à 20 titres) ; une petite affiche : 10 titres par groupe
  const [topCount, setTopCount] = useState(deepItems ? (deepItems.length === 1 ? SONGS_CAP : deepItems.length <= 5 ? 10 : 3) : saved.topCount ?? 3); // 3 titres par groupe par défaut : une grosse affiche reste lisible (et sous les 500 titres de TuneMyMusic jusqu’à 166 groupes)
  const [preferLive, setPreferLive] = useState(saved.preferLive ?? true); // activé par défaut : on cherche les versions live
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState<{ tracks: Track[]; report: ItemReport[]; name: string } | null>(saved.result ?? null);
  const [copied, setCopied] = useState(false);
  // Affiche découpée par jours : jour affiché et exporté (null = toute l'affiche)
  const [day, setDay] = useState<string | null>(null);
  const [quota, setQuota] = useState<ExportQuota | null>(null);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  // Téléphone : profil Setlist.fm en deux onglets (passés / à venir)
  const [profileTab, setProfileTab] = useState<'past' | 'next'>('past');

  // ----- étapes -----
  // Lien « /?tab=future » (anciennes adresses festival, widget à partager) : on ouvre directement l'affiche à coller
  const fromFestivalLink = params.get('tab') === 'future';
  const backFromLogin = params.get('voir') === 'resultat';
  const deepSource: SourceId | null = deep ? ({ artist: 'upcoming', lineup: 'lineup', concert: 'past' } as const)[deep.kind] : null;
  const [source, setSource] = useState<SourceId | null>(deepSource ?? (fromFestivalLink ? 'lineup' : null));
  const [step, setStep] = useState(() => (deep ? (deep.kind === 'concert' ? 1 : 2) : backFromLogin ? (saved.result ? 3 : 2) : fromFestivalLink ? 1 : 0));

  useEffect(() => { saveStudio({ items, name, topCount, preferLive, result }); }, [items, name, topCount, preferLive, result]);

  // Les paramètres d'adresse ne servent qu'à l'arrivée
  useEffect(() => {
    if (!fromFestivalLink && !backFromLogin && !deep) return;
    const next = new URLSearchParams(params);
    next.delete('voir');
    next.delete('tab');
    DEEP_KEYS.forEach((k) => next.delete(k));
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // En changeant d'étape, on remonte en haut de la pile si on l'avait quittée (longues listes sur mobile)
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    const el = document.getElementById('studio');
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [step]);

  useEffect(() => {
    if (!user) { setQuota(null); return; }
    checkExportQuota(user.id).then(setQuota).catch(() => setQuota(null));
  }, [user]);

  // ----- sélection -----
  const has = (uid: string) => items.some((i) => i.uid === uid);
  const add = (list: StudioItem[]) => {
    const seen = new Set(items.map((i) => i.uid));
    const fresh = list.filter((i) => (seen.has(i.uid) ? false : seen.add(i.uid)));
    if (!fresh.length) return;
    setItems((prev) => [...prev, ...fresh.filter((f) => !prev.some((p) => p.uid === f.uid))]);
    toast.success(fresh.length > 1 ? `${fresh.length} éléments ajoutés` : `${fresh[0].artist} ajouté à ta playlist`, { duration: 1800 });
  };
  const remove = (uid: string) => setItems((prev) => prev.filter((i) => i.uid !== uid));
  const setWeight = (uid: string, w: Weight) =>
    setItems((prev) => prev.map((i) => (i.uid === uid ? { ...i, weight: w } : i)));
  const move = (i: number, dir: -1 | 1) =>
    setItems((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const pickSource = (id: SourceId) => { setSource(id); setStep(1); };

  const restart = () => {
    const prev = { items, name, result };
    setItems([]); setName(''); setResult(null); setDay(null); setSource(null); setStep(0);
    toast('Nouvelle playlist : on repart de zéro.', {
      action: { label: 'Annuler', onClick: () => { setItems(prev.items); setName(prev.name); setResult(prev.result); setStep(prev.result ? 3 : 2); } },
    });
  };

  // ----- profil Setlist.fm -----
  const onLoadProfile = async (username: string) => {
    setProfile((p) => ({ ...p, username, loading: true }));
    try {
      const d = await loadProfile(username, user?.id);
      setProfile({ username, ...d, loading: false, loaded: true });
      toast.success(`${d.pastItems.length} concerts passés, ${d.futureItems.length} à venir`);
    } catch (e: any) {
      setProfile((p) => ({ ...p, loading: false }));
      toast.error(e.status === 404 ? 'Profil Setlist.fm introuvable' : 'Impossible de charger le profil, réessaie');
    }
  };

  // ----- génération -----
  const generate = async () => {
    if (!items.length) return toast.error('Ajoute au moins un concert ou un artiste');
    setBusy(true);
    setResult(null);
    setDay(null);
    try {
      const { tracks, report } = await buildPlaylist(items, { topCount }, setProgress);
      if (!tracks.length) throw new Error('Aucun morceau trouvé pour cette sélection.');
      const finalName = name.trim() || defaultName(items);
      setResult({ tracks, report, name: finalName });
      if (user) {
        saveToHistory({
          userId: user.id,
          playlistName: finalName,
          tracks,
          live: preferLive,
          sourceType: items.every((i) => i.origin === 'past') ? 'concert' : 'upcoming',
          platform: 'csv',
        });
      }
      toast.success(`${tracks.length} morceaux prêts !`);
      setStep(3);
    } catch (e: any) {
      toast.error(e.message || 'Erreur de génération');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  // Arrivée par un lien d'artiste (ou une petite affiche) : on génère tout de suite
  const autoDone = useRef(false);
  useEffect(() => {
    if (!autoGenerate || autoDone.current) return;
    autoDone.current = true;
    // une fois prête, la playlist vient sous les yeux (le bandeau d'accueil occupe le haut de l'écran sur mobile)
    generate().then(() => document.querySelector('[aria-current="step"]')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- droits : anonyme / gratuit / Premium (règles dans engine.ts → accessFor) -----
  // Une playlist par jour : la vue (affichage, copie, fichiers) se limite au jour choisi
  const resultDays = result ? daysOf(result.tracks) : [];
  const activeDay = resultDays.length > 1 && day && resultDays.includes(day) ? day : null;
  const view = result && activeDay
    ? { ...result, name: `${result.name} · ${activeDay}`, tracks: result.tracks.filter((t) => t.day === activeDay) }
    : result;
  const access = accessFor(user, quota, view?.tracks.length ?? 0);
  const loginUrl = `/auth?next=${encodeURIComponent('/?voir=resultat')}`;
  const unlock = () => navigate(user ? '/subscription' : loginUrl);

  // ----- export : « Copier » = connecté + quota (consomme 1 export) ; .txt/.csv = Premium -----
  const onExport = async (kind: 'copy' | 'txt' | 'csv') => {
    if (!view) return;
    const slug = view.name.replace(/[^a-z0-9]/gi, '_');

    if (kind === 'txt' || kind === 'csv') {
      if (!access.canFiles) {
        toast.error('Le téléchargement de fichiers est réservé aux membres Premium.', { action: { label: 'Voir Premium', onClick: () => navigate('/subscription') } });
        return;
      }
      return kind === 'txt'
        ? downloadFile(`${slug}.txt`, toText(view.tracks, preferLive), 'text/plain')
        : downloadFile(`${slug}.csv`, toCsv(view.tracks, preferLive), 'text/csv');
    }

    if (!user) { toast.error('Connecte-toi pour copier la liste'); navigate(loginUrl); return; }
    if (!access.canCopy) {
      toast.error('Quota épuisé : 2 exports par an en version gratuite.', { duration: 5000, action: { label: 'Passer Premium', onClick: () => navigate('/subscription') } });
      return;
    }
    try {
      await navigator.clipboard.writeText(toText(view.tracks, preferLive));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      // On garde la liste exportée : elle pourra être rouverte depuis « Back in Time »
      const ok = await trackExportWithTracks(user.id, view.name, toStored(view.tracks, preferLive) ?? []);
      if (ok && quota && !quota.isPremium) {
        const remaining = Math.max(0, quota.remaining - 1);
        setQuota({ ...quota, remaining, used: quota.used + 1, canExport: remaining > 0 });
        toast.success(`Liste copiée ! ${remaining} export(s) restant(s)`);
      } else toast.success('Liste copiée !');
    } catch { toast.error('Impossible de copier la liste'); }
  };

  const quotaText =
    access.tier === 'anon' ? 'Non connecté : seuls les 3 premiers titres sont visibles. Connecte-toi pour voir et copier la liste.'
    : access.tier === 'premium' ? 'Premium : copie illimitée, .txt et .csv inclus.'
    : access.canCopy ? `${quota?.remaining ?? 0}/2 exports restants (année glissante). Le téléchargement .txt/.csv est réservé à Premium.`
    : 'Quota épuisé (2 exports par an en gratuit) : passe Premium pour voir et exporter toute la liste.';

  // ----- contenu des volets -----
  const sourceProps = { onAdd: add, onRemove: remove, has, profile };
  const continueBtn = (
    <button className="sl-btn sl-btn-gold" onClick={() => setStep(2)} disabled={!items.length} data-testid="continue">
      Continuer{items.length ? ` (${items.length})` : ''} <ArrowRight className="h-3.5 w-3.5" />
    </button>
  );

  // Téléphone : bouton principal collé au-dessus du menu (l'affiche de festival a le sien)
  const mobileContinue = (
    <div className="sl-dock sl-noprint lg:hidden" data-testid="mobile-bar">
      <button className="sl-btn sl-btn-gold sl-dock-main" onClick={() => setStep(2)} disabled={!items.length} data-testid="continue">
        Voir ma playlist{items.length ? ` (${items.length})` : ''} <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
  const profileTabs = profile.loaded ? (
    <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-full border-[2.5px] border-[var(--sl-ink)] bg-[var(--sl-paper)] lg:hidden" data-testid="profile-tabs">
      {([['past', `Passés · ${profile.pastItems.length}`], ['next', `À venir · ${profile.futureItems.length}`]] as const).map(([id, label]) => (
        <button key={id} type="button" aria-pressed={profileTab === id} onClick={() => setProfileTab(id)}
          className={`py-2 text-xs font-extrabold ${profileTab === id ? 'bg-[var(--sl-ink)] text-[var(--sl-paper)]' : ''}`}>{label}</button>
      ))}
    </div>
  ) : null;

  const steps: StackStep[] = [
    {
      key: 'depart',
      title: 'Point de départ',
      short: 'Départ',
      summary: source ? SOURCES[source].title : 'À choisir',
      ...SLEEVE,
      reachable: true,
      actions: items.length > 0 ? (
        <button className="sl-btn sl-btn-line sl-btn-sm" onClick={() => setStep(2)}>Ma playlist ({items.length}) <ArrowRight className="h-3 w-3" /></button>
      ) : undefined,
      content: (
        <div className="mx-auto max-w-3xl">
          <div className="mb-3.5 lg:hidden">
            <h2 className="sl-mh text-[23px] leading-tight">D’où vient ta playlist ?</h2>
            <p className="mt-1 text-[13px] text-[var(--sl-muted)]">Tu pourras ensuite mélanger plusieurs sources.</p>
          </div>
          <p className="mb-5 hidden text-sm text-[var(--sl-muted)] lg:block">D’où vient ta playlist ? Tu pourras en ajouter d’autres ensuite et tout mélanger.</p>
          <div className="grid grid-cols-2 gap-3 min-[700px]:max-lg:grid-cols-4">
            {ORDER.map((id) => {
              const s = SOURCES[id];
              const Icon = s.icon;
              const on = source === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => pickSource(id)}
                  data-testid={`source-${id}`}
                  aria-pressed={on}
                  className={`group flex min-h-[172px] flex-col items-start gap-2.5 lg:min-h-0 lg:flex-row lg:gap-4 ${id === 'profile' ? 'max-lg:order-last' : ''} rounded-2xl border-[2.5px] border-[var(--sl-ink)] p-3.5 text-left shadow-[4px_4px_0_var(--sl-ink)] transition-[transform,box-shadow,background] duration-100 hover:-translate-x-px hover:-translate-y-px hover:shadow-[5px_5px_0_var(--sl-ink)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_var(--sl-ink)] lg:p-5 ${on ? 'bg-[var(--sl-gold)]' : 'bg-[var(--sl-paper)]'}`}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--sl-ink)] text-[var(--sl-gold-bright)] transition-transform group-hover:rotate-45">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[17px] font-black leading-tight lg:hidden">{s.short}</span>
                    <span className={`mt-1.5 block text-xs leading-snug lg:hidden ${on ? 'text-[var(--sl-ink)]/80' : 'text-[var(--sl-muted)]'}`}>{s.shortText}</span>
                    <span className="sl-display hidden text-2xl lg:block">{s.title}</span>
                    <span className={`mt-1.5 hidden text-xs leading-relaxed lg:block ${on ? 'text-[var(--sl-ink)]/80' : 'text-[var(--sl-muted)]'}`}>{s.text}</span>
                    <span className={`mt-2 hidden rounded-full border-2 border-[var(--sl-ink)] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] lg:inline-block ${on ? 'bg-[var(--sl-paper)]' : 'bg-[var(--sl-gold)]'}`}>{s.tag}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-center text-[11px] text-[var(--sl-muted)] lg:hidden">
            Setlists : <a href="https://www.setlist.fm" target="_blank" rel="noopener noreferrer" className="underline">setlist.fm</a>
          </p>
        </div>
      ),
    },
    {
      key: 'choix',
      title: source ? SOURCES[source].panel : 'Choisir',
      short: 'Choix',
      summary: items.length ? `${items.length} sélectionné${items.length > 1 ? 's' : ''}` : undefined,
      ...SLEEVE,
      reachable: !!source,
      actions: <span className="hidden lg:inline-flex">{continueBtn}</span>,
      content: (
        <div className="mx-auto max-w-3xl">
          <div className="min-[700px]:max-lg:grid min-[700px]:max-lg:grid-cols-2 min-[700px]:max-lg:gap-4">
          <div className="min-w-0">
          <div className={source === 'past' ? '' : 'hidden'}>
            <SourcePast {...sourceProps} mode="search" onLoadProfile={onLoadProfile} initialQuery={deep?.kind === 'concert' ? deep.query : undefined} />
          </div>
          <div className={source === 'profile' ? '' : 'hidden'}>
            <SourcePast {...sourceProps} mode="profile" onLoadProfile={onLoadProfile} afterForm={profileTabs} hideListOnMobile={profileTab === 'next'} />
            <div className={`mt-3 lg:mt-6 ${profileTab === 'next' ? '' : 'hidden lg:block'}`}>
              <SourceFuture {...sourceProps} mode="profile" />
              {profile.loaded && !profile.futureItems.length && <p className="py-6 text-center text-sm text-[var(--sl-muted)] lg:hidden">Aucun concert à venir sur ton profil.</p>}
            </div>
          </div>
          <div className={source === 'upcoming' ? '' : 'hidden'}>
            <SourceFuture {...sourceProps} mode="one" />
          </div>
          <div className={source === 'lineup' ? '' : 'hidden'}>
            {/* une affiche collée est un tout : on passe directement à « Ma playlist » */}
            <SourceFuture {...sourceProps} mode="lineup" onAdd={(l) => { add(l); setStep(2); }} />
          </div>
          </div>
          <SidePlaylist items={items} onRemove={remove} />
          </div>
          {source !== 'lineup' && mobileContinue}
          <div className="sl-dock-space lg:hidden" />
          <div className="mt-8 hidden items-center justify-between gap-3 border-t border-[var(--sl-groove)] pt-5 lg:flex">
            <button className="sl-btn sl-btn-line" onClick={() => setStep(0)}><ArrowLeft className="h-3.5 w-3.5" /> Autre point de départ</button>
            {continueBtn}
          </div>
        </div>
      ),
    },
    {
      key: 'playlist',
      title: 'Ma playlist',
      short: 'Playlist',
      summary: plural(items.length, 'élément'),
      ...SLEEVE,
      reachable: true,
      actions: <button className="sl-btn sl-btn-line sl-btn-sm" onClick={() => setStep(source ? 1 : 0)}><Plus className="h-3 w-3" /> Ajouter des concerts</button>,
      content: (
        <div className="mx-auto max-w-3xl">
          <Basket
            bare
            items={items} name={name} setName={setName}
            topCount={topCount} setTopCount={setTopCount}
            preferLive={preferLive} setPreferLive={setPreferLive}
            onMove={move} onRemove={remove} onWeight={setWeight} onClear={() => setItems([])}
            onGenerate={generate} busy={busy} progress={progress}
            onBrowse={() => setStep(source ? 1 : 0)}
          />
          {!items.length && (
            <div className="mt-4 text-center">
              <button className="sl-btn sl-btn-gold" onClick={() => setStep(source ? 1 : 0)}><Plus className="h-3.5 w-3.5" /> Ajouter des concerts</button>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'resultat',
      title: 'Résultat',
      short: 'Résultat',
      summary: result ? plural(result.tracks.length, 'titre') : 'À générer',
      ...SLEEVE,
      reachable: !!result,
      actions: <button className="sl-btn sl-btn-line sl-btn-sm" onClick={restart}><RotateCcw className="h-3 w-3" /> Nouvelle playlist</button>,
      content: result && view ? (
        <div>
          <Result
            bare
            name={view.name} tracks={view.tracks} report={result.report}
            days={resultDays.length > 1 ? resultDays.map((d) => ({ label: d, count: result.tracks.filter((t) => t.day === d).length })) : []}
            total={result.tracks.length} day={activeDay} onDay={setDay}
            preferLive={preferLive} copied={copied} quotaText={quotaText}
            access={access} onUnlock={unlock}
            onRemoveTrack={(t) => setResult((r) => (r ? { ...r, tracks: r.tracks.filter((x) => x !== t) } : r))}
            onExport={onExport}
          />
          <div className="sl-dock sl-noprint flex flex-wrap justify-between gap-3 lg:mt-6 lg:border-t lg:border-[var(--sl-groove)] lg:pt-5">
            <button className="sl-btn sl-btn-line sl-dock-side" onClick={() => setStep(2)}><ArrowLeft className="h-3.5 w-3.5" /> <span>Modifier<span className="hidden lg:inline"> la sélection</span></span></button>
            <button className="sl-btn sl-btn-ink sl-dock-main" onClick={restart}><RotateCcw className="h-3.5 w-3.5" /> Nouvelle playlist</button>
          </div>
          <div className="sl-dock-space lg:hidden" />
        </div>
      ) : null,
    },
  ];

  return (
    <div className="sl-page">
      <Header
        onStudio={() => setStep(0)}
        mobileRight={(
          <button className="sl-btn sl-btn-sm sl-btn-line !rounded-full" onClick={() => setStep(2)} data-testid="header-playlist">
            <ListMusic className="h-3.5 w-3.5" /> Ma playlist · {items.length}
          </button>
        )}
      />
      <Frame
        noMobileTitle
        compact
        kicker="Concerts & festivals → playlists"
        title="Studio"
        hero={<p className="mt-3 max-w-xl text-sm text-[var(--sl-muted)]">Choisis tes concerts, Setlive retrouve les titres joués, tu les envoies vers Spotify, Deezer ou Apple Music.</p>}
      >
        {partner && deep && (
          <div className="mb-3 rounded-2xl border-[2.5px] border-[var(--sl-ink)] bg-[var(--sl-gold)] p-3 shadow-[4px_4px_0_var(--sl-ink)] lg:mb-5 lg:p-4" data-testid="partner-banner">
            <p className="sl-display text-[15px] leading-tight lg:text-xl">
              {deep.kind === 'artist' ? `${deep.name} : sa setlist de concert, en playlist`
                : deep.kind === 'lineup' ? `${deep.name || 'Ton affiche'} : ${plural(deep.entries.length, 'groupe')} prêts`
                : `À la recherche de « ${deep.query} »`}
            </p>
            <p className="mt-1 text-xs leading-snug lg:hidden">
              Depuis {partner.name} : les titres joués en concert, à envoyer vers Apple Music, Spotify ou Deezer.
            </p>
            <p className="mt-1.5 hidden text-sm text-[var(--sl-ink)]/80 lg:block">
              Tu arrives de {partner.name}. Setlive retrouve les morceaux que les groupes jouent vraiment en concert
              {deep.kind === 'concert' ? ' (la setlist exacte du concert choisi)' : ' (la setlist la plus probable de leur tournée)'}, et en fait une playlist
              à envoyer vers Spotify, Deezer ou Apple Music.
              {deep.kind === 'concert' ? ' Choisis le concert ci-dessous, puis « Continuer ».'
                : autoGenerate ? ' La playlist se prépare ci-dessous.' : ' Vérifie la liste, puis touche « Générer la playlist ».'}
            </p>
            <a className="sl-mono mt-1.5 inline-block text-[11px] uppercase tracking-widest underline lg:mt-2" href={partner.url}>← Retour à {partner.name}</a>
          </div>
        )}
        <StepStack steps={steps} active={step} onGo={setStep} />
      </Frame>

      <Footer />
    </div>
  );
}
