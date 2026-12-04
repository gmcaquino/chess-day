<script>
  /** Bar per day for the last two weeks, with the daily goal as a dashed line. */
  let { days, goal = 0 } = $props();
  const max = $derived(Math.max(goal, ...days.map((d) => d.count), 1));
  const pct = (n) => `${Math.round((n / max) * 100)}%`;
</script>

<div class="chart">
  <ol class="bars">
    {#each days as d, i (d.key)}
      <li class:empty={!d.count} class:met={goal > 0 && d.count >= goal} class:today={i === days.length - 1}>
        <span class="bar" style="height: {d.count ? pct(d.count) : '3px'}"></span>
        <span class="sr">{d.label}: {d.count} result{d.count === 1 ? '' : 's'}</span>
      </li>
    {/each}
  </ol>
  {#if goal > 0}<span class="goal" style="bottom: {pct(goal)}" aria-hidden="true"></span>{/if}
</div>
<div class="axis" aria-hidden="true"><span>{days[0]?.label}</span><span>Today</span></div>

<style>
  .chart { position: relative; height: 72px; }
  .bars { display: flex; align-items: flex-end; gap: 4px; height: 100%; margin: 0; padding: 0; list-style: none; }
  .bars li { flex: 1; height: 100%; display: flex; align-items: flex-end; }
  .bar { width: 100%; border-radius: 3px 3px 0 0; background: color-mix(in srgb, var(--accent) 45%, var(--surface)); }
  .met .bar { background: var(--accent); }
  .empty .bar { background: var(--border); }
  .goal { position: absolute; left: 0; right: 0; border-top: 1.5px dashed color-mix(in srgb, var(--text) 35%, transparent); pointer-events: none; }
  .axis { display: flex; justify-content: space-between; margin-top: 6px; color: var(--muted); font-size: 0.75rem; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
