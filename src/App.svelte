<script>
  import { parseHash, href } from './lib/router.js';
  import Home from './routes/Home.svelte';
  import Openings from './routes/Openings.svelte';
  import Midgame from './routes/Midgame.svelte';
  import Checkmate from './routes/Checkmate.svelte';
  import Tactics from './routes/Tactics.svelte';
  import Stats from './routes/Stats.svelte';
  import Games from './routes/Games.svelte';
  import Endgames from './routes/Endgames.svelte';
  import Vision from './routes/Vision.svelte';
  import Repertoire from './routes/Repertoire.svelte';
  import Settings from './routes/Settings.svelte';
  import Onboarding from './routes/Onboarding.svelte';
  import Nav from './lib/Nav.svelte';
  import { progress } from './lib/progress.svelte.js';
  import { boardTheme } from './lib/settings.js';
  import { topOnNewScreen } from './lib/screen.svelte.js';

  const views = { home: Home, openings: Openings, midgame: Midgame, checkmate: Checkmate, tactics: Tactics, endgames: Endgames, vision: Vision, repertoire: Repertoire, games: Games, stats: Stats, settings: Settings };

  let route = $state(parseHash(location.hash));
  const View = $derived(views[route]);
  topOnNewScreen(() => `${route}:${!!progress.save.onboarded}`);

  // Board colours live on <html> so every board picks them up at once.
  $effect(() => {
    document.documentElement.dataset.board = boardTheme(progress.save.settings);
  });
</script>

<svelte:window onhashchange={() => (route = parseHash(location.hash))} />

<header>
  <a class="brand" href={href('home')}>Chess Day</a>
</header>

<main>
  {#if progress.save.onboarded}
    <View />
  {:else}
    <Onboarding />
  {/if}
</main>

{#if progress.save.onboarded}
  <Nav {route} />
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    /* Line the brand up with the content column; respect notches. */
    padding: max(4px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right), calc((100% - 928px) / 2)) 4px
      max(16px, env(safe-area-inset-left), calc((100% - 928px) / 2));
  }
  .brand {
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 1.2rem;
    letter-spacing: -0.03em;
    color: var(--text);
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  main {
    max-width: 960px;
    margin: 0 auto;
    /* Bottom room for the floating nav. */
    padding: 8px max(16px, env(safe-area-inset-right)) calc(96px + env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
  }
</style>
