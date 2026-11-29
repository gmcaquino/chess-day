<script>
  import PuzzleBoard from '../lib/PuzzleBoard.svelte';
  import RatingChange from '../lib/RatingChange.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { mateSetFor, nextPuzzle } from '../lib/pool.js';
  import { mateLength } from '../lib/data/patterns.js';

  let puzzle = $state(null);
  let board;
  let change = $state(null);
  let outcome = $state(null); // null | 'solved' | 'failed'
  let error = $state('');
  let key = $state(0);

  const rating = $derived(progress.save.ratings.checkmate.rating);
  const mateIn = $derived(puzzle ? mateLength(puzzle.themes) : null);

  async function load() {
    change = null;
    outcome = null;
    error = '';
    puzzle = null;
    try {
      const set = mateSetFor(rating);
      const p = await nextPuzzle(set, rating, progress.save.solved);
      if (!p) throw new Error('No puzzles found');
      puzzle = p;
      key++;
    } catch (e) {
      error = 'Could not load a puzzle. Check your connection and try again.';
    }
  }

  function finished({ solved }) {
    outcome = solved ? 'solved' : 'failed';
    change = progress.record('checkmate', puzzle, solved ? 1 : 0);
  }

  load();
</script>

<a href={href('home')}>&larr; Home</a>
<div class="head">
  <h1>Checkmate</h1>
  <span class="rating">Rating {rating}</span>
</div>

{#if error}
  <p class="error">{error}</p>
  <button onclick={load}>Try again</button>
{:else if !puzzle}
  <p class="muted">Loading puzzle...</p>
{:else}
  <p class="task">
    <strong>{puzzle.fen.split(' ')[1] === 'w' ? 'Black' : 'White'} to move</strong>:
    find mate in {mateIn}.
  </p>
  {#key key}
    <PuzzleBoard bind:this={board} {puzzle} onfinish={finished} />
  {/key}

  <div class="bar">
    {#if change}
      <RatingChange label="Checkmate" {...change} />
    {:else}
      <span class="muted">Puzzle rated {puzzle.rating}</span>
    {/if}
    <span class="actions">
      {#if !outcome}
        <button onclick={() => board.hint()}>Hint</button>
        <button onclick={() => board.giveUp()}>Show solution</button>
      {/if}
      <button class:primary={outcome} onclick={load}>{outcome ? 'Next puzzle' : 'Skip'}</button>
    </span>
  </div>
  {#if outcome === 'solved'}
    <p class="result good">Checkmate! Well found.</p>
  {:else if outcome === 'failed'}
    <p class="result bad">Not this time. Play through the solution on the board, then try the next one.</p>
  {/if}
{/if}

<style>
  .head { display: flex; justify-content: space-between; align-items: baseline; max-width: 560px; margin: 8px auto 4px; }
  h1 { margin: 0; }
  .rating { font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
  .task { max-width: 560px; margin: 0 auto 12px; }
  .muted { color: var(--muted); }
  .error { color: #c0392b; }
  .bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    max-width: 560px;
    margin: 12px auto 0;
  }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .result { max-width: 560px; margin: 12px auto 0; }
  .good { color: #2e8b57; font-weight: 600; }
  .bad { color: var(--muted); }
</style>
