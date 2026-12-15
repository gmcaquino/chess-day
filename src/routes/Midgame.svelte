<script>
  import TrainLayout from '../lib/TrainLayout.svelte';
  import PositionBoard from '../lib/PositionBoard.svelte';
  import BoardPlaceholder from '../lib/BoardPlaceholder.svelte';
  import RatingChange from '../lib/RatingChange.svelte';
  import SessionScore from '../lib/SessionScore.svelte';
  import { EMPTY_TALLY, addAnswer } from '../lib/session.js';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { nextPuzzle } from '../lib/pool.js';
  import { getEngine, EngineError } from '../lib/engine.js';
  import { generateCandidates } from '../lib/candidates.js';
  import { brushFor, hintToRuleOut, hintedCredit, midgamePosition, tacticLabels, DIFFICULTIES, difficultyRating, matchCandidate, movableDests } from '../lib/midgame.js';
  import { explainCandidate, linePositions, numberLine } from '../lib/explain.js';
  import { playResult } from '../lib/sound.js';
  import { shortcutKey, isNext } from '../lib/shortcuts.js';
  import PositionLinks from '../lib/PositionLinks.svelte';
  import { resetFlip } from '../lib/flip.svelte.js';
  import { addMiss, dueReviews, review, reviewPuzzle, INTERVALS } from '../lib/reviews.js';

  let puzzle = $state(null);
  let position = $state(null);
  let candidates = $state([]);
  let picked = $state(null);
  let hovered = $state(null);
  let change = $state(null);
  let tally = $state(EMPTY_TALLY);
  let status = $state('loading'); // loading | thinking | choose | answered | error
  let mode = $state('rated'); // 'rated' | 'review'
  let reviewNote = $state('');
  let errorKind = $state('load'); // 'load' | 'engine'
  let ruledOut = $state(null); // candidate crossed out by a hint
  let replay = $state(null); // { c, steps, ply } while stepping through a candidate's line
  let boardNote = $state(''); // after a move on the board that isn't one of the three
  let showAll = $state(false); // show all three candidates as arrows (after an off-list move)

  const shown = $derived(replay ? replay.steps[replay.ply] : null);

  function showLine(c) {
    replay = { c, steps: linePositions(position.fen, c.pv, 6), ply: 1 };
  }

  function stepLine(to) {
    if (replay) replay.ply = Math.max(0, Math.min(replay.steps.length - 1, to));
  }

  const rating = $derived(progress.save.ratings.midgame.rating);
  const due = $derived(dueReviews(progress.save.midgame.reviews));
  const difficulty = $derived(DIFFICULTIES[progress.save.midgame.difficulty] ? progress.save.midgame.difficulty : 'normal');

  function setDifficulty(level) {
    if (level === difficulty) return;
    progress.update((s) => {
      s.midgame.difficulty = level;
    });
    load();
  }

  const shapes = $derived.by(() => {
    const arrow = (c, brush) => ({ orig: c.uci.slice(0, 2), dest: c.uci.slice(2, 4), brush });
    if (replay) return replay.ply === 0 ? [arrow(replay.c, brushFor(replay.c))] : [];
    if (status === 'answered') return candidates.map((c) => arrow(c, brushFor(c)));
    const c = hovered ?? picked;
    if (c) return [arrow(c, 'blue')];
    return showAll ? candidates.filter((x) => x !== ruledOut).map((x) => arrow(x, 'blue')) : [];
  });

  async function load() {
    status = 'loading';
    resetFlip();
    picked = null;
    hovered = null;
    change = null;
    reviewNote = '';
    replay = null;
    ruledOut = null;
    boardNote = '';
    showAll = false;
    candidates = [];
    if (mode === 'review' && !due.length) mode = 'rated';
    try {
      const p = mode === 'review' ? reviewPuzzle(due[0]) : await nextPuzzle('midgame', difficultyRating(rating, difficulty), progress.save.solved);
      if (!p) throw new Error('No puzzles');
      puzzle = p;
      position = midgamePosition(p);
      status = 'thinking';
      candidates = await generateCandidates(getEngine(), position.fen, position.best);
      status = 'choose';
    } catch (e) {
      errorKind = e instanceof EngineError ? 'engine' : 'load';
      status = 'error';
    }
  }

  function hint() {
    if (status !== 'choose' || ruledOut) return;
    ruledOut = hintToRuleOut(candidates);
  }

  function choose(c) {
    if (status !== 'choose' || c === ruledOut) return;
    picked = c;
    status = 'answered';
    const credit = hintedCredit(c.credit, !!ruledOut);
    playResult(c.best || credit >= 0.5);
    tally = addAnswer(tally, c.best || credit >= 0.5);
    if (mode === 'review') {
      let left;
      progress.update((s) => {
        review(s.midgame.reviews, puzzle.id, c.best);
        left = s.midgame.reviews.find((r) => r.id === puzzle.id);
      });
      reviewNote = !c.best
        ? 'Missed again. It comes back tomorrow.'
        : left
          ? `Correct. Next review in ${INTERVALS[left.step]} days.`
          : 'Correct. This position is now retired from your reviews.';
      return;
    }
    change = progress.record('midgame', puzzle, credit);
    if (!c.best) progress.update((s) => {
      addMiss(s.midgame.reviews, puzzle);
    });
  }

  // Your side can move on the board while choosing; the move is matched to a candidate.
  const movable = $derived(status === 'choose' && !replay && position ? { color: position.color, dests: movableDests(position.fen) } : null);

  function playedOnBoard(from, to) {
    const c = matchCandidate(candidates, from, to);
    if (c && c !== ruledOut) {
      boardNote = '';
      choose(c);
    } else {
      boardNote = c ? 'That move was ruled out by the hint. Pick one of the other two.' : 'Pick one of the three marked moves.';
      showAll = true;
    }
  }

  function startReviews() {
    mode = 'review';
    load();
  }

  function startRated() {
    mode = 'rated';
    load();
  }

  const verdict = (c) => (c.best ? 'Best move' : c.credit >= 0.5 ? 'Decent' : 'Mistake');

  load();

  function onkey(e) {
    const k = shortcutKey(e);
    if (!k) return;
    const n = Number(k);
    if (status === 'choose' && n >= 1 && n <= candidates.length) choose(candidates[n - 1]);
    else if (status === 'choose' && k === 'h') hint();
    else if (replay && k === 'arrowright') stepLine(replay.ply + 1);
    else if (replay && k === 'arrowleft') stepLine(replay.ply - 1);
    else if (replay && k === 'escape') replay = null;
    else if ((status === 'choose' || status === 'answered') && isNext(k)) load();
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={onkey} />

<a class="back-link" href={href('home')}>&larr; Home</a>
<div class="head">
  <h1>Midgame</h1>
  <span class="rating">Rating {rating}</span>
</div>
<div class="modes">
  {#if mode === 'review'}
    <span class="mode-label">Review mode: {due.length} due. Reviews do not change your rating.</span>
    <button onclick={startRated}>Back to rated</button>
  {:else if due.length}
    <span class="mode-label">{due.length} review{due.length === 1 ? '' : 's'} due</span>
    <button onclick={startReviews}>Review now</button>
  {:else}
    <span class="mode-label aside">{progress.save.midgame.reviews.length ? `${progress.save.midgame.reviews.length} in your review queue, none due yet` : 'Missed positions come back here for review.'}</span>
  {/if}
</div>
{#if mode !== 'review'}
  <div class="difficulty">
    <span class="difficulty-label" id="difficulty-h">Difficulty</span>
    <div class="segmented" role="radiogroup" aria-labelledby="difficulty-h">
      {#each Object.entries(DIFFICULTIES) as [key, d] (key)}
        <button role="radio" aria-checked={difficulty === key} onclick={() => setDifficulty(key)}>{d.label}</button>
      {/each}
    </div>
  </div>
{/if}

{#if status === 'error'}
  {#if errorKind === 'engine'}
    <p class="error">The chess engine stopped responding on this browser. Try again, or reload the page.</p>
  {:else}
    <p class="error">Could not load a position. Check your connection and try again.</p>
  {/if}
  <button onclick={load}>Try again</button>
{:else if !position}
  <TrainLayout>
  {#snippet stage()}<BoardPlaceholder />{/snippet}
  {#snippet panel()}{/snippet}
  </TrainLayout>
{:else}
  <TrainLayout>
  {#snippet prompt()}
  <p class="task"><strong>{position.color === 'white' ? 'White' : 'Black'} to move.</strong> Which of these three is best? Play it on the board or pick it below.</p>
  {/snippet}
  {#snippet stage()}
  <PositionBoard fen={shown?.fen ?? position.fen} orientation={position.color} lastMove={shown ? shown.lastMove ?? position.lastMove : position.lastMove} {shapes} {movable} onmove={playedOnBoard} />
  {/snippet}
  {#snippet panel()}

  {#if status === 'thinking' || status === 'loading'}
    <div class="choices" aria-busy="true">
      {#each [0, 1, 2] as i (i)}<span class="choice skeleton"></span>{/each}
    </div>
    <p class="muted center small">Preparing candidate moves...</p>
  {:else}
    {#if boardNote && status === 'choose'}<p class="board-note" role="status">{boardNote}</p>{/if}
    <div class="choices">
      {#each candidates as c, i (c.uci)}
        <button
          class="choice"
          class:picked={picked === c}
          class:ruled-out={ruledOut === c && status === 'choose'}
          disabled={ruledOut === c && status === 'choose'}
          class:answered={status === 'answered'}
          class:best={status === 'answered' && c.best}
          class:ok={status === 'answered' && !c.best && c.credit >= 0.5}
          class:bad={status === 'answered' && !c.best && c.credit < 0.5}
          onmouseenter={() => (hovered = c)}
          onmouseleave={() => (hovered = null)}
          onfocus={() => (hovered = c)}
          onblur={() => (hovered = null)}
          onclick={() => choose(c)}
        >
          <span class="san">{c.san}</span>
          {#if status === 'choose' && ruledOut !== c}<kbd class="key">{i + 1}</kbd>{/if}
          {#if status === 'choose' && ruledOut === c}<span class="verdict">Ruled out</span>{/if}
          {#if status === 'answered'}
            <span class="verdict">{verdict(c)}</span>
            {#if picked === c}<span class="mine">Your pick</span>{/if}
          {/if}
        </button>
      {/each}
    </div>
  {/if}

  {#if status === 'answered'}
    <p class="result" class:good={picked.best} class:ok={!picked.best && picked.credit >= 0.5} class:bad={!picked.best && picked.credit < 0.5} aria-live="polite">
      {ruledOut ? 'With a hint. ' : ''}{picked.best ? 'Best move.' : picked.credit >= 0.5 ? 'Decent, but not the best.' : 'Mistake.'}
      <span class="detail">{picked.best ? `${picked.san} was the strongest choice.` : `The best move was ${candidates.find((c) => c.best)?.san}.`}</span>
    </p>
    {#if tacticLabels(puzzle.themes).length}
      <p class="idea"><span class="idea-label">Idea</span>{#each tacticLabels(puzzle.themes) as t (t)}<span class="chip">{t}</span>{/each}</p>
    {/if}
    {#if replay}
      <div class="replay" aria-live="polite">
        <p class="replay-title"><strong>{replay.c.san}</strong> line: {replay.ply === 0 ? 'start position' : numberLine(position.fen, replay.steps.slice(1, replay.ply + 1).map((s) => s.san))}</p>
        <div class="replay-controls">
          <button onclick={() => stepLine(replay.ply - 1)} disabled={replay.ply === 0}>&lsaquo; Back</button>
          <span class="count">{replay.ply} / {replay.steps.length - 1}</span>
          <button class="primary" onclick={() => stepLine(replay.ply + 1)} disabled={replay.ply === replay.steps.length - 1}>Next &rsaquo;</button>
          <button onclick={() => (replay = null)}>Back to position</button>
        </div>
      </div>
    {/if}
    <ul class="explain">
      {#each [...candidates].sort((a, b) => a.loss - b.loss) as c (c.uci)}
        {@const e = explainCandidate(position.fen, c)}
        <li class:best={c.best}>
          <div class="row">
            <strong>{c.san}</strong>
            <span class="tag">{verdict(c)}</span>
            <span class="eval">{e.evaluation}</span>
          </div>
          <p>{e.summary}</p>
          <p class="line">{e.line}</p>
          {#if c.pv.length > 1}<button class="show-line" onclick={() => showLine(c)} aria-pressed={replay?.c === c}>Show line</button>{/if}
        </li>
      {/each}
    </ul>
    <PositionLinks fen={position.fen} color={position.color} />
  {/if}

  <div class="bar">
    {#if reviewNote}
      <span class="review-note">{reviewNote}</span>
    {:else if change}
      <RatingChange label="Midgame" {...change} />
      <span class="credit">{Math.round(hintedCredit(picked.credit, !!ruledOut) * 100)}% credit{picked.best ? '' : '. Added to your reviews.'}</span>
    {:else}
      <span class="muted">Position rated {puzzle.rating}</span>
    {/if}
    <span class="actions">
      {#if status === 'choose'}<button onclick={hint} disabled={!!ruledOut}>Hint <kbd class="key">H</kbd></button>{/if}
      <button class:primary={status === 'answered'} onclick={load}>{status === 'answered' ? 'Next position' : 'Skip'} <kbd class="key">N</kbd></button>
    </span>
  </div>
  <SessionScore {tally} />
  {/snippet}
  </TrainLayout>
{/if}

<style>
  .idea { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; font-size: var(--fs-sm); }
  .idea-label { color: var(--muted); font-weight: 600; margin-right: 2px; }
  .head { display: flex; justify-content: space-between; align-items: baseline; max-width: var(--content); margin: 8px auto 4px; }
  h1 { margin: 0; }
  .rating { font-weight: 600; color: var(--text); font-variant-numeric: tabular-nums; }
  .task { max-width: var(--content); margin: 0 auto 12px; }
  .muted { color: var(--muted); }
  .center { text-align: center; }
  .error { color: var(--bad); }
  .small { font-size: var(--fs-sm); margin: 8px 0 0; }
  .choices, .result, .bar, .explain { width: 100%; }
  .choices { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; max-width: var(--content); margin: 12px auto 0; }
  .choice { position: relative; display: grid; gap: 2px; justify-items: center; align-content: center; padding: 10px 6px; height: auto; min-height: 64px; border-radius: 16px; }
  .choice .key { position: absolute; top: 6px; left: 8px; margin: 0; }
  .choice.skeleton { border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); animation: breathe 1.6s ease-in-out infinite; }
  @keyframes breathe { 50% { opacity: 0.5; } }
  .san { font-size: var(--fs-lg); font-weight: 700; letter-spacing: -0.01em; }
  .verdict { font-size: 0.8rem; font-weight: 600; color: var(--muted); }
  .mine { position: absolute; top: -9px; left: 50%; transform: translateX(-50%); padding: 0 8px; border-radius: 999px; font-size: 0.7rem; line-height: 18px; font-weight: 650; background: var(--text); color: var(--bg); white-space: nowrap; }
  .choice.answered { cursor: default; }
  .choice.answered:not(.picked):not(.best) { opacity: 0.7; }
  .choice.best { border-color: var(--accent); background: var(--accent-soft); }
  .choice.best .verdict { color: var(--accent); }
  .choice.ok { border-color: var(--warn); }
  .choice.ok .verdict { color: var(--warn); }
  .choice.bad { border-color: var(--bad); }
  .choice.bad .verdict { color: var(--bad); }
  .choice.picked { border-width: 2px; }
  .result { max-width: var(--content); margin: 14px auto 0; }
  .bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; max-width: var(--content); margin: 12px auto 0; }
  .credit { color: var(--muted); }
  .modes { display: flex; justify-content: space-between; align-items: center; gap: 8px; max-width: var(--content); margin: 0 auto 8px; flex-wrap: wrap; }
  .mode-label { font-size: 0.9rem; }
  .mode-label.aside { font-size: 1.05rem; }
  .difficulty { display: flex; align-items: center; gap: 10px; max-width: var(--content); margin: 0 auto 12px; }
  .difficulty-label { color: var(--muted); font-size: var(--fs-sm); font-weight: 550; }
  .difficulty .segmented button { min-height: 34px; padding: 0 12px; }
  .review-note { font-weight: 600; }
  .explain { list-style: none; padding: 0; max-width: var(--content); margin: 12px auto 0; display: grid; gap: 8px; }
  .explain li { padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
  .explain li.best { border-color: var(--good); }
  .explain .row { display: flex; gap: 8px; align-items: baseline; }
  .explain .tag { color: var(--muted); font-size: 0.85rem; }
  .explain .eval { margin-left: auto; font-weight: 700; font-variant-numeric: tabular-nums; }
  .explain p { margin: 4px 0 0; }
  .explain .line { color: var(--muted); font-size: var(--fs-sm); font-variant-numeric: tabular-nums; word-spacing: 0.15em; }
  .replay { display: grid; gap: 8px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
  .replay-title { margin: 0; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .replay-controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .count { min-width: 48px; text-align: center; color: var(--muted); font-variant-numeric: tabular-nums; }
  .replay { width: 100%; }
  .show-line { margin-top: 6px; min-height: 30px; padding: 0 10px; font-size: var(--fs-sm); }
  .choice.ruled-out { opacity: 0.45; text-decoration: line-through; cursor: not-allowed; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .board-note { max-width: var(--content); margin: 12px auto 0; color: var(--warn); font-weight: 600; font-size: var(--fs-sm); }
</style>
