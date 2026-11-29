import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { InstallButton } from '@/components/InstallButton';
import { initInstall } from '@/lib/install';
import manifest from '../../public/manifest.webmanifest?raw';

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { success: vi.fn() }) }));

const setUA = (ua: string, touch = 0) => {
  Object.defineProperty(navigator, 'userAgent', { value: ua, configurable: true });
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touch, configurable: true });
};

initInstall();

describe('Bouton « Installer »', () => {
  afterEach(() => setUA('Mozilla/5.0 (X11; Linux x86_64) Chrome/130'));

  it('masqué tant que le navigateur ne propose pas l’installation (ex. Firefox)', () => {
    setUA('Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0');
    render(<InstallButton />);
    expect(screen.queryByTestId('install')).toBeNull();
  });

  it('iPhone : le bouton affiche la marche à suivre Safari', () => {
    setUA('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', 5);
    render(<InstallButton />);
    fireEvent.click(screen.getByTestId('install'));
    expect(screen.getByRole('dialog').textContent).toContain('Sur l’écran d’accueil');
  });

  it('Chrome / Android : le bouton ouvre la fenêtre d’installation du navigateur, puis disparaît', async () => {
    render(<InstallButton />);
    expect(screen.queryByTestId('install')).toBeNull();
    const prompt = vi.fn(async () => {});
    const ev = Object.assign(new Event('beforeinstallprompt'), { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) });
    act(() => { window.dispatchEvent(ev); });
    await act(async () => { fireEvent.click(screen.getByTestId('install')); });
    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByTestId('install')).toBeNull();
  });

  it('manifeste : appli autonome avec icônes 192, 512 et masquable', () => {
    const m = JSON.parse(manifest);
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('/');
    const sizes = m.icons.map((i: any) => `${i.sizes}/${i.purpose}`);
    expect(sizes).toEqual(expect.arrayContaining(['192x192/any', '512x512/any', '512x512/maskable']));
  });
});
