import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Le Studio sans réseau : pas de compte, pas de Supabase, moteur simulé
vi.mock('@/AuthContext', () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock('@/components/Header', () => ({ Header: () => null }));
vi.mock('@/components/Footer', () => ({ Footer: () => null }));
vi.mock('@/lib/history', () => ({ saveToHistory: vi.fn() }));
vi.mock('@/lib/subscription', () => ({ checkExportQuota: vi.fn(async () => null) }));
vi.mock('@/lib/playlists', () => ({ toStored: vi.fn(), trackExportWithTracks: vi.fn() }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), warning: vi.fn() }) }));
vi.mock('@/lib/engine', async (orig) => {
  const real: any = await orig();
  return {
    ...real,
    buildPlaylist: vi.fn(async (items: any[]) => ({
      tracks: items.flatMap((it) => [1, 2, 3].map((n) => ({ artist: it.artist, name: `Titre ${n}`, source: 'average' }))),
      report: items.map((it) => ({ uid: it.uid, label: it.artist, source: 'average', count: 3 })),
    })),
    searchArtists: vi.fn(async () => ({ artists: [] })),
    searchConcerts: vi.fn(async () => ({ results: [], hasMore: false })),
  };
});

import Index from '@/pages/Index';

const renderStudio = (url = '/') => render(<MemoryRouter initialEntries={[url]}><Index /></MemoryRouter>);
const activeStep = () => document.querySelector('[aria-current="step"]')?.getAttribute('data-step');

describe('Studio étape par étape', () => {
  beforeEach(() => localStorage.clear());

  it('une seule étape ouverte, les autres en tranches ; résultat inaccessible avant génération', () => {
    renderStudio();
    expect(activeStep()).toBe('depart');
    expect(screen.getAllByTestId(/^source-/)).toHaveLength(4);
    expect(screen.getByTestId('spine-choix')).toBeDisabled();
    expect(screen.getByTestId('spine-playlist')).not.toBeDisabled();
    expect(screen.getByTestId('spine-resultat')).toBeDisabled();
    // plus de sélecteur « Concerts passés / à venir » ni de cartes d'explication
    expect(screen.queryByText('Concerts passés')).toBeNull();
  });

  it('festival : affiche collée → ma playlist → génération → résultat → nouvelle playlist', async () => {
    renderStudio();
    fireEvent.click(screen.getByTestId('source-lineup'));
    expect(activeStep()).toBe('choix');
    // la tranche 1 résume le choix
    expect(screen.getByTestId('spine-depart').textContent).toContain('Un festival à venir');

    const panel = document.querySelector('[data-step="choix"]') as HTMLElement;
    fireEvent.change(within(panel).getByPlaceholderText(/Mastodon/), { target: { value: 'Gojira\nMastodon\nAlcest' } });
    fireEvent.click(within(panel).getByText('Ajouter à ma playlist'));

    // une affiche collée mène directement à « Ma playlist », avec le curseur des setlists devinées
    expect(activeStep()).toBe('playlist');
    const basket = document.querySelector('[data-step="playlist"]') as HTMLElement;
    expect(within(basket).getByText('3 éléments')).toBeInTheDocument();
    expect(within(basket).getByTestId('songs-slider')).toBeInTheDocument();

    await act(async () => { fireEvent.click(within(basket).getByText('Générer la playlist (3)')); });
    expect(activeStep()).toBe('resultat');
    const res = document.querySelector('[data-step="resultat"]') as HTMLElement;
    expect(res.textContent).toContain('Ma playlist Setlive');

    // retour en arrière sans rien perdre
    fireEvent.click(screen.getByTestId('spine-playlist'));
    expect(activeStep()).toBe('playlist');
    expect(screen.getByTestId('spine-resultat')).not.toBeDisabled();
    fireEvent.click(screen.getByTestId('spine-resultat'));

    fireEvent.click(within(res).getAllByText('Nouvelle playlist')[0]);
    expect(activeStep()).toBe('depart');
    expect(screen.getByTestId('spine-playlist').textContent).toContain('0 élément');
    expect(screen.getByTestId('spine-resultat')).toBeDisabled();
  });

  it('les anciens liens festival (/?tab=future) ouvrent directement l’affiche à coller', () => {
    renderStudio('/?tab=future');
    expect(activeStep()).toBe('choix');
    expect(screen.getByText('Un festival ? Colle l’affiche')).toBeInTheDocument();
  });

  it('changer d’étape garde la recherche en cours (les volets restent montés)', () => {
    renderStudio();
    fireEvent.click(screen.getByTestId('source-past'));
    const input = screen.getByPlaceholderText(/Hellfest 2025/) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Gojira' } });
    fireEvent.click(screen.getByTestId('spine-playlist'));
    fireEvent.click(screen.getByTestId('spine-choix'));
    expect((screen.getByPlaceholderText(/Hellfest 2025/) as HTMLInputElement).value).toBe('Gojira');
    // « Continuer » reste désactivé tant que rien n'est sélectionné
    screen.getAllByTestId('continue').forEach((b) => expect(b).toBeDisabled());
  });

  it('lien d’artiste (Riffothèque) : playlist générée tout de suite, bandeau d’accueil', async () => {
    await act(async () => { renderStudio('/?artist=Gojira&from=riffotheque'); });
    expect(activeStep()).toBe('resultat');
    expect(screen.getByTestId('partner-banner').textContent).toContain('la Riffothèque');
    const res = document.querySelector('[data-step="resultat"]') as HTMLElement;
    expect(res.textContent).toContain('Gojira');
    // un seul groupe : sa setlist entière (20 titres), pas 3
    const engine = await import('@/lib/engine');
    expect((engine.buildPlaylist as any).mock.calls.at(-1)[1]).toEqual({ topCount: 20 });
  });

  it('lien d’affiche : la grosse sélection attend dans « Ma playlist », avec son nom', async () => {
    const names = Array.from({ length: 20 }, (_, i) => `Groupe ${i + 1}`);
    await act(async () => { renderStudio('/?lineup=' + encodeURIComponent('Samedi\n' + names.join('\n')) + '&name=' + encodeURIComponent('Hellfest 2027 · Samedi') + '&from=riffotheque'); });
    expect(activeStep()).toBe('playlist');
    const basket = document.querySelector('[data-step="playlist"]') as HTMLElement;
    expect(within(basket).getByText('20 éléments')).toBeInTheDocument();
    expect((screen.getByDisplayValue('Hellfest 2027 · Samedi') as HTMLInputElement).value).toBe('Hellfest 2027 · Samedi');
  });

  it('lien de concert passé : la recherche est pré-remplie', async () => {
    await act(async () => { renderStudio('/?concert=' + encodeURIComponent('Gojira @ Hellfest 2025') + '&from=riffotheque'); });
    expect(activeStep()).toBe('choix');
    expect(screen.getByDisplayValue('Gojira @ Hellfest 2025')).toBeInTheDocument();
  });
});
