<script>
  import MateTrainer from '../lib/MateTrainer.svelte';
  import PuzzleRun from '../lib/PuzzleRun.svelte';
  import PositionBoard from '../lib/PositionBoard.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { poolNear, tacticSetsFor } from '../lib/pool.js';
  import { TACTIC_THEMES, tacticByTheme, tacticSet } from '../lib/data/tactics.js';
  import { adjacentPatterns, patternRecord, suggestPattern } from '../lib/weakness.js';
  import { dueReviews } from '../lib/reviews.js';
  import { topOnNewScreen } from '../lib/screen.svelte.js';
  import { DIFFICULTIES, difficultyRating, midgamePosition } from '../lib/midgame.js';
  import { solutionText } from '../lib/puzzle.js';

  let tab = $state('rated'); // 'rated' | 'themes' | 'runs'
  let runActive = $state(false);
  let runner = $state();

  /** Switch tab, asking first when a Streak or Rush run is on. */
  function go(t) {
    if (t === tab) return;
    if (runActive) {
      if (!confirm('Leave this run? It ends now and your score so far is saved.')) return;
      runner?.quit();
    }
    tab = t;
    lesson = null;
  }
  let lesson = $state(null); // theme open in the Themes tab
  let theme = $state('mixed'); // rated puzzles: 'mixed' or one theme
  let reviewing = $state(false);
  topOnNewScreen(() => `${tab}:${lesson?.theme}`);

  const rating = $derived(progress.save.ratings.tactics.rating);
  const stats = $derived(progress.save.tactics.themesSeen ?? {});
  const suggestion = $derived(suggestPattern(TACTIC_THEMES, stats));
  const queue = $derived(progress.save.tactics.reviews ?? []);
  const due = $derived(dueReviews(queue));
  const near = $derived(lesson ? adjacentPatterns(TACTIC_THEMES, lesson.theme) : { prev: null, next: null });
  const difficulty = $derived(DIFFICULTIES[progress.save.tactics.difficulty] ? progress.save.tactics.difficulty : 'normal');

  function setDifficulty(level) {
    progress.update((s) => {
      s.tactics.difficulty = level;
    });
  }

  /** The easiest puzzle of a theme, shown as its worked example. */
  let example = $state(null);
  $effect(() => {
    const t = lesson?.theme;
    example = null;
    if (!t) return;
    poolNear(tacticSet(t), 900)
      .then((pool) => {
        if (lesson?.theme !== t || !pool.length) return;
        const p = pool.reduce((a, b) => (b.rating < a.rating ? b : a));
        example = { puzzle: p, start: midgamePosition(p), solution: solutionText(p) };
      })
      .catch(() => {});
  });

  function practise(t) {
    lesson = null;
    tab = 'rated';
    theme = t;
    reviewing = false;
  }
</script>

<a class="back-link" href={href('home')}>&larr; Home</a>
<div class="head">
  <h1>Tactics</h1>
  <span class="rating">Rating {rating}</span>
</div>

<div class="tabs segmented" role="tablist">
  <button role="tab" aria-selected={tab === 'rated'} onclick={() => go('rated')}>Rated</button>
  <button role="tab" aria-selected={tab === 'themes'} onclick={() => go('themes')}>Themes</button>
  <button role="tab" aria-selected={tab === 'runs'} onclick={() => go('runs')}>Streak &amp; Rush</button>
</div>

