<script>
  import TrainLayout from './TrainLayout.svelte';
  import PuzzleBoard from './PuzzleBoard.svelte';
  import RatingChange from './RatingChange.svelte';
  import { progress } from './progress.svelte.js';
  import { nextPuzzle } from './pool.js';
  import { mateLength, patternsOf } from './data/patterns.js';

  /**
   * Rated checkmate puzzles. `chooseSet(rating)` picks which puzzle set to draw from,
   * so the same trainer serves the rated mix and pattern practice.
   */
  let { chooseSet } = $props();

  let puzzle = $state(null);
  let puzzleBoard;
  let change = $state(null);
  let outcome = $state(null);
  let error = $state('');
  let key = $state(0);

  const rating = $derived(progress.save.ratings.checkmate.rating);
  const mateIn = $derived(puzzle ? mateLength(puzzle.themes) : null);
  const patterns = $derived(puzzle ? patternsOf(puzzle.themes) : []);

  async function load() {
    change = null;
    outcome = null;
    error = '';
    puzzle = null;
    try {
      const p = await nextPuzzle(chooseSet(rating), rating, progress.save.solved);
      if (!p) throw new Error('No puzzles found');
      puzzle = p;
      key++;
    } catch {
      error = 'Could not load a puzzle. Check your connection and try again.';
    }
  }

  function finished({ solved }) {
    outcome = solved ? 'solved' : 'failed';
    change = progress.record('checkmate', puzzle, solved ? 1 : 0);
    progress.update((s) => {
      for (const p of patterns) {
        const stat = (s.checkmate.patternsSeen[p.theme] ||= { solved: 0, failed: 0 });
        stat[solved ? 'solved' : 'failed']++;
      }
    });
  }

  load();
</script>

{#if error}
  <p class="error">{error}</p>
  <button onclick={load}>Try again</button>
{:else if !puzzle}
  <p class="muted">Loading puzzle...</p>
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
    {#if change}
      <RatingChange label="Checkmate" {...change} />
    {:else}
      <span class="muted">Puzzle rated {puzzle.rating}</span>
    {/if}
    <span class="actions">
      {#if !outcome}
        <button onclick={() => puzzleBoard.hint()}>Hint</button>
        <button onclick={() => puzzleBoard.giveUp()}>Show solution</button>
      {/if}
      <button class:primary={outcome} onclick={load}>{outcome ? 'Next puzzle' : 'Skip'}</button>
    </span>
  </div>

  {#if outcome}
    <div class="after">
      {#if outcome === 'solved'}
        <p class="good">Checkmate! Well found.</p>
      {:else}
        <p class="muted">Not this time. The solution is on the board.</p>
      {/if}
      {#each patterns as p (p.theme)}
        <p class="pattern"><strong>{p.name}.</strong> {p.idea}</p>
      {:else}
        <p class="muted">No named pattern for this one.</p>
      {/each}
    </div>
  {/if}
  {/snippet}
  </TrainLayout>
{/if}

<style>
  .task { max-width: var(--content); margin: 0 auto 12px; }
  .muted { color: var(--muted); }
  .error { color: #c0392b; }
  .bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    max-width: var(--content);
    margin: 12px auto 0;
  }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .after { max-width: var(--content); margin: 12px auto 0; }
  .after p { margin: 6px 0; }
  .good { color: #2e8b57; font-weight: 600; }
  .pattern { padding: 10px 12px; border-left: 3px solid var(--accent); background: var(--surface); border-radius: 0 var(--radius) var(--radius) 0; }
</style>
