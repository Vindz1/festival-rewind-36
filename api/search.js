// api/search.js — moteur Setlist.fm unifié (Vercel serverless)
// Actions :
//   ?q=…&type=all|artistName|tourName|cityName|venueName&p=1   → recherche de concerts (« Hellfest 2025 » : l'année filtre)
//   ?action=user&username=…                           → concerts d'un profil (pagination par lots)
//   ?action=songs&setlistId=…                         → détail d'une setlist
//   ?action=artists&q=…                               → autocomplétion d'artistes (mbid)
//   ?action=average&artist=…[&mbid=…][&year=…][&fast=1] → setlist moyenne récente d'un artiste (fast : 1 à 2 appels au lieu de 2 à 4, pour les grosses affiches)
//   POST ?action=cache  {artists:[…]}                 → setlists moyennes déjà connues dans la mémoire partagée (une seule requête pour toute une affiche)
//
// Mémoire partagée (table Supabase « setlist_cache », lisible uniquement ici avec la clé de service) :
// chaque groupe n'est calculé qu'une fois pour TOUS les visiteurs → on ménage le quota Setlist.fm (≈ 1 440 appels par jour).
// Si Supabase n'est pas configuré, tout fonctionne comme avant (sans mémoire partagée).
import { createClient } from '@supabase/supabase-js';

const API = 'https://api.setlist.fm/rest/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DAY = 24 * 3600 * 1000;
const toArray = (v) => (Array.isArray(v) ? v : v ? [v] : []);
// Ligatures que la décomposition Unicode ne simplifie pas : « Ætheria » = « Aetheria » (même règle que src/lib/engine.ts)
const LIGATURES = { æ: 'ae', œ: 'oe', ø: 'o', ß: 'ss', ð: 'd', þ: 'th', ł: 'l', đ: 'd' };
const norm = (s = '') =>
  String(s).toLowerCase().replace(/[æœøßðþłđ]/g, (c) => LIGATURES[c]).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s]/g, '').replace(/\s+/g, ' ');

function parseDate(d) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(d || '');
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date(0);
}

// Sur setlist.fm, un festival n'existe pas sous son nom : ses concerts sont rangés par SCÈNE, dans la VILLE du festival
// (ex. Hellfest = « Mainstage 01 », « Valley Stage »… à Clisson). On relie donc les festivals connus à leur ville.
const FESTIVALS = {
  hellfest: ['Clisson', 'FR'], 'hellfest open air': ['Clisson', 'FR'],
  wacken: ['Wacken', 'DE'], 'wacken open air': ['Wacken', 'DE'],
  graspop: ['Dessel', 'BE'], 'graspop metal meeting': ['Dessel', 'BE'],
  download: ['Castle Donington', 'GB'], 'download festival': ['Castle Donington', 'GB'],
  'rock am ring': ['Nürburg', 'DE'],
  motocultor: ['Saint-Nolff', 'FR'],
  werchter: ['Werchter', 'BE'], 'rock werchter': ['Werchter', 'BE'],
  'rock en seine': ['Saint-Cloud', 'FR'],
};

// « Hellfest 2025 » → { term: 'Hellfest', year: '2025' } ; « 2025 » seul reste un terme
function parseQuery(raw) {
  const s = String(raw || '').trim();
  const m = /^(.*?)[\s,]*((?:19|20)\d{2})$/.exec(s);
  return m && m[1].trim() ? { term: m[1].trim(), year: m[2] } : { term: s, year: '' };
}

// ---------- mémoire partagée ----------
let _db;
function getDb() {
  if (_db !== undefined) return _db;
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  _db = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return _db;
}
// Frais : 30 jours si on a trouvé des titres, 3 jours si le groupe est inconnu de Setlist.fm (on réessaiera plus tard)
// Les réponses vides enregistrées avant le correctif des homonymes / ligatures (H2O, Nebula, Ætheria…) sont recalculées.
const EMPTY_VALID_SINCE = Date.parse('2026-11-27T00:00:00+01:00');
const isFresh = (row) => {
  const at = new Date(row.updated_at).getTime();
  const full = row.based_on > 0 && toArray(row.songs).length;
  if (!full && at < EMPTY_VALID_SINCE) return false;
  return Date.now() - at < (full ? 30 * DAY : 3 * DAY);
};
const toAverage = (row) => ({ artist: row.artist_name, mbid: row.mbid, basedOn: row.based_on, songs: toArray(row.songs) });

