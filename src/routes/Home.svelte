<script>
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { SEED_SOURCES } from '../lib/rating.js';
  import { dueReviews } from '../lib/reviews.js';
  import { dueMoves } from '../lib/moveReviews.js';
  import { MATING_PATTERNS } from '../lib/data/patterns.js';
  import { TACTIC_THEMES } from '../lib/data/tactics.js';
  import { goalProgress, trainingStreak } from '../lib/streak.js';
  import { DEFAULT_SETTINGS } from '../lib/settings.js';
  import { downloadBackup, readBackup, puzzlesPlayed } from '../lib/backup.js';
  import { lastTrainedArea } from '../lib/stats.js';
  import { savedTotals } from '../lib/myOpenings.js';
  import { savedOpenings } from '../lib/savedOpenings.svelte.js';

  const save = $derived(progress.save);
  const reviewsDue = $derived(dueReviews(save.midgame.reviews).length);
  const mateReviewsDue = $derived(dueReviews(save.checkmate.reviews ?? []).length);
  const tacticReviewsDue = $derived(dueReviews(save.tactics?.reviews ?? []).length);
  const themesSeen = $derived(Object.keys(save.tactics?.themesSeen ?? {}).length);
  const openingData = savedOpenings(() => progress.save);
  const saved = $derived(savedTotals(save, openingData.byId)); // null: the number isn't known yet
  const movesDue = $derived(dueMoves(save.openings.learned ?? {}, save.openings.reviews ?? {}).length);
  const patternsSeen = $derived(Object.keys(save.checkmate.patternsSeen ?? {}).length);
  const day = $derived(trainingStreak(save));
  const goal = $derived(goalProgress(day.today, (save.settings ?? DEFAULT_SETTINGS).dailyGoal ?? DEFAULT_SETTINGS.dailyGoal));
  const lastArea = $derived(lastTrainedArea(save.ratings));
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  // What to do next in each area: one short line, highlighted when something is waiting.
  const areas = $derived([
    {
      route: 'openings',
      title: 'Openings',
      piece: 'knight',
      next: movesDue
        ? `${plural(movesDue, 'move')} due for review`
        : !saved
          ? 'Your saved openings'
          : saved.count
            ? plural(saved.count, 'saved opening')
            : 'Pick the openings you want to learn',
      waiting: movesDue > 0,
    },
    {
      route: 'midgame',
      title: 'Midgame',
      piece: 'rook',
      next: reviewsDue
        ? `${plural(reviewsDue, 'review')} due`
        : save.ratings.midgame.games
          ? `${plural(save.ratings.midgame.games, 'position')} played`
          : 'Choose the best of three moves',
      waiting: reviewsDue > 0,
    },
    {
      route: 'checkmate',
      title: 'Checkmate',
      piece: 'queen',
      next: mateReviewsDue
        ? `${plural(mateReviewsDue, 'review')} due`
        : patternsSeen
        ? `${patternsSeen} of ${MATING_PATTERNS.length} mating patterns met`
        : save.ratings.checkmate.games
          ? `${plural(save.ratings.checkmate.games, 'puzzle')} played`
          : 'Find the mate, learn the patterns',
      waiting: mateReviewsDue > 0,
    },
    {
      route: 'tactics',
      title: 'Tactics',
      piece: 'bishop',
      next: tacticReviewsDue
        ? `${plural(tacticReviewsDue, 'review')} due`
        : themesSeen
          ? `${themesSeen} of ${TACTIC_THEMES.length} themes met`
          : 'Forks, pins, skewers and more',
      waiting: tacticReviewsDue > 0,
    },
  ]);

  const lastDelta = (area) => save.ratings[area].history?.at(-1)?.d ?? null;

  let fileInput = $state();
  let backupNote = $state(null);

  function backUp() {
    downloadBackup($state.snapshot(save));
    backupNote = { kind: 'good', text: 'Backup downloaded. Keep the file to restore on any device.' };
  }

  async function restore(e) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    const r = readBackup(await file.text());
    if (!r.ok) {
      backupNote = { kind: 'bad', text: r.error };
      return;
    }
    const n = puzzlesPlayed(r.save);
    if (!confirm(`Replace your progress on this device with the backup (${plural(n, 'puzzle')} played)?`)) return;
    progress.replace(r.save);
    backupNote = { kind: 'good', text: 'Progress restored.' };
  }

  function startOver() {
    if (confirm('Delete all your ratings and progress on this device?')) progress.reset();
  }
</script>

