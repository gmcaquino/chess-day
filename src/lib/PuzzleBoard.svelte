<script>
  import { boardPrefs } from './settings.js';
  import { onMount } from 'svelte';
  import { oriented, resetFlip } from './flip.svelte.js';
  import { Chessground } from '@lichess-org/chessground';
  import { PuzzleSession } from './puzzle.js';
  import { legalDests } from './chess.js';
  import { needsPromotion } from './promotion.js';
  import PromotionPicker from './PromotionPicker.svelte';
  import VoiceButton from './VoiceButton.svelte';
  import { playMove, playResult } from './sound.js';

  /**
   * Plays one Lichess-style puzzle.
   * Props:
   *   puzzle   { id, fen, moves, rating, themes }
   *   onfinish called once with { solved: boolean, mistakes }
   *            (solved = found every move without a mistake)
   * Exposes: hint(), giveUp()
   */
  let { puzzle, onfinish = () => {} } = $props();

  let el;
  let ground;
  let session;
  let picker;
  let status = $state('loading'); // 'loading' | 'play' | 'wrong' | 'correct' | 'solved' | 'failed'
  let finished = false;
  let shownFen; // last position drawn, for the move sound

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function sync(movable = true) {
    const chess = session.chess;
    playMove(shownFen, chess.fen());
    shownFen = chess.fen();
    ground.set({
      fen: chess.fen(),
      turnColor: chess.turn() === 'w' ? 'white' : 'black',
      lastMove: session.lastMove,
      check: chess.inCheck(),
      movable: { color: movable && !session.done ? session.color : undefined, dests: movable ? legalDests(chess) : new Map() },
    });
  }

  function finish(solved) {
    if (finished) return;
    finished = true;
    onfinish({ solved, mistakes: session.mistakes });
  }

  let busy = false;
  const voicePosition = () => (session && !session.done && !busy && status !== 'loading' && session.chess.turn() === session.color[0] ? { fen: session.chess.fen() } : null);

  async function voiceMove(from, to, promotion) {
    busy = true;
    try {
      await onUserMove(from, to, promotion);
    } finally {
      busy = false;
    }
  }

  async function onUserMove(from, to, promotion) {
    if (!promotion && needsPromotion(session.chess.fen(), from, to)) {
      promotion = await picker.ask(session.color);
      if (!promotion) return sync();
    }
    const r = session.tryMove(from, to, promotion);
    if (r.result === 'illegal') return sync();
    if (r.result === 'wrong') {
      status = 'wrong';
      playResult(false);
      sync(false);
      await wait(500);
      sync();
      // A first mistake means the puzzle counts as failed, but the player can keep trying.
      finish(false);
      return;
    }
    sync(false);
    if (r.result === 'solved') {
      if (r.reply) {
        await wait(300);
        sync(false);
      }
      status = 'solved';
      playResult(true);
      finish(session.mistakes === 0);
      return;
    }
    status = 'correct';
    await wait(400); // let the player see their move before the reply lands
    sync();
  }

  onMount(() => {
    session = new PuzzleSession(puzzle);
    shownFen = puzzle.fen;
    resetFlip();
    ground = Chessground(el, {
      fen: puzzle.fen,
      orientation: oriented(session.color),
      coordinates: boardPrefs().coordinates,
      animation: { enabled: boardPrefs().animation },
      movable: { free: false, showDests: boardPrefs().showDests },
      draggable: { showGhost: true },
      events: { move: (from, to) => onUserMove(from, to) },
    });
    // Show the starting position, then animate the opponent's setup move.
    setTimeout(() => {
      sync();
      status = 'play';
    }, 350);
    return () => ground.destroy();
  });

  $effect(() => {
    const o = oriented(session?.color ?? 'white');
    if (session) ground?.set({ orientation: o });
  });

  export function hint() {
    const h = session?.hint();
    if (h) ground.setShapes([{ orig: h[0], brush: 'green' }]);
  }

  export function giveUp() {
    if (!session || session.done) return;
    session.mistakes++;
    finish(false);
    const moves = session.revealAll();
    status = 'failed';
    ground.setShapes([]);
    sync(false);
    return moves;
  }

  export function getStatus() {
    return status;
  }
</script>

<div class="board-wrap" data-status={status}>
  <div class="board" bind:this={el}></div>
  <PromotionPicker bind:this={picker} />
  <VoiceButton position={voicePosition} onmove={voiceMove} />
</div>

<style>
  .board-wrap {
    position: relative;
    width: var(--board-size);
    margin: 0 auto;
    border-radius: 4px;
    transition: box-shadow 0.2s;
  }
  .board-wrap[data-status='wrong'] { box-shadow: 0 0 0 4px var(--bad); }
  .board-wrap[data-status='solved'] { box-shadow: 0 0 0 4px var(--good); }
  .board { width: 100%; aspect-ratio: 1; }
</style>
