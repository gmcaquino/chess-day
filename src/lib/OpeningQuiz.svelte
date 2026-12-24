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
  import { bookAlternatives, gradeAnswer, nextQuestion, questionPosition, withHint } from './quiz.js';

  /** Best-reply quiz over the study list. Props: lines (study lines), openings (all lines) */
  let { lines, openings } = $props();

  let el;
  let ground;
  let picker;
  let question = $state(null);
  let pos = $state(null);
  let result = $state(null); // { played, grade, note, change }
  let checking = $state(false);
  let hinted = $state(false);
  let tally = $state(EMPTY_TALLY);
  const line = $derived(question ? lines.find((l) => l.id === question.lineId) : null);
  const TONES = { book: 'good', alternative: 'ok', sound: 'ok', mistake: 'bad', shown: 'bad' };
  const feedback = $derived(
    result && {
      tone: TONES[result.grade.kind],
      headline: result.grade.kind === 'shown' ? 'Answer shown.' : `${result.played}.`,
      detail: result.grade.verdict,
    },
  );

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

  async function onMove(from, to) {
    let promotion;
    if (needsPromotion(pos.fen, from, to)) {
      promotion = await picker.ask(question.side);
      if (!promotion) {
        ground.set({ fen: pos.fen, movable: { color: question.side, dests: legalDests(new Chess(pos.fen)) } });
        return;
      }
    }
    const chess = new Chess(pos.fen);
    const m = chess.move({ from, to, promotion: promotion ?? 'q' });
    playMove(pos.fen, chess.fen());
    ground.set({ movable: { color: undefined, dests: new Map() } });
    const prefix = line.san.slice(0, question.ply);
    const alternatives = bookAlternatives(openings, prefix);
    let loss = null;
    const played = m.from + m.to + (m.promotion || '');
    if (m.san !== pos.answer.san && !alternatives.has(m.san)) {
      checking = true;
      loss = await engineLoss(pos.fen, pos.answer.uci, played);
      checking = false;
    }
    const raw = gradeAnswer({ playedSan: m.san, answerSan: pos.answer.san, alternatives, engineLoss: loss });
    const grade = hinted ? withHint(raw) : raw;
    const change = progress.record('openings', question, grade.score);
    playResult(grade.kind === 'book' || grade.score >= 0.5);
    tally = addAnswer(tally, grade.kind === 'book' || grade.score >= 0.5);
    ground.setAutoShapes(grade.kind === 'book' ? [] : [{ orig: pos.answer.from, dest: pos.answer.to, brush: 'green' }]);
    result = { played: m.san, grade, change, note: moveNote(pos.fen, pos.answer.san) };
  }

  /** Nudge: highlight the piece that moves next. Caps the answer at half credit. */
  function hint() {
    if (!question || result || checking || hinted) return;
    hinted = true;
    ground.setAutoShapes([{ orig: pos.answer.from, brush: 'green' }]);
  }

  /** Give up on this question: show the book move and count it as a miss. */
  function reveal() {
    if (!question || result || checking) return;
    ground.set({ movable: { color: undefined, dests: new Map() } });
    ground.setAutoShapes([{ orig: pos.answer.from, dest: pos.answer.to, brush: 'green' }]);
    const change = progress.record('openings', question, 0);
    playResult(false);
    tally = addAnswer(tally, false);
    result = { played: null, grade: { kind: 'shown', score: 0, verdict: 'Counts as a miss.' }, change, note: moveNote(pos.fen, pos.answer.san) };
  }

  function load() {
    result = null;
    hinted = false;
    resetFlip();
    question = nextQuestion(lines, progress.save.solved);
    if (!question) return;
    const l = lines.find((x) => x.id === question.lineId);
    pos = questionPosition(l, question.ply);
    const c = new Chess(pos.fen);
    ground?.setAutoShapes([]);
    ground?.set({
      fen: pos.fen,
      orientation: question.side,
      turnColor: question.side,
      lastMove: pos.lastMove,
      check: c.inCheck(),
      movable: { color: question.side, dests: legalDests(c) },
    });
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
    if (!k || checking || !question) return;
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
      {#if result.grade.kind !== 'book'}<p>The line continues <strong>{pos.answer.san}</strong> (green arrow).</p>{/if}
      <p>{pos.answer.san}: {result.note}</p>
      <div class="row">
        <RatingChange label="Openings" {...result.change} />
        <button class="primary" onclick={load}>Next question <kbd class="key">N</kbd></button>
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
  .quiz { max-width: var(--content); margin: 0 auto; display: grid; gap: 10px; }
  p { margin: 0; }
  .prompt { line-height: 1.5; }
  .muted { color: var(--muted); }
  .board-wrap { position: relative; width: var(--board-size); margin: 0 auto; }
  .board { width: 100%; aspect-ratio: 1; }
  .note { display: grid; gap: 10px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); min-height: 60px; }
  .row { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
  .row.start { justify-content: flex-start; }
</style>
