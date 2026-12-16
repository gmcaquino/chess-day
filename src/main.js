import { mount } from 'svelte';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/inter-tight/wght.css';
import '@fontsource/cormorant-garamond/latin-400-italic.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import './board-theme.css';
import './piece-icons.css';
import './app.css';
import App from './App.svelte';
import { startSync } from './lib/account.svelte.js';

export default mount(App, { target: document.getElementById('app') });

// Keep progress in step with the personal account, when signed in.
startSync();

// Offline support and home-screen install (production builds only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