async function cacheRead(keys) {
  const db = getDb();
  if (!db || !keys.length) return [];
  try {
    const { data, error } = await db.from('setlist_cache').select('*').in('artist_key', keys);
    return error ? [] : data || [];
  } catch {
    return [];
  }
}

async function cacheWrite(name, mbidIn, data) {
  const db = getDb();
  if (!db) return;
  const keys = new Set([`name:${norm(name)}`]);
  if (data.mbid) keys.add(`mbid:${data.mbid}`);
  if (mbidIn) keys.add(`mbid:${mbidIn}`);
  const row = { artist_name: data.artist || name, mbid: data.mbid || null, songs: data.songs || [], based_on: data.basedOn || 0, updated_at: new Date().toISOString() };
  try {
    await db.from('setlist_cache').upsert([...keys].map((artist_key) => ({ ...row, artist_key })), { onConflict: 'artist_key' });
  } catch {
    /* la mémoire partagée est un bonus : on ne fait jamais échouer la recherche pour elle */
  }
}

// Appel Setlist.fm avec reprise automatique sur 429 (rate limit)
async function sfm(path, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(API + path, {
      headers: { 'x-api-key': process.env.SETLIST_FM_API_KEY, Accept: 'application/json', 'Accept-Language': 'fr' },
    });
    if (res.status === 429 && attempt < retries) {
      await sleep(700 * 2 ** attempt);
      continue;
    }
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = new Error(`setlist.fm ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }
  return null;
}

// Lignes de setlist qui ne sont pas des morceaux (« Intro », « Drum Solo », « Duo Orgue/Guitare »…) — même règle que le site
const INSTRUMENT = String.raw`(?:drums?|batterie|guitars?|guitares?|bass|basse|keyboards?|keys|claviers?|piano|organ|orgue|synth|percussions?|violin|violon)`;
const NOT_A_SONG = new RegExp(
  String.raw`^(?:intro|outro|interlude|intermission|jam|solo|encore|soundcheck|improv(?:isation)?|` +
    String.raw`${INSTRUMENT}(?:\s*(?:/|&|and|et|\+)\s*${INSTRUMENT})*\s+(?:solo|duo|jam|battle)|` +
    String.raw`(?:solo|duo|jam)\s+(?:de\s+|of\s+)?${INSTRUMENT}(?:\s*(?:/|&|and|et|\+)\s*${INSTRUMENT})*)$`,
  'i'
);
const isNotASong = (name) => NOT_A_SONG.test(String(name).trim().replace(/\s+/g, ' '));

function songsOf(setlist, artistName) {
  const out = [];
  for (const set of toArray(setlist?.sets?.set)) {
    for (const so of toArray(set.song)) {
      const name = (so?.name || '').trim();
      if (!name || so.tape || /unknown/i.test(name) || isNotASong(name)) continue;
      // Reprise : auteur d'origine, sauf mentions génériques « [traditional] », « [unknown] »… → l'interprète
      const cover = String(so.cover?.name || '').trim();
      out.push({ name, artist: cover && !/^\[.*\]$/.test(cover) ? cover : artistName });
    }
  }
  return out;
}

// Nom comparé sans « The » initial ni « & »/« and » : « Hives » = « The Hives », « Myles Kennedy & … » = « … and … »
const loose = (s) => norm(s).replace(/^the /, '').replace(/ and /g, ' ').replace(/\s+/g, ' ').trim();

// On n'accepte QUE le même nom : sinon « Temple » donnerait « Acid Mothers Temple », « Years » un autre groupe…
// Un nom introuvable renvoie null : le site passe alors aux top titres iTunes (ou signale « aucun titre »).
async function resolveArtist(name, mbid) {
  return (await artistCandidates(name, mbid))[0] || null;
}

// Tous les artistes portant exactement ce nom (homonymes compris : il existe plusieurs « H2O », « Nebula »…), le plus pertinent d'abord
async function artistCandidates(name, mbid) {
  if (mbid) return [{ mbid, name }];
  const d = await sfm(`/search/artists?artistName=${encodeURIComponent(name)}&sort=relevance&p=1`);
  const list = toArray(d?.artist);
  const exact = list.filter((a) => norm(a.name) === norm(name));
  const near = list.filter((a) => !exact.includes(a) && loose(a.name) === loose(name));
  return [...exact, ...near].map((a) => ({ mbid: a.mbid, name: a.name }));
}

// Setlist moyenne : titres présents dans ≥ 40 % des derniers concerts, classés par position moyenne
// Mode rapide (grosses affiches) : sans identifiant, UN SEUL appel (concerts portant exactement ce nom) au lieu de deux,
// et on s'arrête dès 12 setlists exploitables. Le quota Setlist.fm (≈ 1 400 appels par jour) est ainsi ménagé.
async function averageSetlist(name, mbidIn, year, fast = false) {
  let artist = null;
  let firstBatch = null;
  if (!mbidIn && fast) {
    const d = await sfm(`/search/setlists?artistName=${encodeURIComponent(name)}&p=1`);
    const same = toArray(d?.setlist).filter((sl) => sl.artist?.mbid && loose(sl.artist.name) === loose(name));
    if (same.length) {
      // plusieurs artistes homonymes ? on garde celui qui a le plus de concerts dans cette page
      const byMbid = new Map();
      same.forEach((sl) => byMbid.set(sl.artist.mbid, (byMbid.get(sl.artist.mbid) || 0) + 1));
      const best = [...byMbid.entries()].sort((a, b) => b[1] - a[1])[0][0];
      firstBatch = same.filter((sl) => sl.artist.mbid === best);
      artist = { mbid: best, name: firstBatch[0].artist.name };
    }
  }
  const target = fast ? 12 : 40;
  let lists = [];
  if (artist) lists = await collectSetlists(artist, firstBatch, target);
  // Homonymes : si le premier « H2O » trouvé n'a aucun concert exploitable, on essaie les suivants (3 au plus)
  if (!lists.length) {
    const tried = new Set(artist ? [artist.mbid] : []);
    const others = (await artistCandidates(name, mbidIn)).filter((a) => !tried.has(a.mbid)).slice(0, 3);
    for (const cand of others) {
      const got = await collectSetlists(cand, null, target);
      if (got.length) { artist = cand; lists = got; break; }
      if (!artist) artist = cand;
    }
  }
  if (!artist) return { artist: name, mbid: null, basedOn: 0, songs: [] };
  return summarize(artist, lists, year);
}

async function collectSetlists(artist, firstBatch, target) {
  const seenIds = new Set();
  const lists = [];
  for (let p = 1; p <= 3; p++) {
    let d = null;
    let batch;
    if (p === 1 && firstBatch) batch = firstBatch;
    else {
      d = await sfm(`/artist/${artist.mbid}/setlists?p=${p}`);
      batch = toArray(d?.setlist);
    }
    if (!batch.length) break;
    for (const sl of batch) {
      if (sl.id && seenIds.has(sl.id)) continue;
      if (sl.id) seenIds.add(sl.id);
      const songs = songsOf(sl, artist.name);
      if (songs.length >= 6) lists.push({ year: (sl.eventDate || '').slice(-4), songs });
    }
    if (lists.length >= target || (d && p * (d.itemsPerPage || 20) >= (d.total || 0))) break;
    await sleep(250);
  }
  return lists;
}

function summarize(artist, listsIn, year) {
  let lists = listsIn;
  if (year) {
    const inYear = lists.filter((l) => l.year === String(year));
    if (inYear.length >= 4) lists = inYear;
  }
  lists = lists.slice(0, 40);
  const n = lists.length;
  if (!n) return { artist: artist.name, mbid: artist.mbid, basedOn: 0, songs: [] };

  const stats = new Map();
  for (const { songs } of lists) {
    const seen = new Set();
    songs.forEach((s, i) => {
      const k = `${norm(s.name)}|${norm(s.artist)}`;
      if (seen.has(k)) return;
      seen.add(k);
      const st = stats.get(k) || { name: s.name, artist: s.artist, count: 0, pos: 0 };
      st.count += 1;
      st.pos += i / Math.max(1, songs.length - 1);
      stats.set(k, st);
    });
  }
  let arr = [...stats.values()].map((s) => ({ ...s, ratio: s.count / n, avgPos: s.pos / s.count }));
  let kept = arr.filter((s) => s.ratio >= 0.4);
  if (kept.length < 8) kept = [...arr].sort((a, b) => b.count - a.count).slice(0, 12);
  kept = kept.sort((a, b) => a.avgPos - b.avgPos).slice(0, 25);
  return {
    artist: artist.name,
    mbid: artist.mbid,
    basedOn: n,
    songs: kept.map((s) => ({ name: s.name, artist: s.artist, ratio: +s.ratio.toFixed(2) })),
  };
}

// Concerts d'un profil : page 1 puis le reste par lots de 4 en parallèle
async function attended(username) {
  const first = await sfm(`/user/${encodeURIComponent(username)}/attended?p=1`);
  if (!first) return null;
  const total = first.total || 0;
  const perPage = first.itemsPerPage || 20;
  const pages = Math.max(1, Math.ceil(total / perPage));
  let results = [...toArray(first.setlist)];
  let partial = false;
  for (let start = 2; start <= pages; start += 4) {
    const batch = [];
    for (let p = start; p < start + 4 && p <= pages; p++) batch.push(p);
    const got = await Promise.all(
      batch.map((p) =>
        sfm(`/user/${encodeURIComponent(username)}/attended?p=${p}`)
          .then((d) => toArray(d?.setlist))
          .catch(() => {
            partial = true;
            return [];
          })
      )
    );
    got.forEach((g) => (results = results.concat(g)));
    if (start + 4 <= pages) await sleep(250);
  }
  return { results, total, partial };
}

export default async function handler(req, res) {
  if (!process.env.SETLIST_FM_API_KEY) {
    return res.status(500).json({ error: 'SETLIST_FM_API_KEY manquante côté serveur', results: [] });
  }
  const { q, action, username, setlistId, artist, mbid, year, type, p, fast } = req.query;

  try {
    // --- Mémoire partagée : tout ce qui est déjà connu pour une affiche, en UNE requête ---
    if (action === 'cache' && req.method === 'POST') {
      const names = toArray(req.body?.artists).filter((n) => typeof n === 'string' && n.trim()).slice(0, 350); // = LINEUP_MAX côté site
      const rows = await cacheRead([...new Set(names.map((n) => `name:${norm(n)}`))]);
      const byKey = new Map(rows.filter(isFresh).map((r) => [r.artist_key, r]));
      const hits = {};
      names.forEach((n) => {
        const row = byKey.get(`name:${norm(n)}`);
        if (row) hits[n] = toAverage(row);
      });
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ hits });
    }

    // --- Recherche de concerts ---
    if (q && !action) {
      const page = Math.max(1, parseInt(p, 10) || 1);
      const searchType = ['artistName', 'cityName', 'tourName', 'venueName', 'all'].includes(type) ? type : 'all';
      // « Gojira @ Hellfest 2025 » : un groupe à un festival précis (liens de la Riffothèque)
      const at = /^(.+?)\s*@\s*(.+)$/.exec(String(q));
      const { term, year } = parseQuery(at ? at[2] : q);
      const fest = FESTIVALS[norm(term)];
      const atArtist = at ? at[1].trim() : '';

      // Une recherche Setlist.fm ; « aucun résultat » (404) = liste vide ; seule une limite de débit remonte en erreur
      const run = async (params) => {
        const qs = new URLSearchParams({ ...params, ...(year ? { year } : {}), p: String(page) });
        try {
          const d = await sfm(`/search/setlists?${qs}`);
          return { list: toArray(d?.setlist), total: d?.total || 0, perPage: d?.itemsPerPage || 20 };
        } catch (e) {
          if (e.status === 429) throw e;
          return { list: [], total: 0, perPage: 20 };
        }
      };
      const festival = () => run({ cityName: fest[0], countryCode: fest[1] });

      let parts = [];
      if (atArtist) {
        // le groupe, dans la ville du festival (ou la salle/ville tapée), l'année donnée ; sinon le groupe cette année-là
        parts = [await run({ artistName: atArtist, ...(fest ? { cityName: fest[0], countryCode: fest[1] } : { cityName: term }) })];
        if (!parts[0].list.length) parts = [await run({ artistName: atArtist })];
      } else if (searchType === 'all') {
        if (fest) parts = [await festival()];
        if (!parts.some((x) => x.list.length)) {
          // d'abord artiste et tournée ; si rien, salle/scène et ville (un festival tapé par sa ville, ex. « Clisson 2025 »)
          parts = await Promise.all([run({ artistName: term }), run({ tourName: term })]);
          if (!parts.some((x) => x.list.length)) parts = await Promise.all([run({ venueName: term }), run({ cityName: term })]);
        }
      } else if (searchType === 'cityName') {
        parts = [fest ? await festival() : await run({ cityName: term })];
      } else {
        parts = [await run({ [searchType]: term })];
      }

      const seen = new Set();
      const results = parts.flatMap((x) => x.list).filter((c) => (seen.has(c.id) ? false : seen.add(c.id)));
      results.sort((x, y) => parseDate(y.eventDate) - parseDate(x.eventDate));
      const total = Math.max(0, ...parts.map((x) => x.total));
      const perPage = parts[0]?.perPage || 20;
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
      return res.status(200).json({ results, total, itemsPerPage: perPage, page, hasMore: page * perPage < total, festival: fest ? { city: fest[0], country: fest[1], year: year || null } : null });
    }

    // --- Profil Setlist.fm ---
    if (action === 'user' && username) {
      const data = await attended(username);
      if (!data) return res.status(404).json({ error: 'Utilisateur introuvable', results: [] });
      res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
      return res.status(200).json(data);
    }

    // --- Détail d'une setlist ---
    if (action === 'songs' && setlistId) {
      const d = await sfm(`/setlist/${encodeURIComponent(setlistId)}`);
      if (!d) return res.status(404).json({ error: 'Introuvable' });
      res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
      return res.status(200).json(d);
    }

    // --- Autocomplétion artistes ---
    if (action === 'artists' && q) {
      const d = await sfm(`/search/artists?artistName=${encodeURIComponent(q)}&sort=relevance&p=1`);
      const artists = toArray(d?.artist)
        .slice(0, 8)
        .map((a) => ({ mbid: a.mbid, name: a.name, disambiguation: a.disambiguation || '' }));
      res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
      return res.status(200).json({ artists });
    }

    // --- Setlist moyenne ---
    if (action === 'average' && artist) {
      const key = mbid ? `mbid:${mbid}` : `name:${norm(artist)}`;
      const known = (await cacheRead([key]))[0];
      if (known && isFresh(known)) {
        res.setHeader('Cache-Control', 's-maxage=604800, stale-while-revalidate=2592000');
        return res.status(200).json(toAverage(known));
      }
      let d;
      try {
        d = await averageSetlist(artist, mbid, year, fast === '1');
      } catch (err) {
        // Setlist.fm indisponible ou quota atteint : une ancienne réponse vaut mieux qu'une erreur
        if (known) return res.status(200).json(toAverage(known));
        throw err;
      }
      await cacheWrite(artist, mbid, d);
      // Une setlist moyenne évolue lentement : on la garde une semaine (économise le quota Setlist.fm, partagé entre tous les visiteurs)
      res.setHeader('Cache-Control', 's-maxage=604800, stale-while-revalidate=2592000');
      return res.status(200).json(d);
    }

    return res.status(400).json({ error: 'Requête invalide', results: [] });
  } catch (e) {
    const status = e.status === 429 ? 429 : 500;
    return res.status(status).json({ error: status === 429 ? 'Setlist.fm limite le débit, réessaie' : 'Erreur serveur', results: [] });
  }
}
