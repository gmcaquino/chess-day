<script>
  import MateTrainer from '../lib/MateTrainer.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { mateSetsFor } from '../lib/pool.js';
  import { MATING_PATTERNS } from '../lib/data/patterns.js';

  let tab = $state('rated'); // 'rated' | 'patterns'
  let pattern = $state(null); // selected pattern when practising one

  const rating = $derived(progress.save.ratings.checkmate.rating);
  const stats = $derived(progress.save.checkmate.patternsSeen);
</script>

<a class="back-link" href={href('home')}>&larr; Home</a>
<div class="head">
  <h1>Checkmate</h1>
  <span class="rating">Rating {rating}</span>
</div>

<div class="tabs" role="tablist">
  <button role="tab" aria-selected={tab === 'rated'} class:on={tab === 'rated'} onclick={() => { tab = 'rated'; pattern = null; }}>Rated puzzles</button>
  <button role="tab" aria-selected={tab === 'patterns'} class:on={tab === 'patterns'} onclick={() => { tab = 'patterns'; pattern = null; }}>Mating patterns</button>
</div>

{#if tab === 'rated'}
  <MateTrainer chooseSet={(r) => mateSetsFor(r)} />
{:else if pattern}
  <button class="back" onclick={() => (pattern = null)}>&larr; All patterns</button>
  <section class="lesson">
    <h2>{pattern.name}</h2>
    <p>{pattern.idea}</p>
    <p class="muted">Practise it below. These puzzles all end in a {pattern.name.toLowerCase()} and count toward your Checkmate rating.</p>
  </section>
  {#key pattern.theme}
    <MateTrainer chooseSet={() => `pattern-${pattern.theme}`} />
  {/key}
{:else}
  <p class="muted intro">Learn the classic mating nets, then practise each one with real puzzles near your rating.</p>
  <ul class="patterns">
    {#each MATING_PATTERNS as p (p.theme)}
      {@const s = stats[p.theme]}
      <li>
        <button onclick={() => (pattern = p)}>
          <span class="name">{p.name}</span>
          <span class="idea">{p.idea}</span>
          <span class="stat">{s ? `${s.solved} solved, ${s.failed} missed` : 'Not practised yet'}</span>
        </button>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .head { display: flex; justify-content: space-between; align-items: baseline; max-width: var(--content); margin: 8px auto 8px; }
  h1 { margin: 0; }
  .rating { font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
  .tabs { display: flex; gap: 8px; max-width: var(--content); margin: 0 auto 12px; }
  .tabs button { flex: 1; }
  .tabs .on { border-color: var(--accent); color: var(--accent); font-weight: 600; }
  .muted { color: var(--muted); }
  .intro, .lesson, .back { max-width: var(--content); margin-left: auto; margin-right: auto; }
  .back { display: block; margin-bottom: 8px; }
  .lesson h2 { margin: 4px 0; }
  .lesson p { margin: 6px 0; line-height: 1.5; }
  .patterns { list-style: none; padding: 0; max-width: var(--content); margin: 0 auto; display: grid; gap: 8px; }
  .patterns button {
    width: 100%;
    display: grid;
    gap: 4px;
    text-align: left;
    padding: 12px 14px;
    height: auto;
  }
  .name { font-weight: 700; }
  .idea { color: var(--muted); font-size: 0.95rem; }
  .stat { font-size: 0.85rem; color: var(--accent); }
</style>
