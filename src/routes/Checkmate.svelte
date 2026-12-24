<script>
  import MateTrainer from '../lib/MateTrainer.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { mateSetsFor } from '../lib/pool.js';
  import { MATING_PATTERNS } from '../lib/data/patterns.js';
  import { adjacentPatterns, patternRecord, suggestPattern } from '../lib/weakness.js';
  import { dueReviews } from '../lib/reviews.js';
  import { topOnNewScreen } from '../lib/screen.svelte.js';

  let tab = $state('rated'); // 'rated' | 'patterns'
  let pattern = $state(null); // selected pattern when practising one
  let mateIn = $state(0); // 0 = pick by rating, 1-4 = chosen mate length
  const LENGTHS = [0, 1, 2, 3, 4];
  let reviewing = $state(false);
  topOnNewScreen(() => pattern?.theme);

  const rating = $derived(progress.save.ratings.checkmate.rating);
  const stats = $derived(progress.save.checkmate.patternsSeen);
  const suggestion = $derived(suggestPattern(MATING_PATTERNS, stats));
  const queue = $derived(progress.save.checkmate.reviews ?? []);
  const due = $derived(dueReviews(queue));
  const near = $derived(pattern ? adjacentPatterns(MATING_PATTERNS, pattern.theme) : { prev: null, next: null });
</script>

<a class="back-link" href={href('home')}>&larr; Home</a>
<div class="head">
  <h1>Checkmate</h1>
  <span class="rating">Rating {rating}</span>
</div>

<div class="tabs segmented" role="tablist">
  <button role="tab" aria-selected={tab === 'rated'} onclick={() => { tab = 'rated'; pattern = null; }}>Rated puzzles</button>
  <button role="tab" aria-selected={tab === 'patterns'} onclick={() => { tab = 'patterns'; pattern = null; }}>Mating patterns</button>
</div>

{#if tab === 'rated'}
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
    <MateTrainer reviewing chooseSet={() => null} onreviewsdone={() => (reviewing = false)} />
  {:else}
  <div class="length">
    <span class="length-label" id="mate-in">Mate in</span>
    <div class="segmented" role="radiogroup" aria-labelledby="mate-in">
      {#each LENGTHS as n (n)}
        <button role="radio" aria-checked={mateIn === n} onclick={() => (mateIn = n)}>{n === 4 ? '4+' : n || 'Auto'}</button>
      {/each}
    </div>
  </div>
  {#key mateIn}
    <MateTrainer chooseSet={(r) => mateSetsFor(r, Math.random, mateIn)} />
  {/key}
  {/if}
{:else if pattern}
  <nav class="pattern-nav" aria-label="Patterns">
    <button class="back" onclick={() => (pattern = null)}>&larr; All patterns</button>
    {#if near.next}
      <span class="step">
        <button onclick={() => (pattern = near.prev)} aria-label="Previous pattern: {near.prev.name}">&lsaquo; Previous</button>
        <button onclick={() => (pattern = near.next)} aria-label="Next pattern: {near.next.name}">Next &rsaquo;</button>
      </span>
    {/if}
  </nav>
  <section class="lesson">
    <h2>{pattern.name}</h2>
    <p class="record" class:seen={stats[pattern.theme]}>Your record: {patternRecord(stats[pattern.theme])}</p>
    <p>{pattern.idea}</p>
    <p class="muted">Practise it below. These puzzles all end in a {pattern.name.toLowerCase()} and count toward your Checkmate rating.</p>
  </section>
  {#key pattern.theme}
    <MateTrainer chooseSet={() => `pattern-${pattern.theme}`} />
  {/key}
{:else}
  <p class="muted intro">Learn the classic mating nets, then practise each one with real puzzles near your rating.</p>
  {#if suggestion}
    {@const sp = suggestion.pattern}
    {@const ss = stats[sp.theme]}
    <section class="suggest" aria-labelledby="suggest-h">
      <div class="suggest-text">
        <span class="eyebrow" id="suggest-h">{suggestion.reason === 'weak' ? 'Practise your weak spot' : 'Try a new pattern'}</span>
        <span class="suggest-name">{sp.name}</span>
        <span class="suggest-why">{suggestion.reason === 'weak' ? `${ss.solved} solved, ${ss.failed} missed` : sp.idea}</span>
      </div>
      <button class="primary" onclick={() => (pattern = sp)}>Practise</button>
    </section>
  {/if}
  <ul class="patterns list">
    {#each MATING_PATTERNS as p (p.theme)}
      {@const s = stats[p.theme]}
      <li>
        <button class="row-button" onclick={() => (pattern = p)}>
          <span class="name">{p.name}</span>
          <span class="idea">{p.idea}</span>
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
  .intro, .lesson { max-width: var(--content); margin-left: auto; margin-right: auto; }
  .intro { margin-top: 0; }
  .length { display: flex; align-items: center; gap: 10px; max-width: var(--content); margin: -4px auto 12px; }
  .length-label { color: var(--muted); font-size: var(--fs-sm); font-weight: 550; }
  .length .segmented button { min-width: 44px; min-height: 34px; padding: 0 10px; }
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
  @media (min-width: 900px) {
    .patterns { display: grid; grid-template-columns: 1fr 1fr; }
    .patterns > li + li { border-top: none; }
    .patterns > li { border-bottom: 1px solid var(--border); margin-bottom: -1px; }
    .patterns > li:nth-child(odd) { border-right: 1px solid var(--border); }
  }
</style>
