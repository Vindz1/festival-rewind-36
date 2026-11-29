import React from 'react';
import ReactDOM from 'react-dom';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initInstall } from './lib/install';
// Thème Vinyl AVANT index.css : les classes utilitaires Tailwind gardent la priorité
import './styles/vinyl-theme.css';
import './index.css';
import './styles/mobile.css';

// Garde-fou historique
(window as any).ReactDOM = ReactDOM;

// Appli installable : bouton « Installer » et démarrage rapide (voir lib/install.ts et public/sw.js)
initInstall();

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
