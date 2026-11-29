import { mount } from 'svelte';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import './app.css';
import App from './App.svelte';

export default mount(App, { target: document.getElementById('app') });
