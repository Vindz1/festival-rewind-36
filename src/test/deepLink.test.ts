import { describe, expect, it } from 'vitest';
import { readDeepLink } from '@/lib/deepLink';

const q = (s: string) => readDeepLink(new URLSearchParams(s));

describe('liens d’entrée du Studio', () => {
  it('un artiste', () => {
    expect(q('artist=Gojira&from=riffotheque')).toEqual({ kind: 'artist', name: 'Gojira', from: 'riffotheque' });
  });
  it('une affiche découpée par jours', () => {
    const d = q('lineup=' + encodeURIComponent('Jeudi\nGojira\nAlcest\nVendredi\nMastodon') + '&name=Hellfest 2027');
    expect(d?.kind).toBe('lineup');
    if (d?.kind !== 'lineup') return;
    expect(d.name).toBe('Hellfest 2027');
    expect(d.entries.map((e) => [e.name, e.day])).toEqual([['Gojira', 'Jeudi'], ['Alcest', 'Jeudi'], ['Mastodon', 'Vendredi']]);
  });
  it('l’ancien format ?artists=a,b (Mon RO Hellfest)', () => {
    const d = q('artists=' + encodeURIComponent('Gojira,Mastodon'));
    expect(d?.kind === 'lineup' && d.entries.map((e) => e.name)).toEqual(['Gojira', 'Mastodon']);
  });
  it('un seul groupe dans ?artists= devient un artiste', () => {
    expect(q('artists=Opeth')).toEqual({ kind: 'artist', name: 'Opeth', from: undefined });
  });
  it('un concert passé', () => {
    expect(q('concert=' + encodeURIComponent('Opeth @ Hellfest 2025'))).toEqual({ kind: 'concert', query: 'Opeth @ Hellfest 2025', from: undefined });
  });
  it('rien à faire sans paramètre', () => {
    expect(q('tab=future')).toBeNull();
    expect(q('artist=%20%20')).toBeNull();
  });
});
