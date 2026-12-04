<script>
  import { boardPrefs } from './settings.js';
  import { onMount } from 'svelte';
  import { Chessground } from '@lichess-org/chessground';
  import { oriented } from './flip.svelte.js';

  /**
   * A view-only board with optional arrows.
   * Props: fen, orientation, lastMove ([from, to]), shapes (chessground DrawShape[])
   */
  let { fen, orientation = 'white', lastMove = undefined, shapes = [] } = $props();

  let el;
  let ground;

  onMount(() => {
    ground = Chessground(el, {
      fen,
      orientation: oriented(orientation),
      lastMove,
      viewOnly: true,
      coordinates: boardPrefs().coordinates,
      animation: { enabled: boardPrefs().animation },
      drawable: { enabled: false, visible: true },
    });
    return () => ground.destroy();
  });

  $effect(() => {
    ground?.set({ fen, orientation: oriented(orientation), lastMove });
  });

  $effect(() => {
    ground?.setAutoShapes(shapes);
  });
</script>

<div class="board-wrap">
  <div class="board" bind:this={el}></div>
</div>

<style>
  .board-wrap { width: var(--board-size); margin: 0 auto; }
  .board { width: 100%; aspect-ratio: 1; }
</style>
