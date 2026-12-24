<script>
  import { boardPrefs } from './settings.js';
  import { onMount } from 'svelte';
  import { oriented, resetFlip } from './flip.svelte.js';
  import { Chessground } from '@lichess-org/chessground';
  import { LineDrill } from './drill.js';
  import { bookIndex, isBookMove, mainContinuation } from './book.js';
  import { legalDests } from './chess.js';
  import { needsPromotion } from './promotion.js';
  import { playMove, playResult } from './sound.js';
  import PromotionPicker from './PromotionPicker.svelte';
  import VoiceButton from './VoiceButton.svelte';

  /**
   * Memory drill for one opening line: the player plays their side from memory.
   * Props: line { san }, color 'white' | 'black', onfinish({ mistakes })
   * Calls onstatus({ ply, status, expected, line }) after every step so the parent can show feedback.
   * With `openings`, any other book move switches the drill to that variation (status 'switched').
   */
  let { line, color = 'white', openings = null, onfinish = () => {}, onstatus = () => {} } = $props();

  let el;
  let ground;
  let drill;
  let picker;
  let shownFen; // last position drawn, for the move sound
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let gone = false; // restarted or closed: a drill that no longer exists must not report back

  function sync(movable = true) {
    const c = drill.chess;
    playMove(shownFen, c.fen());
    shownFen = c.fen();
    ground.set({
      fen: c.fen(),
      turnColor: c.turn() === 'w' ? 'white' : 'black',
      lastMove: drill.lastMove ?? undefined,
      check: c.inCheck(),
      movable: { color: movable && drill.playerTurn ? color : undefined, dests: movable ? legalDests(c) : new Map() },
    });
  }

  async function opponent() {
    while (!drill.done && !drill.playerTurn) {
      await wait(350);
      if (gone) return;
      drill.advance();
      sync(false);
    }
    if (drill.done) {
      sync(false);
      onstatus({ ply: drill.ply, status: 'done' });
      playResult(drill.mistakes === 0);
      onfinish({ mistakes: drill.mistakes });
    } else {
      sync();
      onstatus({ ply: drill.ply, status: 'your-move' });
    }
  }

  let busy = false;
  const voicePosition = () => (drill && !drill.done && drill.playerTurn && !busy ? { fen: drill.chess.fen() } : null);

  async function voiceMove(from, to, promotion) {
    busy = true;
    try {
      await onMove(from, to, promotion);
    } finally {
      busy = false;
    }
  }

  async function onMove(from, to, promotion) {
    if (!promotion && needsPromotion(drill.chess.fen(), from, to)) {
      promotion = await picker.ask(color);
      if (gone) return;
      if (!promotion) return sync();
    }
    const retried = drill.correcting;
    const r = drill.tryMove(from, to, promotion);
    if (r.result === 'illegal') return sync();
    if (r.result === 'also') {
      onstatus({ ply: drill.ply, status: 'also', note: r.note });
      return sync();
    }
    if (r.result === 'wrong') {
      // Taken back at once; the arrow stays until the player plays the right move.
      const sq = drill.expectedSquares();
      onstatus({ ply: drill.ply, status: 'wrong', expected: r.expected });
      if (!retried) playResult(false);
      sync();
      return ground.setAutoShapes([{ orig: sq[0], dest: sq[1], brush: 'green' }]);
    }
    ground.setAutoShapes([]);
    if (r.result === 'switched') {
      onstatus({ ply: drill.ply, status: 'switched', line: r.line });
    } else {
      onstatus({ ply: drill.ply, status: retried ? 'corrected' : r.result });
    }
    sync(false);
    await opponent();
  }

  $effect(() => {
    const o = oriented(color);
    ground?.set({ orientation: o });
  });

  onMount(() => {
    let switchLine = null;
    if (openings) {
      const index = bookIndex(openings);
      switchLine = (uci) => (isBookMove(index, uci.slice(0, -1), uci.at(-1)) ? mainContinuation(index, uci) : null);
    }
    drill = new LineDrill(line, color, switchLine);
    resetFlip();
    shownFen = drill.chess.fen();
    ground = Chessground(el, {
      orientation: oriented(color),
      coordinates: boardPrefs().coordinates,
      animation: { enabled: boardPrefs().animation },
      movable: { free: false, showDests: boardPrefs().showDests },
      events: { move: (from, to) => onMove(from, to) },
    });
    sync(false);
    opponent();
    return () => {
      gone = true;
      ground.destroy();
    };
  });
</script>

<div class="board-wrap">
  <div class="board" bind:this={el}></div>
  <PromotionPicker bind:this={picker} />
  <VoiceButton position={voicePosition} onmove={voiceMove} />
</div>

<style>
  .board-wrap { position: relative; width: var(--board-size); margin: 0 auto; }
  .board { width: 100%; aspect-ratio: 1; }
</style>
