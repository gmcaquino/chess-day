<script>
  /**
   * Layout for training screens.
   * Phones: prompt, board and panel stacked.
   * Desktop (wide enough): board on the left, prompt and panel on the right,
   * sized so the whole screen fits without scrolling.
   * Snippets: prompt (shown above the board on phones), stage (the board), panel (buttons, feedback).
   */
  import { toggleFlip } from './flip.svelte.js';
  import { shortcutKey } from './shortcuts.js';

  let { prompt, stage, panel } = $props();

  function onkey(e) {
    if (shortcutKey(e) !== 'f') return;
    toggleFlip();
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="train">
  {#if prompt}<div class="top">{@render prompt()}</div>{/if}
  <div class="board-cell">{@render stage()}</div>
  <div class="side">
    {@render panel()}
    <button class="flip" onclick={toggleFlip}>Flip board <kbd class="key">F</kbd></button>
  </div>
</div>

<style>
  .train {
    display: grid;
    grid-template-areas: 'top' 'board' 'side';
    gap: 10px;
    max-width: var(--content);
    margin: 0 auto;
  }
  .top { grid-area: top; }
  .board-cell { grid-area: board; min-width: 0; }
  .side { grid-area: side; display: grid; gap: 10px; align-content: start; min-width: 0; }
  .flip { justify-self: start; min-height: 32px; padding: 0 10px; font-size: var(--fs-sm); background: transparent; border-color: transparent; color: var(--muted); }
  .flip:hover { color: var(--text); border-color: var(--border); }

  @media (min-width: 900px) and (min-height: 560px) {
    .train {
      /* Board fills the height left under the header; the panel gets the rest. */
      --board-size: min(560px, 100dvh - 190px, 100vw - 32px - 380px);
      --board-size: round(down, min(560px, 100dvh - 190px, 100vw - 32px - 380px), 8px);
      grid-template-columns: var(--board-size) minmax(300px, 1fr);
      grid-template-rows: auto 1fr;
      grid-template-areas: 'board top' 'board side';
      column-gap: 24px;
      align-items: start;
    }
  }
</style>
