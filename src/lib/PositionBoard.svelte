<script>
  import { onMount } from 'svelte';
  import { Chessground } from '@lichess-org/chessground';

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
      orientation,
      lastMove,
      viewOnly: true,
      coordinates: true,
      drawable: { enabled: false, visible: true },
    });
    return () => ground.destroy();
  });

  $effect(() => {
    ground?.set({ fen, orientation, lastMove });
  });

  $effect(() => {
    ground?.setAutoShapes(shapes);
  });
</script>

<div class="board-wrap">
  <div class="board" bind:this={el}></div>
</div>

<style>
  .board-wrap { width: min(100%, 560px, 62dvh); margin: 0 auto; }
  .board { width: 100%; aspect-ratio: 1; }
</style>
