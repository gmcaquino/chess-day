<script>
  import { boardPrefs } from './settings.js';
  import { playMove, playResult } from './sound.js';
  import { onMount } from 'svelte';
  import { oriented, resetFlip } from './flip.svelte.js';
  import { Chessground } from '@lichess-org/chessground';
  import { Chess } from 'chess.js';
  import RatingChange from './RatingChange.svelte';
  import SessionScore from './SessionScore.svelte';
  import { EMPTY_TALLY, addAnswer } from './session.js';
  import TrainLayout from './TrainLayout.svelte';
  import BoardVerdict from './BoardVerdict.svelte';
  import { legalDests } from './chess.js';
  import { needsPromotion } from './promotion.js';
  import PromotionPicker from './PromotionPicker.svelte';
  import { getEngine } from './engine.js';
  import { scoreToCp } from './uci.js';
  import { moveNote } from './moveNotes.js';
  import { progress } from './progress.svelte.js';
  import { shortcutKey, isNext } from './shortcuts.js';
  import { movesText } from './openings.js';
  import { alsoSafe } from './data/cheese.js';
  import { bookAlternatives, gradeAnswer, nextQuestion, questionPosition, withHint } from './quiz.js';

  /** Best-reply quiz. Props: lines (to ask from), openings (all lines), heading (snippet above the question) */
  let { lines, openings, heading } = $props();

  let el;
  let ground;
  let picker;
  let question = $state(null);
  let pos = $state(null);
  let result = $state(null); // { played, grade, note, change }
  let miss = $state(null); // { played, corrected } once a first answer is off the line and not a book move
  let hinted = $state(false);
  let tally = $state(EMPTY_TALLY);
  const line = $derived(question ? lines.find((l) => l.id === question.lineId) : null);
  const TONES = { book: 'good', alternative: 'ok', sound: 'ok', mistake: 'bad', shown: 'bad' };
  const correcting = $derived(!!miss && !miss.corrected); // the line's move is still to be played
  const checking = $derived(!!miss && !result); // the engine is still grading it
  const feedback = $derived.by(() => {
    if (!miss && !result) return null;
    const carryOn = correcting ? ` Play ${pos.answer.san} to carry on.` : '';
    // Not graded yet: it may still turn out to be a sound move.
    if (!result) return { tone: 'ok', headline: `${miss.played}.`, detail: `Not the line's move.${carryOn}` };
    return {
      tone: TONES[result.grade.kind],
      headline: result.grade.kind === 'shown' ? 'Answer shown.' : `${result.played}.`,
      detail: result.grade.verdict + carryOn,
    };
  });

  async function engineLoss(fen, answerUci, playedUci) {
    try {
      const { lines: graded } = await getEngine().analyse(fen, { depth: 12, searchMoves: [answerUci, playedUci] });
      const cp = new Map(graded.map((l) => [l.pv[0], scoreToCp(l.score)]));
      if (!cp.has(answerUci) || !cp.has(playedUci)) return null;
      return Math.max(0, cp.get(answerUci) - cp.get(playedUci));
    } catch {
      return null;
    }
  }

  const arrow = (answer) => ({ orig: answer.from, dest: answer.to, brush: 'green' });

  /** The board asking for the current question's move; also takes a move back. */
  function asking() {
    const c = new Chess(pos.fen);
    return {
      fen: pos.fen,
      turnColor: question.side,
      lastMove: pos.lastMove,
      check: c.inCheck(),
      movable: { color: question.side, dests: legalDests(c) },
    };
  }

  const LOCKED = { color: undefined, dests: new Map() };

  async function onMove(from, to) {
    // The question can't change while grading, but the screen can be left.
    const q = question;
    const p = pos;
    let promotion;
    if (needsPromotion(p.fen, from, to)) {
      promotion = await picker.ask(q.side);
      if (question !== q || (result && !miss)) return; // skipped or shown meanwhile
      if (!promotion) return ground.set(asking());
    }
    const chess = new Chess(p.fen);
    const m = chess.move({ from, to, promotion: promotion ?? 'q' });
    const played = m.from + m.to + (m.promotion || '');
    const after = { fen: chess.fen(), turnColor: chess.turn() === 'w' ? 'white' : 'black', lastMove: [m.from, m.to], check: chess.inCheck(), movable: LOCKED };
    if (miss) {
      // Only the line's move carries on; the first answer is the one that counts.
      if (played !== p.answer.uci) return ground.set(asking());
      playMove(p.fen, after.fen);
      ground.setAutoShapes([]);
      ground.set(after);
      miss = { ...miss, corrected: true };
      return;
    }
    // Trap and Defend it lines stand alone: other book moves would lead away from them.
    const alternatives = bookAlternatives(line.trap || line.defend ? [line] : openings, line.san.slice(0, q.ply));
    if (alsoSafe(line, q.ply, m.san)) alternatives.set(m.san, '');
    const known = m.san === p.answer.san || alternatives.has(m.san);
    const hadHint = hinted;
    let loss = null;
    if (known) {
      playMove(p.fen, after.fen);
      ground.set({ movable: LOCKED });
    } else {
      // Take it back and show the move now; grading runs behind.
      miss = { played: m.san, corrected: false };
      playResult(false);
      ground.set(asking());
      ground.setAutoShapes([arrow(p.answer)]);
      loss = await engineLoss(p.fen, p.answer.uci, played);
    }
    const raw = gradeAnswer({ playedSan: m.san, answerSan: p.answer.san, alternatives, engineLoss: loss });
    const grade = hadHint ? withHint(raw) : raw;
    const change = progress.record('openings', q, grade.score);
    const right = grade.kind === 'book' || grade.score >= 0.5;
    if (known) {
      playResult(right);
      ground.setAutoShapes(grade.kind === 'book' ? [] : [arrow(p.answer)]);
    }
    tally = addAnswer(tally, right);
    result = { played: m.san, grade, change, note: moveNote(p.fen, p.answer.san) };
  }

  /** Nudge: highlight the piece that moves next. Caps the answer at half credit. */
  function hint() {
    if (!question || result || miss || hinted) return;
    hinted = true;
    ground.setAutoShapes([{ orig: pos.answer.from, brush: 'green' }]);
  }

  /** Give up on this question: show the book move and count it as a miss. */
  function reveal() {
    if (!question || result || miss) return;
    ground.set({ movable: LOCKED });
    ground.setAutoShapes([arrow(pos.answer)]);
    const change = progress.record('openings', question, 0);
    playResult(false);
    tally = addAnswer(tally, false);
    result = { played: null, grade: { kind: 'shown', score: 0, verdict: 'Counts as a miss.' }, change, note: moveNote(pos.fen, pos.answer.san) };
  }

  function load() {
    result = null;
    miss = null;
    hinted = false;
    resetFlip();
    question = nextQuestion(lines, progress.save.solved);
    if (!question) return;
    const l = lines.find((x) => x.id === question.lineId);
    pos = questionPosition(l, question.ply);
    ground?.setAutoShapes([]);
    ground?.set({ ...asking(), orientation: question.side });
  }

  $effect(() => {
    const o = oriented(question?.side ?? 'white');
    if (question) ground?.set({ orientation: o });
  });

  onMount(() => {
    ground = Chessground(el, {
      coordinates: boardPrefs().coordinates,
      animation: { enabled: boardPrefs().animation },
      movable: { free: false, showDests: boardPrefs().showDests },
      events: { move: onMove },
    });
    load();
    return () => ground.destroy();
  });

  function onkey(e) {
    const k = shortcutKey(e);
    if (!k || correcting || checking || !question) return;
    if (isNext(k)) load(); // next question, or skip it unrated before answering
    else if (k === 's' && !result) reveal();
    else if (k === 'h' && !result) hint();
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="quiz">
  <TrainLayout>
  {#snippet prompt()}
  {@render heading()}
  {#if question && line}
    <p class="prompt">
      <strong>{line.name}</strong><br />
      <span class="muted">{question.ply ? movesText(line.san.slice(0, question.ply)) : 'Starting position'}</span><br />
      {question.side === 'white' ? 'White' : 'Black'} to move: play the next move of the line.
    </p>
  {/if}
  {/snippet}
  {#snippet verdict()}<BoardVerdict {feedback} />{/snippet}
  {#snippet stage()}
  <div class="board-wrap"><div class="board" bind:this={el}></div><PromotionPicker bind:this={picker} /></div>
  {/snippet}
  {#snippet panel()}
  <div class="note" aria-live="polite">
    {#if checking}
      <p class="muted">Checking your move...</p>
    {:else if result}
      {#if result.grade.name}<p>{result.played} is the {result.grade.name}.</p>{/if}
      {#if result.grade.kind !== 'book'}<p>The line continues <strong>{pos.answer.san}</strong>{miss?.corrected ? '' : ' (green arrow)'}.</p>{/if}
      <p>{pos.answer.san}: {result.note}</p>
      <div class="row">
        <RatingChange label="Openings" {...result.change} />
        {#if !correcting}<button class="primary" onclick={load}>Next question <kbd class="key">N</kbd></button>{/if}
      </div>
      <SessionScore {tally} />
    {:else if question}
      <p class="muted">{hinted ? 'Hint: the highlighted piece moves next. A correct answer now earns half credit.' : `Quiz rating ${question.rating}. A known alternative earns partial credit.`}</p>
      <div class="row start">
        <button onclick={hint} disabled={hinted}>Hint <kbd class="key">H</kbd></button>
        <button onclick={reveal}>Show answer <kbd class="key">S</kbd></button>
        <button onclick={load}>Skip <kbd class="key">N</kbd></button>
      </div>
      <SessionScore {tally} />
    {/if}
  </div>
  {/snippet}
  </TrainLayout>
</div>

<style>
  .quiz { width: 100%; max-width: var(--content); margin: 0 auto; display: grid; gap: 10px; }
  p { margin: 0; }
  .prompt { line-height: 1.5; }
  .muted { color: var(--muted); }
  .board-wrap { position: relative; width: var(--board-size); margin: 0 auto; }
  .board { width: 100%; aspect-ratio: 1; }
  .note { display: grid; gap: 10px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); min-height: 60px; }
  .row { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
  .row.start { justify-content: flex-start; }
</style>
