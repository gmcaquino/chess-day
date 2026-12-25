<script>
  // Floating icon-only nav capsule: a glass pill whose indicator glides to the current tab,
  // with a small dot underneath. On phones it tucks away while you scroll down.
  import { href } from './router.js';

  let { route } = $props();

  const TABS = [
    { key: 'home', label: 'Train' },
    { key: 'stats', label: 'Progress' },
    { key: 'settings', label: 'Settings' },
  ];
  // Every training screen belongs under Train.
  const current = $derived(route === 'stats' || route === 'settings' ? route : 'home');
  const index = $derived(TABS.findIndex((t) => t.key === current));

  const isPhone = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 699px)').matches;

  // On phones the dock starts tucked away on training screens so it never covers the board;
  // a small handle brings it back. Scrolling down tucks it, scrolling up shows it.
  let hidden = $state(false);
  $effect(() => {
    hidden = isPhone() && current === 'home' && route !== 'home';
  });
  let lastY = 0;
  function onScroll() {
    const y = window.scrollY;
    if (!isPhone()) hidden = false;
    else if (y > lastY + 6 && y > 80) hidden = true;
    else if (y < lastY - 6 && route === current) hidden = false;
    lastY = y;
  }
</script>

<svelte:window onscroll={onScroll} />

{#if hidden}
  <button class="handle" aria-label="Show navigation" onclick={() => (hidden = false)}><span></span></button>
{/if}
<nav class="dock" class:hidden aria-label="Sections" inert={hidden}>
  <div class="capsule" style="--i: {index}">
    <span class="ind" aria-hidden="true"></span>
    {#each TABS as t (t.key)}
      <a href={href(t.key)} aria-label={t.label} title={t.label} aria-current={current === t.key ? 'page' : undefined}>
        {#if t.key === 'home'}
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6.5" r="2.8" /><path d="M10 10.5h4M9.6 10.5c.4 2.5.2 4.8-1.6 7h8c-1.8-2.2-2-4.5-1.6-7M6 20.5h12" /></svg>
        {:else if t.key === 'stats'}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M7 16v-4M12 16V7M17 16v-7" /></svg>
        {:else}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
        {/if}
      </a>
    {/each}
  </div>
</nav>

<style>
  .dock {
    position: fixed;
    left: 50%;
    bottom: max(16px, env(safe-area-inset-bottom));
    z-index: 40;
    /* --dock-x is set by board layouts with room beside the board, to keep the nav off it. */
    transform: translateX(calc(-50% + var(--dock-x, 0px)));
    transition: transform 320ms var(--ease), opacity 240ms ease;
  }
  .dock.hidden { transform: translate(-50%, calc(100% + 32px)); opacity: 0; pointer-events: none; }
  .capsule {
    --w: 56px;
    position: relative;
    display: grid;
    grid-template-columns: repeat(3, var(--w));
    padding: 5px;
    border-radius: 999px;
    border: 1px solid rgb(255 255 255 / 0.18);
    background: linear-gradient(160deg, rgb(255 255 255 / 0.12), rgb(255 255 255 / 0.04)), rgb(8 10 12 / 0.72);
    box-shadow: 0 18px 40px rgb(0 0 0 / 0.6), inset 0 1px 0 rgb(255 255 255 / 0.25);
    -webkit-backdrop-filter: var(--blur);
    backdrop-filter: var(--blur);
  }
  .ind {
    position: absolute;
    top: 5px;
    bottom: 5px;
    left: 5px;
    width: var(--w);
    border-radius: 999px;
    background: rgb(255 255 255 / 0.1);
    border: 1px solid rgb(255 255 255 / 0.22);
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.2);
    transform: translateX(calc(var(--i) * var(--w)));
    transition: transform 380ms cubic-bezier(0.4, 0, 0.2, 1);
    pointer-events: none;
  }
  a {
    position: relative;
    display: grid;
    place-items: center;
    height: 46px;
    border-radius: 999px;
    color: var(--muted);
    transition: color 200ms ease;
  }
  a:hover, a[aria-current='page'] { color: var(--text); }
  a:focus-visible { outline-offset: -2px; }
  svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  /* Dot under the current tab. */
  a::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 4px;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: var(--accent);
    opacity: 0;
    transform: scale(0.4);
    transition: opacity 250ms ease, transform 250ms ease;
  }
  a[aria-current='page']::after { opacity: 1; transform: scale(1); }
  .handle {
    position: fixed;
    left: 50%;
    bottom: max(6px, env(safe-area-inset-bottom));
    z-index: 40;
    transform: translateX(-50%);
    display: grid;
    place-items: center;
    width: 72px;
    min-height: 28px;
    padding: 0;
    border: none;
    background: none;
  }
  .handle span { width: 40px; height: 5px; border-radius: 3px; background: rgb(255 255 255 / 0.35); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.4); }
  @media (prefers-reduced-transparency: reduce) {
    .capsule { background: var(--surface-solid); -webkit-backdrop-filter: none; backdrop-filter: none; }
  }
</style>
