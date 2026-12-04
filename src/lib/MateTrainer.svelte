<script>
  import BoardPlaceholder from './BoardPlaceholder.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import PuzzleBoard from './PuzzleBoard.svelte';
  import RatingChange from './RatingChange.svelte';
  import SessionScore from './SessionScore.svelte';
  import { EMPTY_TALLY, addAnswer } from './session.js';
  import { progress } from './progress.svelte.js';
  import { shortcutKey, isNext } from './shortcuts.js';
  import PositionLinks from './PositionLinks.svelte';
  import { midgamePosition } from './midgame.js';
  import { solutionText } from './puzzle.js';
  import { nextPuzzle } from './pool.js';
  import { addMiss, dueReviews, review, reviewPuzzle, INTERVALS } from './reviews.js';
  import { mateLength, patternsOf } from './data/patterns.js';

  /**
   * Rated checkmate puzzles. `chooseSet(rating)` picks which puzzle set to draw from,
   * so the same trainer serves the rated mix and pattern practice.
   * With `reviewing`, it serves due puzzles from the review queue instead (unrated)
   * and calls `onreviewsdone` when none are left.
   */
  let { chooseSet, reviewing = false, onreviewsdone = () => {} } = $props();

  let puzzle = $state(null);
  let puzzleBoard;
  let change = $state(null);
  let tally = $state(EMPTY_TALLY);
  let outcome = $state(null);
  let practice = $state(false); // replaying a missed puzzle, unrated
  let error = $state('');
  let reviewNote = $state('');
  let key = $state(0);
  const start = $derived(puzzle ? midgamePosition(puzzle) : null); // the position the player faced
  const solution = $derived(puzzle ? solutionText(puzzle) : '');

  const rating = $derived(progress.save.ratings.checkmate.rating);
  const mateIn = $derived(puzzle ? mateLength(puzzle.themes) : null);
  const patterns = $derived(puzzle ? patternsOf(puzzle.themes) : []);

  async function load() {
    change = null;
    outcome = null;
    practice = false;
    error = '';
    reviewNote = '';
    puzzle = null;
    try {
      let p;
      if (reviewing) {
        const due = dueReviews(progress.save.checkmate.reviews);
        if (!due.length) return onreviewsdone();
        p = reviewPuzzle(due[0]);
      } else {
        p = await nextPuzzle(chooseSet(rating), rating, progress.save.solved);
      }
      if (!p) throw new Error('No puzzles found');
      puzzle = p;
      key++;
    } catch {
      error = 'Could not load a puzzle. Check your connection and try again.';
    }
  }

  /** Replay the same puzzle after a miss; the retry is not rated. */
  function retry() {
    if (outcome !== 'failed') return;
    practice = true;
    outcome = null;
    key++;
  }

  function finished({ solved }) {
    outcome = solved ? 'solved' : 'failed';
    if (practice) return;
    tally = addAnswer(tally, solved);
    if (reviewing) {
      let left;
      progress.update((s) => {
        review(s.checkmate.reviews, puzzle.id, solved);
        left = s.checkmate.reviews.find((r) => r.id === puzzle.id);
      });
      reviewNote = !solved
        ? 'Missed again. It comes back tomorrow.'
        : left
          ? `Correct. Next review in ${INTERVALS[left.step]} days.`
          : 'Correct. This puzzle is now retired from your reviews.';
      return;
    }
    change = progress.record('checkmate', puzzle, solved ? 1 : 0);
    progress.update((s) => {
      if (!solved) addMiss(s.checkmate.reviews, puzzle);
      for (const p of patterns) {
        const stat = (s.checkmate.patternsSeen[p.theme] ||= { solved: 0, failed: 0 });
        stat[solved ? 'solved' : 'failed']++;
      }
    });
  }

  load();

  function onkey(e) {
    const k = shortcutKey(e);
    if (!k || !puzzle || error) return;
    if (k === 'h' && !outcome) puzzleBoard?.hint();
    else if (k === 's' && !outcome) puzzleBoard?.giveUp();
    else if (k === 'r' && outcome === 'failed') retry();
    else if (isNext(k)) load();
    else return;
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={onkey} />

{#if error}
  <p class="error">{error}</p>
  <button onclick={load}>Try again</button>
{:else if !puzzle}
  <TrainLayout>
  {#snippet stage()}<BoardPlaceholder label="Loading puzzle" />{/snippet}
  {#snippet panel()}{/snippet}
  </TrainLayout>
{:else}
  <TrainLayout>
  {#snippet prompt()}
  <p class="task">
    <strong>{puzzle.fen.split(' ')[1] === 'w' ? 'Black' : 'White'} to move</strong>: find mate in {mateIn}.
  </p>
  {/snippet}
  {#snippet stage()}
  {#key key}
    <PuzzleBoard bind:this={puzzleBoard} {puzzle} onfinish={finished} />
  {/key}
  {/snippet}
  {#snippet panel()}
  <div class="bar">
    {#if practice}
      <span class="muted">Practice try, not rated.</span>
    {:else if reviewNote}
      <span class="review-note">{reviewNote}</span>
    {:else if change}
      <RatingChange label="Checkmate" {...change} />
      {#if outcome === 'failed'}<span class="muted">Added to your reviews.</span>{/if}
    {:else if reviewing}
      <span class="muted">Review, not rated</span>
    {:else}
      <span class="muted">Puzzle rated {puzzle.rating}</span>
    {/if}
    <span class="actions">
      {#if !outcome}
        <button onclick={() => puzzleBoard.hint()}>Hint <kbd class="key">H</kbd></button>
        <button onclick={() => puzzleBoard.giveUp()}>Show solution <kbd class="key">S</kbd></button>
      {/if}
      {#if outcome === 'failed'}
        <button onclick={retry}>Try again <kbd class="key">R</kbd></button>
      {/if}
      <button class:primary={outcome} onclick={load}>{outcome ? (reviewing ? 'Next review' : 'Next puzzle') : 'Skip'} <kbd class="key">N</kbd></button>
    </span>
  </div>
  <SessionScore {tally} />

  {#if outcome}
    <div class="after">
      {#if outcome === 'solved' && practice}
        <p class="result good" aria-live="polite">Solved on retry. <span class="detail">Next time it counts.</span></p>
      {:else if outcome === 'solved'}
        <p class="result good" aria-live="polite">Checkmate. <span class="detail">Well found.</span></p>
      {:else}
        <p class="result bad" aria-live="polite">Not this time. <span class="detail">The solution is on the board.</span></p>
      {/if}
      <p class="solution"><span class="label">Solution</span> {solution}</p>
      {#each patterns as p (p.theme)}
        <p class="pattern"><strong>{p.name}.</strong> {p.idea}</p>
      {:else}
        <p class="muted">No named pattern for this one.</p>
      {/each}
      <PositionLinks fen={start?.fen ?? ''} color={start?.color} />
    </div>
  {/if}
  {/snippet}
  </TrainLayout>
{/if}

<style>
  .solution { margin: 0; font-variant-numeric: tabular-nums; font-weight: 600; overflow-wrap: anywhere; }
  .solution .label { margin-right: 6px; color: var(--muted); font-weight: 450; }
  .task { max-width: var(--content); margin: 0 auto 12px; }
  .muted { color: var(--muted); }
  .review-note { font-weight: 600; }
  .error { color: var(--bad); }
  .bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    max-width: var(--content);
    margin: 12px auto 0;
  }
  .bar, .after { width: 100%; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .after { max-width: var(--content); margin: 12px auto 0; }
  .after { display: grid; gap: 8px; }
  .after p { margin: 0; }
  .pattern { padding: 10px 12px; border-left: 3px solid var(--accent); background: var(--surface); border-radius: 0 var(--radius) var(--radius) 0; }
</style>
