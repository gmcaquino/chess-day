<script>
  import { parseHash, href } from './lib/router.js';
  import Home from './routes/Home.svelte';
  import Openings from './routes/Openings.svelte';
  import Midgame from './routes/Midgame.svelte';
  import Checkmate from './routes/Checkmate.svelte';

  const views = { home: Home, openings: Openings, midgame: Midgame, checkmate: Checkmate };

  let route = $state(parseHash(location.hash));
  const View = $derived(views[route]);
</script>

<svelte:window onhashchange={() => (route = parseHash(location.hash))} />

<header>
  <a class="brand" href={href('home')}>Chess Day</a>
</header>

<main>
  <View />
</main>

<style>
  header {
    display: flex;
    align-items: center;
    padding: max(12px, env(safe-area-inset-top)) 16px 12px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .brand {
    font-weight: 700;
    font-size: 1.15rem;
    color: var(--text);
    text-decoration: none;
  }
  main {
    max-width: 960px;
    margin: 0 auto;
    padding: 16px;
  }
</style>
