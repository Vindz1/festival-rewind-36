// src/lib/install.ts — « Installer l'appli » : écran d'accueil (Android, iPhone) ou appli de bureau (Chrome, Edge).
// Chrome/Edge/Samsung envoient un événement « beforeinstallprompt » qu'on garde pour l'appeler au clic.
// Safari (iPhone, iPad) n'en a pas : on affiche alors la marche à suivre (Partager → Sur l'écran d'accueil).
import { useEffect, useState } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** À appeler une fois au démarrage : l'événement peut arriver avant l'affichage de l'en-tête. */
export function initInstall() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // pas de bandeau automatique : c'est notre bouton qui le propose
    deferred = e as InstallEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }
}

/** Déjà ouvert comme une appli (depuis l'icône) ? */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return installed
    || window.matchMedia?.('(display-mode: standalone)').matches
    || (navigator as any).standalone === true;
}

/** iPhone / iPad (y compris iPad qui se présente comme un Mac). */
export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export type InstallMode = 'prompt' | 'ios' | null;

export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  const mode: InstallMode = isStandalone() ? null : deferred ? 'prompt' : isIos() ? 'ios' : null;

  const install = async (): Promise<boolean> => {
    if (!deferred) return false;
    const e = deferred;
    await e.prompt();
    const { outcome } = await e.userChoice;
    deferred = null; // un événement ne sert qu'une fois
    notify();
    return outcome === 'accepted';
  };

  return { mode, install };
}
