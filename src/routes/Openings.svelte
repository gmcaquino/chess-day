<script>
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import OpeningStudy from '../lib/OpeningStudy.svelte';
  import OpeningQuiz from '../lib/OpeningQuiz.svelte';
  import { getOpenings, linesOfFamily, movesText, searchOpenings, toggleStudy } from '../lib/openings.js';

  let data = $state(null);
  let error = $state('');
  let tab = $state(progress.save.openings.studyList.length ? 'mine' : 'browse');
  let query = $state('');
  let family = $state(null);
  let studying = $state(null);

  getOpenings().then((d) => (data = d)).catch(() => (error = 'Could not load the openings. Check your connection and try again.'));

  const study = $derived(progress.save.openings.studyList);
  const byId = $derived(data ? new Map(data.openings.map((o) => [o.id, o])) : new Map());
  const mine = $derived(study.map((id) => byId.get(id)).filter(Boolean));
  const results = $derived(data && query.trim() ? searchOpenings(data.openings, query) : []);
  const familyLines = $derived(data && family ? linesOfFamily(data.openings, family) : []);

  function toggle(id) {
    progress.update((s) => {
      s.openings.studyList = toggleStudy(s.openings.studyList, id);
    });
  }
</script>

{#snippet line(o, practise = false)}
  <li class="line">
    <div class="info">
      <span class="name">{o.name}</span>
      <span class="moves">{o.eco} · {movesText(o.san)}</span>
    </div>
    {#if practise}<button class="practise" onclick={() => (studying = o)}>Practise</button>{/if}
    <button class="toggle" class:added={study.includes(o.id)} onclick={() => toggle(o.id)} aria-pressed={study.includes(o.id)}>
      {study.includes(o.id) ? 'Added' : 'Add'}
    </button>
  </li>
{/snippet}

<a class="back-link" href={href('home')}>&larr; Home</a>
<div class="head">
  <h1>Openings</h1>
  <span class="rating">Rating {progress.save.ratings.openings.rating}</span>
</div>

{#if !studying}
<div class="tabs" role="tablist">
  <button role="tab" aria-selected={tab === 'mine'} class:on={tab === 'mine'} onclick={() => { tab = 'mine'; studying = null; }}>My list ({study.length})</button>
  <button role="tab" aria-selected={tab === 'browse'} class:on={tab === 'browse'} onclick={() => { tab = 'browse'; studying = null; }}>Browse</button>
  <button role="tab" aria-selected={tab === 'quiz'} class:on={tab === 'quiz'} onclick={() => { tab = 'quiz'; studying = null; }}>Quiz</button>
</div>
{/if}

{#if error}
  <p class="error">{error}</p>
{:else if !data}
  <p class="muted">Loading openings...</p>
{:else if studying}
  <OpeningStudy line={studying} openings={data.openings} onclose={() => (studying = null)} />
{:else if tab === 'quiz'}
  {#if mine.length}
    <OpeningQuiz lines={mine} openings={data.openings} />
  {:else}
    <p class="muted">Add openings to your study list first. The quiz asks for moves from the lines you study.</p>
    <button onclick={() => (tab = 'browse')}>Browse openings</button>
  {/if}
{:else if tab === 'mine'}
  {#if mine.length}
    <ul class="lines">
      {#each mine as o (o.id)}{@render line(o, true)}{/each}
    </ul>
  {:else}
    <p class="muted">Your study list is empty. Browse openings and add the ones you play.</p>
    <button onclick={() => (tab = 'browse')}>Browse openings</button>
  {/if}
{:else}
  <input class="search" type="search" placeholder="Search: Sicilian, Najdorf, C50, e4 c5..." bind:value={query} oninput={() => (family = null)} />

  {#if query.trim()}
    {#if results.length}
      <ul class="lines">{#each results as o (o.id)}{@render line(o)}{/each}</ul>
    {:else}
      <p class="muted">No openings match "{query}".</p>
    {/if}
  {:else if family}
    <button class="back" onclick={() => (family = null)}>&larr; All families</button>
    <h2>{family}</h2>
    <ul class="lines">{#each familyLines as o (o.id)}{@render line(o)}{/each}</ul>
  {:else}
    <ul class="families">
      {#each data.families as f (f.name)}
        <li><button onclick={() => (family = f.name)}><span>{f.name}</span><span class="count">{f.count}</span></button></li>
      {/each}
    </ul>
  {/if}
{/if}

<style>
  .head, .tabs, .lines, .families, .search, .back, h2, p, .error { max-width: var(--content); margin-left: auto; margin-right: auto; }
  .head { display: flex; justify-content: space-between; align-items: baseline; margin-top: 8px; margin-bottom: 8px; }
  h1 { margin: 0; }
  h2 { margin: 8px auto; font-size: 1.15rem; }
  .rating { font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
  .tabs { display: flex; gap: 8px; margin-bottom: 12px; }
  .tabs button { flex: 1; }
  .tabs .on { border-color: var(--accent); color: var(--accent); font-weight: 600; }
  .muted { color: var(--muted); }
  .error { color: #c0392b; }
  .search {
    display: block;
    width: 100%;
    font: inherit;
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    margin-bottom: 12px;
  }
  .back { display: block; }
  ul { list-style: none; padding: 0; }
  .lines { display: grid; gap: 6px; }
  .line { display: flex; gap: 10px; align-items: center; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
  .info { display: grid; gap: 2px; flex: 1; min-width: 0; }
  .name { font-weight: 600; }
  .moves { color: var(--muted); font-size: 0.85rem; overflow-wrap: anywhere; }
  .practise { flex-shrink: 0; background: var(--accent); border-color: var(--accent); color: #fff; }
  .toggle { flex-shrink: 0; min-width: 80px; }
  .toggle.added { background: var(--accent); border-color: var(--accent); color: #fff; }
  .families { display: grid; gap: 6px; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
  .families button { width: 100%; display: flex; justify-content: space-between; gap: 8px; text-align: left; }
  .count { color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
