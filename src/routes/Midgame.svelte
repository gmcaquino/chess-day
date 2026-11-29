<script>
  import TrainLayout from '../lib/TrainLayout.svelte';
  import PositionBoard from '../lib/PositionBoard.svelte';
  import RatingChange from '../lib/RatingChange.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { nextPuzzle } from '../lib/pool.js';
  import { getEngine, EngineError } from '../lib/engine.js';
  import { generateCandidates } from '../lib/candidates.js';
  import { brushFor, midgamePosition } from '../lib/midgame.js';
  import { explainCandidate } from '../lib/explain.js';
  import { addMiss, dueReviews, review, reviewPuzzle, INTERVALS } from '../lib/reviews.js';

  let puzzle = $state(null);
  let position = $state(null);
  let candidates = $state([]);
  let picked = $state(null);
  let hovered = $state(null);
  let change = $state(null);
  let status = $state('loading'); // loading | thinking | choose | answered | error
  let mode = $state('rated'); // 'rated' | 'review'
  let reviewNote = $state('');
  let errorKind = $state('load'); // 'load' | 'engine'

  const rating = $derived(progress.save.ratings.midgame.rating);
  const due = $derived(dueReviews(progress.save.midgame.reviews));

  const shapes = $derived.by(() => {
    const arrow = (c, brush) => ({ orig: c.uci.slice(0, 2), dest: c.uci.slice(2, 4), brush });
    if (status === 'answered') return candidates.map((c) => arrow(c, brushFor(c)));
    const c = hovered ?? picked;
    return c ? [arrow(c, 'blue')] : [];
  });

  async function load() {
    status = 'loading';
    picked = null;
    hovered = null;
    change = null;
    reviewNote = '';
    candidates = [];
    if (mode === 'review' && !due.length) mode = 'rated';
    try {
      const p = mode === 'review' ? reviewPuzzle(due[0]) : await nextPuzzle('midgame', rating, progress.save.solved);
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

  function choose(c) {
    if (status !== 'choose') return;
    picked = c;
    status = 'answered';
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
    change = progress.record('midgame', puzzle, c.credit);
    if (!c.best) progress.update((s) => {
      addMiss(s.midgame.reviews, puzzle);
    });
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
</script>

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
    <span class="mode-label muted">{progress.save.midgame.reviews.length ? `${progress.save.midgame.reviews.length} in your review queue, none due yet` : 'Missed positions come back here for review.'}</span>
  {/if}
</div>

{#if status === 'error'}
  {#if errorKind === 'engine'}
    <p class="error">The chess engine stopped responding on this browser. Try again, or reload the page.</p>
  {:else}
    <p class="error">Could not load a position. Check your connection and try again.</p>
  {/if}
  <button onclick={load}>Try again</button>
{:else if !position}
  <p class="muted">Loading position...</p>
{:else}
  <TrainLayout>
  {#snippet prompt()}
  <p class="task"><strong>{position.color === 'white' ? 'White' : 'Black'} to move.</strong> Which of these three is best?</p>
  {/snippet}
  {#snippet stage()}
  <PositionBoard fen={position.fen} orientation={position.color} lastMove={position.lastMove} {shapes} />
  {/snippet}
  {#snippet panel()}

  {#if status === 'thinking' || status === 'loading'}
    <p class="muted center">Preparing candidate moves...</p>
  {:else}
    <div class="choices">
      {#each candidates as c (c.uci)}
        <button
          class="choice"
          class:picked={picked === c}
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
          {#if status === 'answered'}
            <span class="verdict">{verdict(c)}{picked === c ? ' (your pick)' : ''}</span>
          {/if}
        </button>
      {/each}
    </div>
  {/if}

  {#if status === 'answered'}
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
        </li>
      {/each}
    </ul>
  {/if}

  <div class="bar">
    {#if reviewNote}
      <span class="review-note">{reviewNote}</span>
    {:else if change}
      <RatingChange label="Midgame" {...change} />
      <span class="credit">{Math.round(picked.credit * 100)}% credit{picked.best ? '' : '. Added to your reviews.'}</span>
    {:else}
      <span class="muted">Position rated {puzzle.rating}</span>
    {/if}
    <button class:primary={status === 'answered'} onclick={load}>{status === 'answered' ? 'Next position' : 'Skip'}</button>
  </div>
  {/snippet}
  </TrainLayout>
{/if}

<style>
  .head { display: flex; justify-content: space-between; align-items: baseline; max-width: var(--content); margin: 8px auto 4px; }
  h1 { margin: 0; }
  .rating { font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
  .task { max-width: var(--content); margin: 0 auto 12px; }
  .muted { color: var(--muted); }
  .center { text-align: center; }
  .error { color: #c0392b; }
  .choices { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; max-width: var(--content); margin: 12px auto 0; }
  .choice { display: grid; gap: 2px; justify-items: center; padding: 10px 6px; height: auto; min-height: 56px; }
  .san { font-size: 1.2rem; font-weight: 700; }
  .verdict { font-size: 0.8rem; color: var(--muted); }
  .choice.picked { outline: 2px solid var(--accent); }
  .choice.best { border-color: #2e8b57; background: color-mix(in srgb, #2e8b57 12%, var(--surface)); }
  .choice.ok { border-color: #d4a017; }
  .choice.bad { border-color: #c0392b; }
  .bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; max-width: var(--content); margin: 12px auto 0; }
  .credit { color: var(--muted); }
  .modes { display: flex; justify-content: space-between; align-items: center; gap: 8px; max-width: var(--content); margin: 0 auto 8px; flex-wrap: wrap; }
  .mode-label { font-size: 0.9rem; }
  .review-note { font-weight: 600; }
  .explain { list-style: none; padding: 0; max-width: var(--content); margin: 12px auto 0; display: grid; gap: 8px; }
  .explain li { padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
  .explain li.best { border-color: #2e8b57; }
  .explain .row { display: flex; gap: 8px; align-items: baseline; }
  .explain .tag { color: var(--muted); font-size: 0.85rem; }
  .explain .eval { margin-left: auto; font-weight: 700; font-variant-numeric: tabular-nums; }
  .explain p { margin: 4px 0 0; }
  .explain .line { color: var(--muted); font-size: 0.9rem; font-family: ui-monospace, monospace; }
  .primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
</style>
