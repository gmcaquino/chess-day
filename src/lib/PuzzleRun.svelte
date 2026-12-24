<script>
  import { onDestroy } from 'svelte';
  import BoardPlaceholder from './BoardPlaceholder.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import PuzzleBoard from './PuzzleBoard.svelte';
  import { progress } from './progress.svelte.js';
  import { nextPuzzle, tacticSetsFor } from './pool.js';
  import { TACTIC_THEMES } from './data/tactics.js';
  import { logActivity } from './streak.js';
  import { MODES, answerRun, bestText, clockText, isOver, newRun, personalBests, recordRun, runRating, skipPuzzle, timeLeft } from './rush.js';
  import { solutionText } from './puzzle.js';
  import { shortcutKey } from './shortcuts.js';
  import { topOnNewScreen } from './screen.svelte.js';

  /**
   * Puzzle Streak and Puzzle Rush (unrated). `running` is bound so the parent
   * can ask before leaving mid-run.
   */
  let { running = $bindable(false) } = $props();

  let mode = $state(null); // 'streak' | 'rush' while a run is on or summarised
  let run = $state(null);
  let puzzle = $state(null);
  let key = $state(0);
  let error = $state('');
  let flash = $state(''); // 'good' | 'bad' for a moment after each puzzle
  let summary = $state(null); // { score, beat, bests } once the run ends
  let replaying = $state(null); // a missed puzzle being replayed from the summary
  let now = $state(Date.now());
  let seen = new Set();
  let upcoming = null; // preloaded next puzzle (a promise)
  let board;
  let busy = false;
  let timer;
  topOnNewScreen(() => (summary ? 'summary' : mode ?? 'setup'));

  const bests = $derived(mode ? personalBests(progress.save.rush, mode, now) : null);
  const left = $derived(run ? timeLeft(run, now) : Infinity);

  const fetchAt = (rating) => nextPuzzle(tacticSetsFor('mixed', TACTIC_THEMES), rating, seen).then((p) => {
    if (p) seen.add(p.id);
    return p;
  });

  /** Start loading the puzzle that comes after this one, at the rating it will need. */
  function preload() {
    upcoming = fetchAt(runRating({ ...run, solved: run.solved + 1, played: run.played + 1 })).catch(() => null);
  }

  async function start(m) {
    mode = m;
    run = newRun(m);
    summary = null;
    replaying = null;
    error = '';
    puzzle = null;
    seen = new Set();
    running = true;
    now = Date.now();
    clearInterval(timer);
    timer = setInterval(tick, 250);
    try {
      const p = await fetchAt(runRating(run));
      if (!p) throw new Error('no puzzle');
      show(p);
    } catch {
      error = 'Could not load a puzzle. Check your connection and try again.';
      stop();
    }
  }

  function show(p) {
    puzzle = p;
    key++;
    preload();
  }

  async function advance() {
    const p = await upcoming;
    if (!run || run.over) return;
    if (p) show(p);
    else {
      // Preload failed (offline or the set was empty): try once more at the current level.
      const again = await fetchAt(runRating(run)).catch(() => null);
      if (again) show(again);
      else end();
    }
  }

  async function finished({ solved }) {
    if (!run || run.over || busy) return;
    busy = true;
    answerRun(run, puzzle, solved);
    progress.update((s) => logActivity(s));
    flash = solved ? 'good' : 'bad';
    await new Promise((r) => setTimeout(r, solved ? 450 : 900));
    flash = '';
    busy = false;
    if (run.over || isOver(run)) end();
    else advance();
  }

  function skip() {
    if (!run || busy || !skipPuzzle(run)) return;
    advance();
  }

  function tick() {
    now = Date.now();
    if (run && !run.over && isOver(run, now)) end();
  }

  function stop() {
    clearInterval(timer);
    running = false;
  }

  function end() {
    if (!run || summary) return;
    run.over = true;
    stop();
    let beat;
    progress.update((s) => {
      beat = recordRun((s.rush ??= {}), mode, run.solved);
    });
    summary = { score: run.solved, beat, best: bestText(beat), missed: [...run.missed] };
    puzzle = null;
  }

  /** Give up the run now (from the parent, or the End run button). */
  export function quit() {
    if (running) end();
  }

  function back() {
    mode = null;
    run = null;
    summary = null;
    replaying = null;
  }

  onDestroy(() => clearInterval(timer));

  // Leaving mid-run (a link, reload or closing the tab) asks first.
  function onclick(e) {
    if (!running) return;
    const a = e.target.closest?.('a[href]');
    if (!a) return;
    if (!confirm('Leave this run? It ends now and your score so far is saved.')) {
      e.preventDefault();
      e.stopPropagation();
    } else end();
  }

  function onbeforeunload(e) {
    if (!running) return;
    e.preventDefault();
    e.returnValue = '';
  }

  function onkey(e) {
    const k = shortcutKey(e);
    if (k === 's' && running && mode === 'streak') skip();
    else return;
    e.preventDefault();
  }
