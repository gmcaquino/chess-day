<script>
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import OpeningStudy from '../lib/OpeningStudy.svelte';
  import OpeningLearn from '../lib/OpeningLearn.svelte';
  import { dueMoves, reviewLine } from '../lib/moveReviews.js';
  import { getOpenings, linesOfFamily, movesText, familyOrder, nextInList, popularFamilies, searchOpenings, splitFamily, toggleStudy } from '../lib/openings.js';
  import { linesById, myOpenings, ownCount } from '../lib/myOpenings.js';
  import { bookIndex } from '../lib/book.js';
  import { editHash } from '../lib/repertoire.js';
  import { listSummary, nextToPractise, studySummary } from '../lib/drill.js';
  import { topOnNewScreen } from '../lib/screen.svelte.js';
  import { loadLineGames } from '../lib/data/popularity.js';
  import { CHEESE_FAMILY, cheeseLines, defendLines, mistakeLabel } from '../lib/data/cheese.js';

  const cheese = cheeseLines();
  // Each trap's "Defend it" side, by the trap's id; `defending` holds the rows switched to it.
  const defence = new Map(defendLines().map((d) => [d.id - 10000, d]));
  let defending = $state({});
  // Trap and own lines learn and drill on their own: other book moves would lead away from them.
  const bookFor = (o) => (o.trap || o.defend || o.own ? [o] : data.openings);

  let data = $state.raw(null);
  let error = $state('');
  let tab = $state(progress.save.openings.studyList.length || ownCount(progress.save.repertoire) ? 'mine' : 'browse');
  let query = $state('');
  let family = $state(null);
  let more = $state(false); // the open family's other lines are showing
  let allOpen = $state(false); // the full family list is showing; kept while this screen is open
  let games = $state(null); // games per line id; null until popularity has loaded or failed
  let drilling = $state(null); // the Drill screen: { line, choice, scope }
  let learning = $state(null); // opening open in Learn mode
  let learnFrom = $state(null); // { line, moves } to return to Learn after drilling a line picked there
  let run = $state(0); // bumped by Next line, so the Learn or Drill screen starts afresh
  let studyFrom = $state('mine'); // tab the Learn or Drill screen was opened from, for Back
  let moreOwn = $state(false); // own lines past the first few are showing

  // Learn, Drill, the next line and a family's line list each open at the top.
  topOnNewScreen(() => `${learning?.id}:${drilling && (drilling.line?.id ?? 'due')}:${run}:${family}`);

  getOpenings().then((d) => (data = d)).catch(() => (error = 'Could not load the openings. Check your connection and try again.'));

  loadLineGames().then((g) => (games = g));

  const study = $derived(progress.save.openings.studyList);
  const movesDue = $derived(dueMoves(progress.save.openings.learned ?? {}, progress.save.openings.reviews ?? {}).length);
  const dueLine = $derived(reviewLine(progress.save.openings.learned ?? {}, progress.save.openings.reviews ?? {}));
  const byId = $derived(data ? linesById(data.openings) : new Map());
  const names = $derived(data ? bookIndex(data.openings) : null);
  // Strings, so the rows (and their names and SAN) are rebuilt only when what is saved changes,
  // not on every progress write.
  const listKey = $derived(JSON.stringify(study));
  const repKey = $derived(JSON.stringify(progress.save.repertoire ?? {}));
  const rows = $derived(data ? myOpenings(JSON.parse(listKey), byId, JSON.parse(repKey), names) : []);
  const bookRows = $derived(rows.filter((o) => !o.own));
  const ownRows = $derived(rows.filter((o) => o.own));
  const mine = $derived(rows.filter((o) => !o.noMove)); // what can be learned, drilled and quizzed
  const next = $derived(nextToPractise(mine.map((o) => o.id), progress.save.openings.progress));
  const nextLine = $derived(next ? mine.find((o) => o.id === next.id) : null);
  const results = $derived(data && query.trim() ? searchOpenings([...cheese, ...data.openings], query) : []);
  const popular = $derived(data ? popularFamilies(data.families) : []);
  const split = $derived(data && games && family && family !== CHEESE_FAMILY ? splitFamily(linesOfFamily(data.openings, family), games) : null);

  function openFamily(name) {
    family = name;
    more = false;
  }

  function drill(o, from, choice = 'memory', scope = 'line') {
    studyFrom = from;
    learnFrom = null;
    drilling = { line: o, choice, scope };
  }

  function learn(o, from) {
    studyFrom = from;
    learnFrom = null;
    learning = o;
  }

  /** Opens the line after `o`, in the order its list shows them, in the mode you are in; null if there is none. */
  function nextFor(o) {
    const list = o.own ? mine.filter((l) => l.own) : o.defend ? defendLines() : o.trap ? cheese : games && familyOrder(linesOfFamily(data.openings, o.family), games); // none until popularity has settled
    const line = list && nextInList(list, o.id);
    if (!line) return null;
    return () => {
      learnFrom = null;
      if (drilling) drilling = { line, choice: 'memory', scope: 'line' };
      else learning = line;
      run++;
    };
  }

  /** Back to the list the line was opened from. */
  function toChoices() {
    learning = drilling = learnFrom = null;
  }

  const edit = (o) => (location.hash = editHash(o.side ?? o.also, o.uci));

  function toggle(id) {
    progress.update((s) => {
      s.openings.studyList = toggleStudy(s.openings.studyList, id);
    });
  }