<div class="title-row">
  <h1>Train today</h1>
  {#if day.streak || (day.today && !goal)}
    <p class="streak">
      {#if day.streak}<strong>{day.streak}-day streak</strong>{/if}
      {#if !day.today}<span class="aside">train today to keep it</span>{:else if !goal}<span class="aside">{day.today} today</span>{/if}
    </p>
  {/if}
</div>
{#if goal}
  <div class="goal" class:reached={goal.reached}>
    <div class="goal-bar" role="progressbar" aria-label="Daily goal" aria-valuemin="0" aria-valuemax={goal.goal} aria-valuenow={Math.min(goal.done, goal.goal)}>
      <span style:width="{goal.pct}%"></span>
    </div>
    <span class="goal-text aside">{goal.reached ? 'Daily goal reached' : `${goal.done} of ${goal.goal} today`}</span>
  </div>
{/if}

<ul class="areas list">
  {#each areas as a (a.route)}
    {@const r = save.ratings[a.route]}
    {@const d = lastDelta(a.route)}
    <li>
      <a class="area" href={href(a.route)}>
        <span class="mark" aria-hidden="true"><span class="piece-icon {a.piece}"></span></span>
        <span class="text">
          <span class="title">{a.title}{#if lastArea === a.route}<span class="continue">Continue</span>{/if}</span>
          <span class="next" class:aside={!a.waiting} class:waiting={a.waiting}>{a.next}</span>
        </span>
        <span class="score" aria-label="{a.title} rating {r.rating}">
          <span class="rating">{r.rating}</span>
          {#if d}
            <span class="delta" class:up={d > 0} class:down={d < 0}>{d > 0 ? `+${d}` : d} last</span>
          {:else}
            <span class="delta aside">rating</span>
          {/if}
        </span>
      </a>
    </li>
  {/each}
</ul>

<a class="stats-link" href={href('endgames')}>
  <span>Endgames <span class="hint aside">win or hold key positions</span></span>
  <span class="chev" aria-hidden="true">›</span>
</a>
<a class="stats-link" href={href('vision')}>
  <span>Board vision <span class="hint aside">know every square by sight</span></span>
  <span class="chev" aria-hidden="true">›</span>
</a>
<a class="stats-link" href={href('games')}>
  <span>My games <span class="hint aside">retry your own mistakes</span></span>
  <span class="chev" aria-hidden="true">›</span>
</a>

<footer>
  {#if save.seedElo}
    <span class="aside">Started from {save.seedElo} on {SEED_SOURCES[save.seedSource]?.label ?? 'an official list'}.</span>
  {:else}
    <span class="aside">Started at the default rating.</span>
  {/if}
  <span class="actions">
    <button class="link" onclick={backUp}>Back up</button>
    <button class="link" onclick={() => fileInput.click()}>Restore</button>
    <button class="link" onclick={startOver}>Start over</button>
  </span>
  <input bind:this={fileInput} type="file" accept="application/json,.json" hidden onchange={restore} />
</footer>
{#if backupNote}
  <p class="note {backupNote.kind}" role="status">{backupNote.text}</p>
{/if}

<style>
  .title-row { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 0 12px; margin: 12px 0 16px; }
  h1 { margin: 0; }
  .streak { display: flex; align-items: baseline; gap: 6px; margin: 0; color: var(--muted); font-size: var(--fs-sm); }
  .streak > * + *::before { content: '·'; margin-right: 6px; color: var(--muted); }
  .streak strong { color: var(--text); font-weight: 600; }
  .streak .aside { font-size: 1.05rem; }
  .goal { display: flex; align-items: center; gap: 12px; max-width: 640px; margin: -4px auto 16px; font-variant-numeric: tabular-nums; }
  .goal-text { font-size: 1.05rem; }
  .goal-bar { flex: 1; height: 6px; border-radius: 3px; background: rgb(255 255 255 / 0.08); overflow: hidden; }
  .goal-bar span { display: block; height: 100%; border-radius: inherit; background: rgb(255 255 255 / 0.7); transform-origin: left; transition: width 300ms ease; animation: fill-in 1s var(--ease) 150ms both; }
  .goal.reached .goal-bar span { background: var(--accent); }
  .goal.reached .goal-text { color: var(--accent); }
  @media (prefers-reduced-motion: reduce) { .goal-bar span { transition: none; } }

  .area {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 16px;
    padding: 18px 20px;
    color: var(--text);
    text-decoration: none;
    transition: background-color 120ms ease;
  }
  .area:hover { background: rgb(255 255 255 / 0.04); }
  .area:focus-visible { outline-offset: -3px; }
  .mark {
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: rgb(255 255 255 / 0.05);
    border: 1px solid rgb(255 255 255 / 0.12);
    font-size: 38px;
  }
  .text { display: grid; gap: 2px; min-width: 0; }
  .title { font-family: var(--font-display); font-size: var(--fs-lg); font-weight: 600; letter-spacing: -0.02em; }
  .next { color: var(--muted); font-size: var(--fs-sm); }
  .next.aside { font-size: 1.05rem; line-height: 1.25; }
  .next.waiting { color: var(--accent); font-weight: 500; }
  .score { display: grid; justify-items: end; gap: 0; }
  .rating { font-size: 1.75rem; font-weight: 600; letter-spacing: -0.02em; line-height: 1.1; }
  .delta { font-size: 0.75rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .delta.aside { font-size: 0.95rem; }
  .delta.up { color: var(--good); }
  .delta.down { color: var(--bad); }
  .stats-link {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 12px;
    padding: 14px 20px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--glass-shadow);
    color: var(--text);
    font-weight: 600;
    text-decoration: none;
    transition: background-color 120ms ease;
  }
  .stats-link:hover { background: rgb(255 255 255 / 0.05); }
  .stats-link .hint { margin-left: 6px; font-size: 1.05rem; }
  .chev { color: var(--muted); font-size: 1.25rem; line-height: 1; }
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 12px;
    margin-top: 16px;
    color: var(--muted);
    font-size: var(--fs-sm);
  }
  footer .aside { font-size: 1rem; }
  .actions { display: flex; align-items: center; gap: 16px; }
  .actions .link { display: inline-flex; align-items: center; min-height: 44px; font-size: inherit; line-height: 1.4; }
  .note { margin: 12px 0 0; font-size: var(--fs-sm); }
  .note.good { color: var(--good); }
  .note.bad { color: var(--bad); }
  .link { border: none; background: none; color: var(--muted); text-decoration: underline; text-underline-offset: 3px; padding: 0; font-weight: 450; }
  @media (max-width: 380px) {
    .area { gap: 12px; padding: 16px; }
    .mark { width: 44px; height: 44px; font-size: 32px; }
  }
  @media (min-width: 900px) {
    .title-row, .areas, .stats-link, footer, .note { max-width: 640px; margin-inline: auto; }
  }
  .title { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; }
  .continue {
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 0.72rem;
    font-weight: 650;
    letter-spacing: 0.02em;
  }
</style>
