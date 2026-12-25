<script>
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { areaStats, trainingSummary, weekChange, weekChangeText } from '../lib/stats.js';
  import { MATING_PATTERNS } from '../lib/data/patterns.js';
  import { TACTIC_THEMES } from '../lib/data/tactics.js';
  import RatingChart from '../lib/RatingChart.svelte';
  import ActivityBars from '../lib/ActivityBars.svelte';
  import { longestStreak, recentDays, recentSummary, streakText, trainingStreak } from '../lib/streak.js';
  import { DEFAULT_SETTINGS } from '../lib/settings.js';
  import { ENDGAMES } from '../lib/data/endgames.js';
  import { endgameSummary } from '../lib/endgame.js';
  import { savedOpenings } from '../lib/savedOpenings.svelte.js';

  const AREAS = [
    { key: 'openings', title: 'Openings', unit: 'quiz question' },
    { key: 'midgame', title: 'Midgame', unit: 'position' },
    { key: 'checkmate', title: 'Checkmate', unit: 'puzzle' },
    { key: 'tactics', title: 'Tactics', unit: 'puzzle' },
  ];
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const stats = $derived(AREAS.map((a) => ({ ...a, s: areaStats(progress.save.ratings[a.key]), week: weekChange(progress.save.ratings[a.key]) })));
  const saved = savedOpenings(() => progress.save);
  const summary = $derived(trainingSummary(progress.save, MATING_PATTERNS, Date.now(), TACTIC_THEMES, saved.byId));
  const days = $derived(recentDays(progress.save));
  const streakLine = $derived(streakText(trainingStreak(progress.save).streak, longestStreak(progress.save)));
  const endgames = $derived(endgameSummary(progress.save, ENDGAMES));
  const goal = $derived({ ...DEFAULT_SETTINGS, ...progress.save.settings }.dailyGoal);
</script>

<h1>Your progress</h1>

<div class="areas">
  <section class="area glass" aria-labelledby="h-recent">
    <div class="head">
      <h2 id="h-recent">Last 14 days</h2>
    </div>
    <p class="summary aside">{recentSummary(days)}{goal ? ` · goal ${goal} a day` : ''}</p>
    {#if streakLine}<p class="summary streak aside">{streakLine}</p>{/if}
    <ActivityBars {days} {goal} />
  </section>

  <section class="area glass" aria-labelledby="h-endgames">
    <div class="head">
      <h2 id="h-endgames">Endgames</h2>
      <span class="rating">{endgames.mastered}<span class="of">/{endgames.total}</span></span>
    </div>
    <p class="summary aside">{endgames.mastered} mastered{endgames.tried > endgames.mastered ? `, ${endgames.tried - endgames.mastered} tried` : ''}. <a href={href('endgames')}>Practise endgames</a></p>
  </section>

  {#each stats as { key, title, unit, s, week } (key)}
    <section class="area glass" aria-labelledby="h-{key}">
      <div class="head">
        <h2 id="h-{key}">{title}</h2>
        <span class="rating-wrap">
          {#if week !== null}<span class="week" class:up={week > 0} class:down={week < 0}>{weekChangeText(week)}</span>{/if}
          <span class="rating">{s.rating}</span>
        </span>
      </div>
      <p class="summary aside">{summary[key]}</p>
      {#if s.points.length > 1}
        <RatingChart points={s.points} label="{title} rating" />
        <dl class="nums">
          <div><dt>Played</dt><dd>{s.games}</dd></div>
          <div><dt>Success</dt><dd>{s.successRate}%</dd></div>
          <div><dt>Best</dt><dd>{s.best}</dd></div>
          <div><dt>Streak</dt><dd>{s.streak}</dd></div>
        </dl>
        {#if s.recent < s.games}
          <p class="fine aside">Chart, success rate and best cover your last {plural(s.recent, unit)}.</p>
        {/if}
      {:else}
        <p class="empty">No results yet. <a href={href(key)}>Start training</a></p>
      {/if}
    </section>
  {/each}
</div>

<style>
  h1 { margin: 12px 0 16px; }
  .areas { display: grid; gap: 12px; }
  .area {
    padding: 16px 20px 18px;
    display: grid;
    gap: 12px;
    min-width: 0;
  }
  .head { display: flex; justify-content: space-between; align-items: baseline; }
  h2 { margin: 0; }
  .summary { margin: -6px 0 0; color: var(--muted); font-size: 1.05rem; font-variant-numeric: tabular-nums; }
  .rating-wrap { display: flex; align-items: baseline; gap: 10px; }
  .week { color: var(--muted); font-size: var(--fs-sm); font-weight: 600; font-variant-numeric: tabular-nums; }
  .week.up { color: var(--good); }
  .week.down { color: var(--bad); }
  .rating { font-size: var(--fs-xl); font-weight: 600; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .of { font-size: var(--fs-sm); color: var(--muted); font-weight: 500; }
  .nums { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0; }
  .nums div { display: grid; gap: 2px; }
  dt { font-family: var(--font-aside); font-style: italic; color: var(--muted); font-size: 0.95rem; }
  dd { margin: 0; font-family: var(--font-display); font-weight: 600; font-variant-numeric: tabular-nums; }
  .fine, .empty { margin: 0; color: var(--muted); font-size: var(--fs-sm); }
  .fine.aside { font-size: 1rem; }
  @media (min-width: 900px) {
    h1, .areas { max-width: 640px; margin-inline: auto; }
  }
</style>
