<script>
  import { untrack } from 'svelte';
  import { shareText } from './data/popularity.js';
  import LineComplete from './LineComplete.svelte';

  /**
   * The "How would you like to proceed?" pane. On desktop it is docked in the
   * side column beside the board (`docked`), so it never covers a square.
   * Narrower or shorter windows float it over the right side of the board
   * without changing its size; collapsed, it is fully hidden behind a small ‹
   * button at the board's right edge. On phones it is a strip under the board instead, always shown, so the whole
   * board stays visible. Once the line has ended it offers what to do next.
   * Props: open (bindable), options, others (the opponent's other book replies to the last move), onother(uci), title, crumb,
   *        onpick(uci), onback, ondrill, canBack, ended,
   *        name (the finished line), onnext (null if there is no next line), onchoices,
   *        docked, waiting (docked only: a book move is being played; keep the space, show nothing)
   */
  let { open = $bindable(true), options = [], others = [], onother = () => {}, title = '', crumb = '', onpick = () => {}, onback = () => {}, ondrill = () => {}, canBack = false, ended = false, name = '', onnext = null, onchoices = () => {}, docked = false, waiting = false } = $props();

  // Keep the pane short: the most played moves first, the rest one tap away.
  // Phones show one fewer so the pane and its buttons fit on the board.
  const narrow = typeof matchMedia === 'function' && matchMedia('(max-width: 480px)').matches;
  const SHOWN = narrow ? 3 : 5;
  const strip = $derived(narrow && !docked); // a window widened past phone size docks
  const shown = $derived(open || strip);
  let root = $state();
  // While waiting, hold the docked height so the side panel below doesn't jump.
  let held = $state(null);
  $effect.pre(() => {
    const hold = waiting;
    untrack(() => (held = hold && root ? root.offsetHeight : null));
  });
  // In the strip, keep the board and the choices in view together after each pick.
  function pick(uci) {
    onpick(uci);
    if (strip) requestAnimationFrame(() => root?.parentElement?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  let more = $state(false);
  let lastKey = '';
  $effect.pre(() => {
    const key = options.map((o) => o.uci).join(' ') + '|' + crumb;
    if (key !== lastKey) { lastKey = key; more = false; }
  });
  const visible = $derived(more ? options : options.slice(0, SHOWN));
</script>

<div class="overlay" class:strip class:docked class:waiting inert={waiting} style:height={held ? `${held}px` : null} bind:this={root}>
  <aside class="pane" class:glass={strip && ended} class:ended class:open={shown} aria-hidden={!shown} inert={!shown} aria-label="Next move choices">
    <div class="head">
      {#if crumb}<p class="crumb">{crumb}</p>{/if}
      {#if !strip}<button class="collapse" onclick={() => (open = false)} aria-label="Hide the move choices">›</button>{/if}
    </div>
    {#if ended}
      <LineComplete {name} {ondrill} {onnext} {onchoices} />
    {:else}
      <h3>{title}</h3>
    {/if}
    {#if options.length}
      <p class="sub" class:hide={strip}>Tap an option or play it on the board.{' '}{#if options.some((o) => o.share !== null)}<span class="legend">% = share of master games.</span>{/if}</p>
      <ul class="options">
        {#each visible as o (o.uci)}
          <li>
            <button class="option" onclick={() => pick(o.uci)}>
              <span class="mv">{o.label}</span>
              <span class="name"><span class="nm">{o.name.replace(/^[^:]+:\s*/, '') || o.name}</span>{#if o.main}<span class="main">main line</span>{/if}</span>
              {#if o.share !== null}
                <span class="bar" aria-hidden="true"><span style:width="{Math.max(2, Math.min(100, o.share))}%"></span></span>
                <span class="pct">{shareText(o.share)}</span>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
      {#if options.length > SHOWN}
        <button class="more" onclick={() => (more = !more)}>{more ? 'Fewer moves' : `${options.length - SHOWN} more book moves`}</button>
      {/if}
    {/if}
    {#if others.length}
      <details class="others">
        <summary>Other replies ({others.length - 1})</summary>
        <ul class="options">
          {#each others as o (o.uci)}
            <li>
              <button class="option" class:played={o.played} disabled={o.played} onclick={() => onother(o.uci)} aria-label="{o.label}{o.played ? ', played' : ''}">
                <span class="mv">{o.label}</span>
                <span class="name"><span class="nm">{o.played ? 'Played' : o.name.replace(/^[^:]+:\s*/, '') || o.name}</span></span>
                {#if o.share !== null}<span class="pct">{shareText(o.share)}</span>{/if}
              </button>
            </li>
          {/each}
        </ul>
      </details>
    {/if}
    <div class="foot">
      <button onclick={onback} disabled={!canBack}>Back a move</button>
      {#if !ended}<button class="primary" onclick={ondrill}>Drill this line</button>{/if}
    </div>
  </aside>
  {#if !shown}
    <button class="reveal" onclick={() => (open = true)} aria-label="Show the move choices">{docked ? 'Show the move choices' : '‹'}</button>
  {/if}
</div>

<style>
  /* Covers the board exactly and clips the pane, so nothing peeks out when hidden. */
  .overlay { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 5; border-radius: 4px; }
  .pane {
    position: absolute;
    top: 6px;
    right: 6px;
    width: min(270px, 64%);
    max-height: calc(100% - 12px);
    overflow-y: auto;
    display: grid;
    gap: 6px;
    align-content: start;
    padding: 10px;
    border-radius: 12px;
    border: 1px solid color-mix(in srgb, #fff 45%, transparent);
    background: color-mix(in srgb, var(--surface) 78%, transparent);
    backdrop-filter: blur(16px) saturate(1.6);
    -webkit-backdrop-filter: blur(16px) saturate(1.6);
    box-shadow: 0 8px 28px rgb(0 0 0 / 0.22), inset 0 1px 0 color-mix(in srgb, #fff 50%, transparent);
    pointer-events: auto;
    transform: translateX(calc(100% + 12px));
    visibility: hidden;
    transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s linear 0.28s;
  }
  .pane.open { transform: none; visibility: visible; transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s; }
  @media (prefers-reduced-motion: reduce) { .pane, .pane.open { transition: none; } }
  /* The card must stay readable over the pieces. -webkit- goes first, or the build drops the standard property. */
  .pane.ended { -webkit-backdrop-filter: blur(16px) saturate(1.6); backdrop-filter: blur(16px) saturate(1.6); }
  .head { display: flex; align-items: start; justify-content: space-between; gap: 6px; }
  .crumb { margin: 0; font-size: 0.72rem; color: var(--muted); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .collapse { flex: none; margin-left: auto; min-height: 26px; min-width: 26px; padding: 0; border-radius: 50%; font-size: 1.1rem; line-height: 1; background: color-mix(in srgb, var(--surface) 70%, transparent); }
  h3 { margin: 0; font-size: 0.95rem; letter-spacing: -0.01em; }
  .sub { margin: -2px 0 0; font-size: 0.72rem; color: var(--muted); }
  .options { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .option {
    width: 100%;
    display: grid;
    grid-template-columns: auto 1fr auto;
    grid-template-areas: 'mv name pct' 'bar bar bar';
    align-items: center;
    gap: 2px 8px;
    padding: 6px 8px;
    min-height: 0;
    text-align: left;
    border-radius: 8px;
    border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
    background: color-mix(in srgb, var(--surface) 88%, transparent);
  }
  .option:hover { border-color: var(--accent); }
  .mv { grid-area: mv; font-weight: 700; font-variant-numeric: tabular-nums; }
  .name { grid-area: name; display: flex; align-items: center; gap: 4px; font-size: 0.75rem; color: var(--muted); min-width: 0; }
  .nm { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .more { justify-self: start; min-height: 28px; padding: 0 8px; font-size: 0.75rem; background: transparent; border: none; color: var(--accent); }
  .main { flex: none; white-space: nowrap; padding: 0 5px; border-radius: 999px; font-size: 0.65rem; font-weight: 700; color: var(--on-accent, #fff); background: var(--accent); }
  .pct { grid-area: pct; font-size: 0.78rem; font-weight: 650; font-variant-numeric: tabular-nums; }
  .bar { grid-area: bar; height: 3px; border-radius: 2px; background: color-mix(in srgb, var(--border) 60%, transparent); overflow: hidden; }
  .bar span { display: block; height: 100%; background: rgb(255 255 255 / 0.6); transform-origin: left; animation: fill-in 0.8s var(--ease) both; }
  .others summary { cursor: pointer; font-size: 0.75rem; color: var(--accent); padding: 2px 0; }
  .others .options { margin-top: 4px; }
  .option.played { opacity: 0.7; border-color: var(--accent); }
  .option:disabled { cursor: default; }
  .foot { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 2px; }
  .foot button { min-height: 32px; padding: 0 10px; font-size: 0.8rem; }
  .reveal {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    min-height: 44px;
    width: 28px;
    padding: 0;
    border-radius: 10px 0 0 10px;
    border: 1px solid color-mix(in srgb, #fff 45%, transparent);
    border-right: none;
    background: color-mix(in srgb, var(--surface) 62%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: 0 4px 14px rgb(0 0 0 / 0.2);
    font-size: 1.3rem;
    line-height: 1;
    pointer-events: auto;
  }
  /* Phones: a strip in the page flow under the board, not a panel over it. */
  .overlay.strip { position: static; overflow: visible; pointer-events: auto; margin-top: 8px; }
  .sub.hide { display: none; }
  .strip .pane {
    position: static;
    width: auto;
    max-height: none;
    overflow: visible;
    transform: none;
    visibility: visible;
    transition: none;
    border-color: var(--border);
    background: var(--surface);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    box-shadow: none;
  }
  /* A finished line's strip takes the shared glass look; its rim needs a positioned box. */
  .strip .pane.glass { position: relative; top: 0; right: 0; border-color: transparent; border-radius: var(--radius); box-shadow: var(--glass-shadow); }
  /* Desktop: a card in the side column (see TrainLayout.svelte). It takes the height it needs and
     scrolls inside itself when the column is short. */
  .overlay.docked { position: static; overflow: visible; pointer-events: auto; display: flex; flex-direction: column; flex: 1 0 auto; height: 0; min-height: 180px; max-height: max-content; }
  /* Collapsed, finished or waiting, it is just as tall as it is: the Line complete card is never cut. */
  .overlay.docked:has(.reveal, .ended) { flex: none; height: auto; min-height: auto; }
  .overlay.docked.waiting { flex: none; max-height: none; }
  .docked .pane { position: static; width: auto; max-height: none; min-height: 0; transform: none; transition: none; border-color: var(--border); box-shadow: none; }
  .docked .pane:not(.open) { display: none; }
  .docked .option { padding: 3px 8px; }
  /* Back a move and Drill stay in view when the pane has to scroll. */
  .docked .pane:not(.ended) .foot { position: sticky; bottom: -10px; margin: 0 -10px -10px; padding: 6px 10px 10px; background: var(--surface-solid); box-shadow: 0 -12px 10px -6px var(--surface-solid); } /* the shadow fades options hidden below */
  .docked .reveal { position: static; transform: none; align-self: start; width: auto; min-height: 32px; padding: 0 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); box-shadow: none; font-size: var(--fs-sm); }
  .overlay.docked.waiting :is(.pane, .reveal) { visibility: hidden; }
  @media (max-width: 480px) {
    .pane { width: 62%; padding: 8px; gap: 4px; }
    .option { padding: 3px 6px; }
    .foot button { min-height: 28px; padding: 0 8px; font-size: 0.72rem; }
    .more { min-height: 22px; font-size: 0.7rem; }
    .name { font-size: 0.68rem; }
    h3 { font-size: 0.85rem; }
    .crumb, .sub, .mv { font-size: 0.7rem; }
    .main { font-size: 0.6rem; padding: 0 4px; }
  }
</style>