</script>

<svelte:window {onbeforeunload} onkeydown={onkey} />
<svelte:document onclickcapture={onclick} />

{#if !mode}
  <p class="muted intro">Unrated runs against the clock or your nerves. Puzzles start easy and get harder as you go; your ratings do not change.</p>
  <div class="modes-grid">
    {#each Object.entries(MODES) as [m, cfg] (m)}
      {@const b = personalBests(progress.save.rush, m, now)}
      <section class="mode-card" aria-labelledby="mode-{m}">
        <h2 id="mode-{m}">Puzzle {cfg.label}</h2>
        <p class="muted">{m === 'streak' ? 'No clock. One wrong move ends the run. One skip per run.' : 'Three minutes. Three wrong moves end the run.'}</p>
        <p class="bests">Best <strong>{b.allTime}</strong> · this week {b.week} · today {b.today}</p>
        <button class="primary" onclick={() => start(m)}>Start {cfg.label.toLowerCase()}</button>
      </section>
    {/each}
  </div>
{:else if summary}
  <section class="summary" aria-live="polite">
    <span class="eyebrow">Puzzle {MODES[mode].label} over</span>
    <p class="score"><strong>{summary.score}</strong> solved</p>
    {#if summary.best}<p class="new-best">{summary.best}</p>{/if}
    <p class="bests">Best today {bests.today} · this week {bests.week} · all time {bests.allTime}</p>
    {#if summary.missed.length}
      <h3>Missed puzzles</h3>
      <ul class="missed">
        {#each summary.missed as p, i (p.id + i)}
          <li><button class:active={replaying === p} onclick={() => (replaying = replaying === p ? null : p)}>Puzzle rated {p.rating} <span class="muted">{replaying === p ? 'Hide' : 'Replay'}</span></button></li>
        {/each}
      </ul>
    {/if}
    <div class="actions">
      <button class="primary" onclick={() => start(mode)}>Play again</button>
      <button onclick={back}>Back</button>
    </div>
  </section>
  {#if replaying}
    {#key replaying}
      <TrainLayout>
        {#snippet stage()}<PuzzleBoard bind:this={board} puzzle={replaying} />{/snippet}
        {#snippet panel()}
          <div class="bar">
            <span class="muted">Replay, not scored</span>
            <button onclick={() => board?.giveUp()}>Show solution</button>
          </div>
          <details class="sol"><summary>Solution</summary><p>{solutionText(replaying)}</p></details>
        {/snippet}
      </TrainLayout>
    {/key}
  {/if}
{:else if error}
  <p class="error">{error}</p>
  <button onclick={() => start(mode)}>Try again</button>
  <button onclick={back}>Back</button>
{:else}
  <TrainLayout>
    {#snippet prompt()}
      <div class="hud" data-flash={flash}>
        <span class="score-now"><strong>{run.solved}</strong> solved</span>
        {#if mode === 'rush'}
          <span class="strikes" aria-label="{run.strikes} of 3 strikes">
            {#each [0, 1, 2] as i (i)}<span class="strike" class:hit={i < run.strikes} aria-hidden="true">✕</span>{/each}
          </span>
          <span class="clock" class:low={left < 30000}>{clockText(left)}</span>
        {:else}
          <span class="muted">Next at about {runRating(run)}</span>
        {/if}
      </div>
    {/snippet}
    {#snippet stage()}
      {#if puzzle}
        {#key key}
          <PuzzleBoard puzzle={puzzle} onfinish={finished} />
        {/key}
      {:else}
        <BoardPlaceholder label="Loading puzzle" />
      {/if}
    {/snippet}
    {#snippet panel()}
      <div class="bar">
        {#if puzzle}
          <span class="task"><strong>{puzzle.fen.split(' ')[1] === 'w' ? 'Black' : 'White'} to move.</strong> <span class="muted">Puzzle rated {puzzle.rating}</span></span>
        {/if}
        <span class="actions">
          {#if mode === 'streak'}
            <button onclick={skip} disabled={!run.skipsLeft}>Skip ({run.skipsLeft} left) <kbd class="key">S</kbd></button>
          {/if}
          <button onclick={() => { if (confirm('End this run now? Your score so far is saved.')) end(); }}>End run</button>
        </span>
      </div>
    {/snippet}
  </TrainLayout>
{/if}

<style>
  .muted { color: var(--muted); }
  .intro { max-width: var(--content); margin: 0 auto 16px; }
  .modes-grid { display: grid; gap: 12px; max-width: var(--content); margin: 0 auto; }
  .mode-card { display: grid; gap: 6px; padding: 14px 16px; border: 1px solid var(--border); border-left: 3px solid rgb(255 255 255 / 0.22); border-radius: 0 var(--radius) var(--radius) 0; background: var(--surface); }
  .mode-card h2 { margin: 0; font-size: var(--fs-lg); }
  .mode-card p { margin: 0; }
  .mode-card .primary { justify-self: start; margin-top: 4px; }
  .bests { font-size: var(--fs-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
  .bests strong { color: var(--text); }
  .hud { display: flex; align-items: center; justify-content: space-between; gap: 12px; max-width: var(--content); margin: 0 auto 12px; padding: 8px 12px; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--border); transition: background 0.2s; font-variant-numeric: tabular-nums; }
  .hud[data-flash='good'] { background: color-mix(in srgb, var(--good) 15%, var(--surface)); }
  .hud[data-flash='bad'] { background: color-mix(in srgb, var(--bad) 15%, var(--surface)); }
  .score-now strong { font-size: 1.4rem; }
  .strikes { display: flex; gap: 4px; }
  .strike { color: var(--border); font-weight: 800; }
  .strike.hit { color: var(--bad); }
  .clock { font-weight: 700; font-size: 1.2rem; }
  .clock.low { color: var(--bad); }
  .bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; max-width: var(--content); margin: 12px auto 0; width: 100%; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .summary { display: grid; gap: 8px; max-width: var(--content); margin: 0 auto 16px; padding: 16px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
  .summary p, .summary h3 { margin: 0; }
  .eyebrow { font-family: var(--font-aside); font-style: italic; color: var(--muted); font-size: 1.05rem; font-weight: 400; }
  .score strong { font-size: 2.4rem; letter-spacing: -0.02em; }
  .new-best { justify-self: start; padding: 4px 10px; border-radius: 999px; background: var(--accent); color: var(--on-accent); font-weight: 700; }
  .summary h3 { font-size: var(--fs-sm); color: var(--muted); margin-top: 6px; }
  .missed { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
  .missed button { width: 100%; display: flex; justify-content: space-between; align-items: center; }
  .missed button.active { border-color: var(--accent); }
  .sol { max-width: var(--content); margin: 8px auto 0; }
  .sol summary { cursor: pointer; color: var(--accent); font-weight: 600; }
  .error { color: var(--bad); }
  @media (min-width: 700px) {
    .modes-grid { grid-template-columns: 1fr 1fr; }
  }
</style>