</script>

{#snippet line(o, own = false)}
  {@const defend = !own && defending[o.id] ? defence.get(o.id) : null}
  {@const pick = defend ?? o}
  <li class="line">
    <div class="info">
      <span class="name">{o.name}</span>
      <span class="moves">{#if o.eco}<span class="chip">{o.eco}</span>{/if} {defend ? '' : movesText(o.san)}</span>
      {#if o.own}
        <span class="trap">You play {o.side === 'white' ? 'White' : 'Black'}{o.linesName ? ` · ${o.linesName}` : ''}</span>
      {:else if own && o.also}
        <span class="trap">Also in your {o.also === 'white' ? 'White' : 'Black'} lines</span>
      {/if}
      {#if o.trap && !own}
        <div class="segmented role-pick" role="radiogroup" aria-label="Side to train for {o.name}">
          <button role="radio" aria-checked={!defend} onclick={() => (defending[o.id] = false)}>Spring it</button>
          <button role="radio" aria-checked={!!defend} onclick={() => (defending[o.id] = true)}>Defend it</button>
        </div>
      {/if}
      {#if defend}
        <span class="trap">You play {defend.side === 'white' ? 'White' : 'Black'} · find the safe reply on move {Math.floor((defend.san.length - 1) / 2) + 1}</span>
      {:else if o.trap}
        <span class="trap">You play {o.side === 'white' ? 'White' : 'Black'} · mate in {o.mateIn} · their mistake: <strong>{mistakeLabel(o)}</strong></span>
        <span class="trap if-not">If they don't fall for it: {o.trap.ifNot}</span>
      {/if}
      {#if o.noMove}
        <span class="progress">No move of yours yet</span>
      {:else if own}
        {@const s = studySummary(progress.save.openings.progress[o.id])}
        <span class="progress" class:new={s.text === 'New'}>{#if s.known}<span class="known">Known</span>{/if}{s.text}</span>
      {/if}
    </div>
    <div class="actions">
      {#if !o.noMove}
        <button class="primary" onclick={() => learn(pick, own ? 'mine' : 'browse')} aria-label="Learn {o.name}">Learn</button>
        <button onclick={() => drill(pick, own ? 'mine' : 'browse')} aria-label="Drill {o.name}">Drill</button>
      {/if}
      {#if own && (o.own || o.also)}
        <button onclick={() => edit(o)} aria-label="Edit {o.name}, {movesText(o.san)}">Edit</button>
      {/if}
      {#if own && !o.own}
        <button class="remove" onclick={() => toggle(o.id)} aria-label="Remove {o.name} from my openings">Remove</button>
      {:else if !own && !defend}
        <button class="toggle" onclick={() => toggle(o.id)} aria-pressed={study.includes(o.id)} aria-label={study.includes(o.id) ? `Remove ${o.name} from my openings` : undefined}>
          {study.includes(o.id) ? 'Saved' : 'Add'}
        </button>
      {/if}
    </div>
  </li>
{/snippet}

<a class="back-link" href={href('home')}>&larr; Home</a>
<div class="head">
  <h1>Openings</h1>
  <span class="rating">Rating {progress.save.ratings.openings.rating}</span>
</div>
{#if !drilling && !learning}
{#if dueLine}
  <div class="due" class:waiting={movesDue > 0}>
    <span>{dueLine}</span>
    {#if movesDue && data}<button class="primary" onclick={() => drill(nextLine ?? mine[0] ?? null, tab, 'review', 'all')}>Drill</button>{/if}
  </div>
{/if}
<div class="tabs segmented" role="tablist">
  <button role="tab" aria-selected={tab === 'mine'} onclick={() => (tab = 'mine')}>My openings{data ? ` (${rows.length})` : ''}</button>
  <button role="tab" aria-selected={tab === 'browse'} onclick={() => (tab = 'browse')}>Browse</button>
</div>
{/if}

{#if error}
  <p class="error">{error}</p>
{:else if !data}
  <p class="muted">Loading openings...</p>
{:else if learning}
  {#key run}
    <OpeningLearn
      line={learning}
      openings={bookFor(learning)}
      startMoves={learnFrom?.line === learning ? learnFrom.moves : null}
      onclose={() => { learning = null; learnFrom = null; }}
      backLabel={studyFrom === 'browse' ? 'Browse' : 'My openings'}
      {nextFor}
      onstudy={(l, at) => { learnFrom = { line: learning, moves: at }; drilling = { line: l, choice: 'memory', scope: 'line' }; learning = null; }}
    />
  {/key}
{:else if drilling}
  {@const l = drilling.line}
  {#key run}
    <OpeningStudy
      line={l}
      openings={l ? bookFor(l) : []}
      bank={data.openings}
      {mine}
      startChoice={drilling.choice}
      startScope={drilling.scope}
      onclose={() => { drilling = null; if (learnFrom) learning = learnFrom.line; }}
      backLabel={learnFrom ? 'Learn' : studyFrom === 'browse' ? 'Browse' : 'My openings'}
      inList={study.includes(l?.id)}
      onadd={typeof l?.id === 'number' && !l.defend ? () => toggle(l.id) : null}
      onchoices={toChoices}
      {nextFor}
    />
  {/key}
{:else if tab === 'mine'}
  {#if rows.length}
    {#if mine.length}<p class="list-summary">{listSummary(mine.map((o) => o.id), progress.save.openings.progress)}</p>{/if}
    {#if nextLine}
      <section class="suggest" aria-labelledby="next-h">
        <div class="suggest-text">
          <span class="eyebrow" id="next-h">Up next</span>
          <span class="suggest-name">{nextLine.name}</span>
          {#if nextLine.own}<span class="suggest-why">{movesText(nextLine.san)}</span>{/if}
          <span class="suggest-why">{next.reason}</span>
        </div>
        <div class="actions">
          <button class="primary" onclick={() => learn(nextLine, 'mine')} aria-label="Learn {nextLine.name}">Learn</button>
          <button onclick={() => drill(nextLine, 'mine')} aria-label="Drill {nextLine.name}">Drill</button>
        </div>
      </section>
    {/if}
    <ul class="lines list">
      {#each [...bookRows, ...ownRows.slice(0, 5)] as o (o.id)}{@render line(o, true)}{/each}
    </ul>
    {#if ownRows.length > 5}
      <button class="more" aria-expanded={moreOwn} onclick={() => (moreOwn = !moreOwn)}>More lines ({ownRows.length - 5})</button>
      {#if moreOwn}
        <ul class="lines list">
          {#each ownRows.slice(5) as o (o.id)}{@render line(o, true)}{/each}
        </ul>
      {/if}
    {/if}
    <p class="build"><a href={href('repertoire')}>Build your own lines ›</a></p>
  {:else}
    <p class="muted">You haven't saved any openings yet. Browse openings and add the ones you play, or build your own lines.</p>
    <p class="build">
      <button onclick={() => (tab = 'browse')}>Browse openings</button>
      <a href={href('repertoire')}>Build your own lines ›</a>
    </p>
  {/if}
{:else}
  <input class="search" type="search" placeholder="Search: Sicilian, Najdorf, C50, e4 c5..." bind:value={query} oninput={() => (family = null)} />

  {#if query.trim()}
    {#if results.length}
      <ul class="lines list">{#each results as o (o.id)}{@render line(o)}{/each}</ul>
    {:else}
      <p class="muted">No openings match "{query}".</p>
    {/if}
  {:else if family}
    <button class="back" onclick={() => (family = null)}>&larr; All families</button>
    <h2>{family}</h2>
    {#if family === CHEESE_FAMILY}
      <p class="muted">Fast traps that often work below about 1000. Each line plays out to checkmate if your opponent falls for it, shortest first.</p>
      <ul class="lines list">{#each cheese as o (o.id)}{@render line(o)}{/each}</ul>
    {:else if !split}
      <p class="muted">Loading lines...</p>
    {:else}
      <ul class="lines list">{#each split.top as o (o.id)}{@render line(o)}{/each}</ul>
      {#if split.rest.length}
        <button class="more" aria-expanded={more} onclick={() => (more = !more)}>More lines ({split.rest.length})</button>
        {#if more}
          <ul class="lines list">{#each split.rest as o (o.id)}{@render line(o)}{/each}</ul>
        {/if}
      {/if}
    {/if}
  {:else}
    {#if popular.length}
      <section class="popular" aria-labelledby="popular-h">
        <h2 id="popular-h" class="eyebrow">Popular</h2>
        <div class="chips">
          <button class="pop cheese" onclick={() => openFamily(CHEESE_FAMILY)}>{CHEESE_FAMILY}</button>
          {#each popular as name (name)}<button class="pop" onclick={() => openFamily(name)}>{name}</button>{/each}
        </div>
      </section>
    {/if}
    <button class="more" aria-expanded={allOpen} onclick={() => (allOpen = !allOpen)}>All openings ({data.families.length})</button>
    {#if allOpen}
      <ul class="families list">
        {#each data.families as f (f.name)}
          <li><button class="row-button family" onclick={() => openFamily(f.name)}><span>{f.name}</span><span class="count">{f.count}</span></button></li>
        {/each}
      </ul>
    {/if}
  {/if}
{/if}

<style>
  .build { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-top: 10px; margin-bottom: 0; }
  .build a { display: inline-flex; align-items: center; min-height: 40px; font-size: var(--fs-sm); font-weight: 600; }
  .due { display: flex; justify-content: space-between; align-items: center; gap: 12px; max-width: var(--content); margin: 0 auto 10px; padding: 8px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface); color: var(--muted); font-size: var(--fs-sm); }
  .due.waiting { color: var(--text); font-weight: 600; border-color: var(--accent); }
  .list-summary { margin: 0 0 10px; color: var(--muted); font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
  .head, .tabs, .lines, .families, .search, .back, h2, p, .error { max-width: var(--content); margin-left: auto; margin-right: auto; }
  .head { display: flex; justify-content: space-between; align-items: baseline; margin-top: 8px; margin-bottom: 12px; }
  h1 { margin: 0; }
  h2 { margin: 12px auto 10px; }
  .rating { font-weight: 600; color: var(--text); }
  .tabs { margin-bottom: 16px; }
  .tabs button { white-space: nowrap; }
  .muted { color: var(--muted); }
  .error { color: var(--bad); }
  .search { display: block; width: 100%; margin-bottom: 12px; }
  .back { display: block; }
  .more { display: block; width: 100%; max-width: var(--content); margin: 10px auto; }
  .line { display: flex; gap: 12px; align-items: center; padding: 12px 14px; }
  .info { display: grid; gap: 4px; flex: 1; min-width: 0; }
  .name { font-weight: 600; }
  .moves { color: var(--muted); font-size: var(--fs-sm); overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
  .moves .chip { margin-right: 4px; }
  .progress { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; color: var(--muted); font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
  .progress.new { color: var(--accent); font-weight: 600; }
  .known { padding: 0 6px; border-radius: 4px; font-size: 0.75rem; font-weight: 650; line-height: 1.6; color: var(--good); background: color-mix(in srgb, var(--good) 12%, transparent); }
  .actions { display: flex; gap: 6px; flex-shrink: 0; }
  .actions button { min-height: 40px; padding: 0 12px; }
  .toggle { min-width: 92px; }
  .remove { border-color: transparent; background: none; color: var(--muted); font-weight: 450; }
  .families { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  /* Grid rows: draw dividers on every cell so two columns line up. */
  .families > li + li { border-top: none; }
  .families > li { border-bottom: 1px solid var(--border); margin-bottom: -1px; }
  .family { display: flex; justify-content: space-between; gap: 8px; padding: 0 14px; min-height: 48px; align-items: center; }
  .count { color: var(--muted); font-variant-numeric: tabular-nums; font-size: var(--fs-sm); }
  .suggest {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;
    max-width: var(--content); margin: 0 auto 16px; padding: 14px 16px;
    border: 1px solid var(--border); border-left: 3px solid rgb(255 255 255 / 0.22);
    border-radius: 0 var(--radius) var(--radius) 0; background: var(--surface);
  }
  .suggest-text { display: grid; gap: 2px; min-width: 0; }
  .eyebrow { font-family: var(--font-aside); font-style: italic; color: var(--muted); font-size: 1.05rem; font-weight: 400; }
  .suggest-name { font-weight: 650; font-size: var(--fs-lg); letter-spacing: -0.01em; }
  .suggest-why { color: var(--muted); font-size: var(--fs-sm); }
  .popular { max-width: var(--content); margin: 0 auto 14px; }
  .pop.cheese { border-color: var(--accent); color: var(--accent); font-weight: 600; }
  .trap { color: var(--muted); font-size: var(--fs-sm); }
  .trap strong { color: var(--bad); }
  .role-pick { justify-self: start; }
  .role-pick button { white-space: nowrap; }
  .popular .eyebrow { margin: 0 0 8px; color: var(--muted); font-size: 0.75rem; font-weight: 650; text-transform: uppercase; letter-spacing: 0.04em; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .pop { min-height: 36px; padding: 0 12px; border-radius: 999px; font-size: var(--fs-sm); font-weight: 550; }
  @media (max-width: 420px) {
    .line { flex-wrap: wrap; }
    .actions { width: 100%; flex-wrap: wrap; justify-content: flex-end; }
  }
</style>
