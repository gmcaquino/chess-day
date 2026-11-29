<script>
  import { onMount, untrack } from 'svelte';
  import { Chessground } from '@lichess-org/chessground';
  import { Chess, legalDests, toColor } from './chess.js';

  /**
   * A playable board: chessground draws it, chess.js enforces the rules.
   * Props:
   *   fen         starting position (default: initial position)
   *   orientation 'white' | 'black'
   *   onmove      called with the chess.js move object after each legal move
   */
  let { fen = undefined, orientation = 'white', onmove = () => {} } = $props();

  let el;
  let ground;
  // The board owns its game after mount; later prop changes do not reset it.
  const chess = new Chess(untrack(() => fen));

  function sync() {
    ground.set({
      fen: chess.fen(),
      turnColor: toColor(chess),
      check: chess.inCheck(),
      movable: { color: toColor(chess), dests: legalDests(chess) },
    });
  }

  onMount(() => {
    ground = Chessground(el, {
      fen: chess.fen(),
      orientation,
      coordinates: true,
      movable: { free: false, showDests: true },
      draggable: { showGhost: true },
      events: {
        move: (from, to) => {
          // Auto-queen for now; a promotion picker can come later.
          const move = chess.move({ from, to, promotion: 'q' });
          sync();
          if (move) onmove(move);
        },
      },
    });
    sync();
    return () => ground.destroy();
  });

  export function getFen() {
    return chess.fen();
  }

  export function reset() {
    chess.reset();
    sync();
  }
</script>

<div class="board-wrap">
  <div class="board" bind:this={el}></div>
</div>

<style>
  .board-wrap {
    width: min(100%, 560px, 70dvh);
    margin: 0 auto;
  }
  .board {
    width: 100%;
    aspect-ratio: 1;
  }
</style>
