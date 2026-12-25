<script>
  /**
   * Layout for training screens.
   * Phones: prompt, board and panel stacked.
   * Desktop (wide enough): board on the left, prompt and panel on the right,
   * sized so the whole screen fits without scrolling.
   * Snippets: prompt (shown above the board on phones), stage (the board), panel (buttons, feedback),
   * verdict (optional, a BoardVerdict directly above the board).
   */
  import { toggleFlip } from './flip.svelte.js';
  import { shortcutKey, SHORTCUT_HELP } from './shortcuts.js';

  let { prompt, stage, panel, verdict } = $props();
  let helpOpen = $state(false);
  let closeBtn = $state();

  $effect(() => {
    if (helpOpen) closeBtn?.focus();
  });

  function onkey(e) {
    if (helpOpen) {
      if (e.key === 'Escape' || e.key === '?') {
        helpOpen = false;
        e.preventDefault();
      }
      return;
    }
    const k = shortcutKey(e);
    if (k === 'f') toggleFlip();
    else if (k === '?') helpOpen = true;
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="train" class:has-verdict={!!verdict}>
  {#if prompt}<div class="top">{@render prompt()}</div>{/if}
  <div class="board-cell">{@render verdict?.()}{@render stage()}</div>
  <div class="side">
    {@render panel()}
    <div class="tools">
      <button class="flip" onclick={toggleFlip}>Flip board <kbd class="key">F</kbd></button>
      <button class="flip help-btn" onclick={() => (helpOpen = true)}>Shortcuts <kbd class="key">?</kbd></button>
    </div>
  </div>
</div>

{#if helpOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" onclick={() => (helpOpen = false)}>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="shortcuts-h" tabindex="-1" onclick={(e) => e.stopPropagation()}>
      <h2 id="shortcuts-h">Keyboard shortcuts</h2>
      <dl>
        {#each SHORTCUT_HELP as s (s.what)}
          <dt>{#each s.keys as k (k)}<kbd>{k}</kbd>{/each}</dt>
          <dd>{s.what}</dd>
        {/each}
      </dl>
      <button bind:this={closeBtn} onclick={() => (helpOpen = false)}>Close</button>
    </div>
  </div>
{/if}

<style>
  .train {
    display: grid;
    grid-template-areas: 'top' 'board' 'side';
    gap: 10px;
    max-width: var(--content);
    margin: 0 auto;
  }
  /* The screens are grids, where auto margins shrink the layout to its content; keep it full width
     so the board doesn't move or resize when the panel text changes. */
  .train.has-verdict { width: 100%; }
  .top { grid-area: top; }
  .board-cell { grid-area: board; min-width: 0; }
  .side { grid-area: side; display: grid; gap: 10px; align-content: start; min-width: 0; }
  .flip { justify-self: start; min-height: 32px; padding: 0 10px; font-size: var(--fs-sm); background: transparent; border-color: transparent; color: var(--muted); }
  .flip:hover { color: var(--text); border-color: var(--border); }
  .tools { display: flex; gap: 4px; flex-wrap: wrap; }
  @media (hover: none), (pointer: coarse) { .help-btn { display: none; } }
  .scrim { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 16px; background: color-mix(in srgb, black 45%, transparent); }
  .sheet { width: min(440px, 100%); max-height: calc(100dvh - 32px); overflow: auto; display: grid; gap: 14px; padding: 18px 20px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-solid); box-shadow: var(--glass-shadow); }
  .sheet h2 { margin: 0; font-size: var(--fs-lg); }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; margin: 0; align-items: center; }
  dt { display: flex; gap: 4px; }
  dd { margin: 0; color: var(--muted); font-size: var(--fs-sm); }
  dt kbd { min-width: 1.8em; padding: 1px 6px; text-align: center; font-family: inherit; font-size: 0.8rem; font-weight: 600; line-height: 1.6; border: 1px solid var(--border); border-bottom-width: 2px; border-radius: 5px; background: var(--bg); color: var(--text); }
  .sheet > button { justify-self: end; }

  @media (min-width: 900px) and (min-height: 560px) {
    /* The board sizes live on the root so the nav can be placed from the same values. */
    :global(:root) {
      --train-gap: 24px;
      /* Board fills the height left under the header; the panel gets the rest. */
      --train-board: min(560px, 100dvh - 190px, 100vw - 32px - 380px);
      --train-board: round(down, min(560px, 100dvh - 190px, 100vw - 32px - 380px), 8px);
      /* The verdict row takes 56px: the board gives it up unless the window is tall enough for both. */
      --train-board-verdict: min(560px, 100vw - 32px - 380px, max(min(560px, 100dvh - 190px) - 56px, 100dvh - 390px));
      --train-board-verdict: round(down, min(560px, 100vw - 32px - 380px, max(min(560px, 100dvh - 190px) - 56px, 100dvh - 390px)), 8px);
    }
    /* The nav sits in the middle of the right column, clear of the board (see Nav.svelte). */
    :global(:root:has(.train)) { --dock-x: calc((var(--train-board) + var(--train-gap)) / 2); }
    :global(:root:has(.train.has-verdict)) { --dock-x: calc((var(--train-board-verdict) + var(--train-gap)) / 2); }
    .train {
      --board-size: var(--train-board);
      grid-template-columns: var(--board-size) minmax(300px, 1fr);
      grid-template-rows: auto 1fr;
      grid-template-areas: 'board top' 'board side';
      column-gap: var(--train-gap);
      align-items: start;
    }
    /* A docked Learn pane fills only the room beside the board and scrolls inside itself (see
       LearnPane.svelte). The column still counts in the page height, so nothing ends up under the nav. */
    .side:has(> :global(.docked)) { display: flex; flex-direction: column; align-self: stretch; }
    .side:has(> :global(.docked)) > :global(:not(.docked)) { flex-shrink: 0; }
    .train.has-verdict { --board-size: var(--train-board-verdict); }
  }
</style>
