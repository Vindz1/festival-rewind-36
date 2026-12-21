// src/lib/deepLink.ts — liens d'entrée vers le Studio, pré-remplis par un site partenaire (ex. SkullsTV)
//   /?artist=Gojira                         → setlist probable du prochain concert, générée tout de suite
//   /?lineup=Jeudi%0AGojira%0AAlcest&name=… → une affiche (avec ou sans jours) prête dans « Ma playlist »
//   /?artists=Gojira,Alcest                 → idem (ancien format, utilisé par Mon RO Hellfest)
//   /?concert=Gojira @ Hellfest 2025        → recherche de concerts passés lancée (setlist exacte)
//   &from=skullstv                           → bandeau d'accueil qui explique Setlive au visiteur
import { LineupEntry, parseLineupEntries } from './engine';

export type DeepLink =
  | { kind: 'artist'; name: string; from?: string }
  | { kind: 'lineup'; entries: LineupEntry[]; name?: string; from?: string }
  | { kind: 'concert'; query: string; from?: string };

export const DEEP_KEYS = ['artist', 'artists', 'lineup', 'name', 'concert', 'from'];

const clip = (s: string | null, n: number) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

export function readDeepLink(p: URLSearchParams): DeepLink | null {
  const from = clip(p.get('from'), 40).toLowerCase() || undefined;
  const artist = clip(p.get('artist'), 120);
  if (artist) return { kind: 'artist', name: artist, from };

  const raw = p.get('lineup') ?? p.get('artists');
  if (raw && raw.trim()) {
    const entries = parseLineupEntries(raw.slice(0, 20000));
    if (entries.length === 1 && !entries[0].day) return { kind: 'artist', name: entries[0].name, from };
    if (entries.length) return { kind: 'lineup', entries, name: clip(p.get('name'), 100) || undefined, from };
  }

  const concert = clip(p.get('concert'), 160);
  if (concert) return { kind: 'concert', query: concert, from };
  return null;
}

/** Nom affiché du site d'où vient le visiteur (bandeau d'accueil) */
export const PARTNERS: Record<string, { name: string; url: string }> = {
  skullstv: { name: 'SkullsTV', url: 'https://riffotheque.vercel.app/' },
  // ancien nom de SkullsTV : les liens déjà partagés restent accueillis
  riffotheque: { name: 'SkullsTV', url: 'https://riffotheque.vercel.app/' },
};
