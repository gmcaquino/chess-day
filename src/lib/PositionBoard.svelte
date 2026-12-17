<script>
  import { boardPrefs } from './settings.js';
  import { onMount } from 'svelte';
  import { Chessground } from '@lichess-org/chessground';
  import { oriented } from './flip.svelte.js';
  import VoiceButton from './VoiceButton.svelte';

  /**
   * A board with optional arrows. View-only unless `movable` is set.
   * Props: fen, orientation, lastMove ([from, to]), shapes (chessground DrawShape[]),
   *   movable  { color: 'white' | 'black', dests: Map } to let that side drag or tap-tap a move
   *   onmove   called with (from, to, promotion?) when a move is played (voice moves pass
   *            the promotion piece when one was said); the board then springs
   *            back to `fen`, so the parent decides what the move means.
   */
  let { fen, orientation = 'white', lastMove = undefined, shapes = [], movable = null, onmove = () => {} } = $props();

  function movableConfig(m) {
    // Chessground binds pointer events only when created without viewOnly, so the
    // board is never viewOnly; a non-movable board just has nothing to select or drag.
    return m
      ? { movable: { free: false, color: m.color, dests: m.dests, showDests: boardPrefs().showDests }, turnColor: m.color, selectable: { enabled: true }, draggable: { enabled: true } }
      : { movable: { color: undefined, dests: new Map() }, selectable: { enabled: false }, draggable: { enabled: false } };
  }

  let el;
  let ground;
  // Once the board has taken a move, keep the mic in place (disabled between turns) so the layout doesn't jump.
  let everMovable = $state(false);
  $effect(() => {
    if (movable) everMovable = true;
  });
  const voicePosition = () => (movable ? { fen, dests: movable.dests } : null);

  onMount(() => {
    ground = Chessground(el, {
      fen,
      orientation: oriented(orientation),
      lastMove,
      ...movableConfig(movable),
      events: {
        move: (from, to) => {
          onmove(from, to);
          // Spring back: the parent shows the result (or keeps the position).
          ground?.set({ fen, lastMove, ...movableConfig(movable) });
        },
      },
      coordinates: boardPrefs().coordinates,
      animation: { enabled: boardPrefs().animation },
      drawable: { enabled: false, visible: true },
    });
    return () => ground.destroy();
  });

  $effect(() => {
    ground?.set({ fen, orientation: oriented(orientation), lastMove, ...movableConfig(movable) });
  });

  $effect(() => {
    ground?.setAutoShapes(shapes);
  });
</script>

<div class="board-wrap" data-fen={fen}>
  <div class="board" bind:this={el}></div>
  {#if everMovable}<VoiceButton position={voicePosition} onmove={(from, to, promotion) => onmove(from, to, promotion)} />{/if}
</div>

<style>
  .board-wrap { width: var(--board-size); margin: 0 auto; }
  .board { width: 100%; aspect-ratio: 1; }
</style>