{#if tab === 'runs'}
  <PuzzleRun bind:this={runner} bind:running={runActive} />
{:else if tab === 'rated'}
  <div class="modes">
    {#if reviewing}
      <span class="mode-label">Review mode{due.length ? `: ${due.length} due` : ''}. Reviews do not change your rating.</span>
      <button onclick={() => (reviewing = false)}>Back to rated</button>
    {:else if due.length}
      <span class="mode-label">{due.length} review{due.length === 1 ? '' : 's'} due</span>
      <button onclick={() => (reviewing = true)}>Review now</button>
    {:else}
      <span class="mode-label muted">{queue.length ? `${queue.length} in your review queue, none due yet` : 'Missed puzzles come back here for review.'}</span>
    {/if}
  </div>
  {#if reviewing}
    <MateTrainer area="tactics" reviewing chooseSet={() => null} onreviewsdone={() => (reviewing = false)} />
  {:else}
    <div class="choices">
      <label class="theme-pick">
        <span class="choice-label">Theme</span>
        <select bind:value={theme}>
          <option value="mixed">Mixed</option>
          {#each TACTIC_THEMES as t (t.theme)}<option value={t.theme}>{t.name}</option>{/each}
        </select>
      </label>
      <div class="difficulty">
        <span class="choice-label" id="tactics-difficulty">Difficulty</span>
        <div class="segmented" role="radiogroup" aria-labelledby="tactics-difficulty">
          {#each Object.entries(DIFFICULTIES) as [key, d] (key)}
            <button role="radio" aria-checked={difficulty === key} onclick={() => setDifficulty(key)}>{d.label}</button>
          {/each}
        </div>
      </div>
    </div>
    {#if theme !== 'mixed'}
      <p class="theme-idea"><strong>{tacticByTheme[theme].name}.</strong> {tacticByTheme[theme].idea}</p>
    {/if}
    {#key `${theme}/${difficulty}`}
      <MateTrainer area="tactics" chooseSet={() => tacticSetsFor(theme, TACTIC_THEMES)} pickRating={(r) => difficultyRating(r, difficulty)} />
    {/key}
  {/if}
{:else if lesson}
  <nav class="pattern-nav" aria-label="Themes">
    <button class="back" onclick={() => (lesson = null)}>&larr; All themes</button>
    <span class="step">
      <button onclick={() => (lesson = near.prev)} aria-label="Previous theme: {near.prev?.name}">&lsaquo; Previous</button>
      <button onclick={() => (lesson = near.next)} aria-label="Next theme: {near.next?.name}">Next &rsaquo;</button>
    </span>
  </nav>
  <section class="lesson">
    <h2>{lesson.name}</h2>
    <p class="record" class:seen={stats[lesson.theme]}>Your record: {patternRecord(stats[lesson.theme])}</p>
    <p>{lesson.idea}</p>
  </section>
  <section class="example" aria-label="Example position">
    {#if example}
      <div class="example-board">
        <PositionBoard fen={example.start.fen} orientation={example.start.color} lastMove={example.start.lastMove} />
      </div>
      <div class="example-text">
        <span class="eyebrow">Example</span>
        <p><strong>{example.start.color === 'white' ? 'White' : 'Black'} to move.</strong> A {lesson.name.toLowerCase()} puzzle rated {example.puzzle.rating}.</p>
        <details>
          <summary>Show the solution</summary>
          <p class="solution">{example.solution}</p>
        </details>
        <button class="primary" onclick={() => practise(lesson.theme)}>Practise {lesson.name.toLowerCase()}</button>
      </div>
    {:else}
      <p class="muted">Loading an example…</p>
      <button class="primary" onclick={() => practise(lesson.theme)}>Practise {lesson.name.toLowerCase()}</button>
    {/if}
  </section>
{:else}
  <p class="muted intro">Learn the common tactical ideas, then practise each one with rated puzzles near your rating.</p>
  {#if suggestion}
    {@const sp = suggestion.pattern}
    {@const ss = stats[sp.theme]}
    <section class="suggest" aria-labelledby="suggest-h">
      <div class="suggest-text">
        <span class="eyebrow" id="suggest-h">{suggestion.reason === 'weak' ? 'Practise your weak spot' : 'Try a new theme'}</span>
        <span class="suggest-name">{sp.name}</span>
        <span class="suggest-why">{suggestion.reason === 'weak' ? `${ss.solved} solved, ${ss.failed} missed` : sp.idea}</span>
      </div>
      <button class="primary" onclick={() => practise(sp.theme)}>Practise</button>
    </section>
  {/if}
  <ul class="patterns list">
    {#each TACTIC_THEMES as t (t.theme)}
      {@const s = stats[t.theme]}
      <li>
        <button class="row-button" onclick={() => (lesson = t)}>
          <span class="name">{t.name}</span>
          <span class="idea">{t.idea}</span>
          <span class="stat" class:seen={s}>{patternRecord(s)}</span>
          <span class="go" aria-hidden="true">›</span>
        </button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .head { display: flex; justify-content: space-between; align-items: baseline; max-width: var(--content); margin: 8px auto 12px; }
  h1 { margin: 0; }
  .rating { font-weight: 600; color: var(--text); }
  .tabs { max-width: var(--content); margin: 0 auto 16px; }
  .muted { color: var(--muted); }
  .modes { display: flex; justify-content: space-between; align-items: center; gap: 8px; max-width: var(--content); margin: -4px auto 12px; flex-wrap: wrap; }
  .mode-label { font-size: 0.9rem; }
  .intro, .lesson, .theme-idea { max-width: var(--content); margin-left: auto; margin-right: auto; }
  .intro { margin-top: 0; }
  .choices { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; max-width: var(--content); margin: -4px auto 12px; }
  .theme-pick, .difficulty { display: flex; align-items: center; gap: 10px; }
  .choice-label { color: var(--muted); font-size: var(--fs-sm); font-weight: 550; }
  .theme-pick select { min-height: 34px; }
  .difficulty .segmented button { min-height: 34px; padding: 0 12px; }
  .theme-idea { margin-top: 0; margin-bottom: 12px; color: var(--muted); font-size: var(--fs-sm); }
  .suggest {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    max-width: var(--content);
    margin: 0 auto 16px;
    padding: 14px 16px;
    border: 1px solid var(--border);
    border-left: 3px solid rgb(255 255 255 / 0.22);
    border-radius: 0 var(--radius) var(--radius) 0;
    background: var(--surface);
  }
  .suggest-text { display: grid; gap: 2px; min-width: 0; }
  .eyebrow { font-family: var(--font-aside); font-style: italic; color: var(--muted); font-size: 1.05rem; font-weight: 400; }
  .suggest-name { font-weight: 650; font-size: var(--fs-lg); letter-spacing: -0.01em; }
  .suggest-why { color: var(--muted); font-size: var(--fs-sm); }
  .suggest .primary { flex: none; }
  .pattern-nav { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; max-width: var(--content); margin: 0 auto 8px; }
  .pattern-nav .back { margin: 0; min-height: 36px; padding: 0 12px; font-size: var(--fs-sm); }
  .step { display: flex; gap: 6px; }
  .step button { min-height: 36px; padding: 0 12px; font-size: var(--fs-sm); }
  .lesson .record { font-size: var(--fs-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
  .lesson .record.seen { color: var(--text); font-weight: 600; }
  .lesson { padding: 14px 16px; border-left: 3px solid rgb(255 255 255 / 0.22); background: var(--surface); border-radius: 0 var(--radius) var(--radius) 0; margin-bottom: 16px; }
  .lesson h2 { margin: 0 0 6px; }
  .lesson p { margin: 6px 0 0; }
  .example { display: grid; gap: 16px; max-width: var(--content); margin: 0 auto; }
  .example-board { width: 100%; max-width: 420px; }
  .example-text { display: grid; gap: 8px; align-content: start; }
  .example-text p { margin: 0; }
  .example-text .primary { justify-self: start; }
  .solution { font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; margin-top: 6px !important; }
  summary { cursor: pointer; color: var(--accent); font-weight: 600; }
  .patterns { max-width: var(--content); margin: 0 auto; }
  .row-button {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 12px;
    padding: 14px 16px;
  }
  .name { font-weight: 650; }
  .idea { grid-column: 1; color: var(--muted); font-size: var(--fs-sm); }
  .stat { grid-column: 1; font-size: 0.8rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .stat.seen { color: var(--text); font-weight: 600; }
  .go { grid-column: 2; grid-row: 1 / span 3; align-self: center; font-size: 1.5rem; color: var(--muted); line-height: 1; }
  @media (min-width: 700px) {
    .example { grid-template-columns: minmax(0, 420px) 1fr; }
  }
  /* The example board is on the left here, so the nav moves into the room beside it (see Nav.svelte). */
  @media (min-width: 900px) and (min-height: 560px) {
    :global(:root:has(.example-board)) { --dock-x: calc((420px + 16px) / 2); }
  }
  @media (min-width: 900px) {
    .patterns { display: grid; grid-template-columns: 1fr 1fr; }
    .patterns > li + li { border-top: none; }
    .patterns > li { border-bottom: 1px solid var(--border); margin-bottom: -1px; }
    .patterns > li:nth-child(odd) { border-right: 1px solid var(--border); }
  }
</style>
