<script>
  // Rating over recent results: one line, recessive grid, crosshair tooltip.
  import { yRange } from './stats.js';

  /** @type {{ points: { t: number | null, r: number }[], label: string }} */
  let { points, label } = $props();

  let width = $state(320);
  const height = 140;
  const pad = { top: 10, right: 12, bottom: 8, left: 40 };

  const range = $derived(yRange(points.map((p) => p.r)));
  const ticks = $derived.by(() => {
    const [lo, hi] = range;
    const step = (hi - lo) / 2;
    return [lo, lo + step, hi];
  });
  const x = (i) => pad.left + (points.length > 1 ? (i / (points.length - 1)) * (width - pad.left - pad.right) : 0);
  const y = (r) => pad.top + (1 - (r - range[0]) / (range[1] - range[0])) * (height - pad.top - pad.bottom);
  const path = $derived(points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.r).toFixed(1)}`).join(''));

  let hover = $state(null);
  function move(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round(((px - pad.left) / (width - pad.left - pad.right)) * (points.length - 1));
    hover = Math.max(0, Math.min(points.length - 1, i));
  }
  const fmtDate = (t) => (t ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Start');
</script>

<figure class="chart" bind:clientWidth={width}>
  <svg
    {width}
    {height}
    role="img"
    aria-label="{label}: rating from {points[0].r} to {points.at(-1).r} over the last {points.length - 1} results"
    onpointermove={move}
    onpointerleave={() => (hover = null)}
  >
    {#each ticks as tk}
      <line class="grid" x1={pad.left} x2={width - pad.right} y1={y(tk)} y2={y(tk)} />
      <text class="tick" x={pad.left - 8} y={y(tk)} dy="0.32em" text-anchor="end">{Math.round(tk)}</text>
    {/each}
    <path class="line" d={path} pathLength="1" />
    {#if hover !== null}
      <line class="cross" x1={x(hover)} x2={x(hover)} y1={pad.top} y2={height - pad.bottom} />
      <circle class="dot" cx={x(hover)} cy={y(points[hover].r)} r="4.5" />
    {:else}
      <circle class="dot" cx={x(points.length - 1)} cy={y(points.at(-1).r)} r="4.5" />
    {/if}
  </svg>
  {#if hover !== null}
    {@const p = points[hover]}
    <div class="tip" style:left="{Math.min(Math.max(x(hover), 50), width - 50)}px">
      <strong>{p.r}</strong> <span>{fmtDate(p.t)}</span>
    </div>
  {/if}
</figure>

<style>
  .chart { position: relative; margin: 0; width: 100%; touch-action: pan-y; }
  svg { display: block; overflow: visible; }
  .grid { stroke: var(--border); stroke-width: 1; }
  .tick { fill: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  .line { fill: none; stroke: rgb(241 240 238 / 0.85); stroke-dasharray: 1; animation: draw-in 1.2s var(--ease) 0.15s both; stroke-width: 1.8; stroke-linejoin: round; stroke-linecap: round; }
  .cross { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 2 3; }
  .dot { fill: var(--accent); stroke: var(--bg); stroke-width: 2; }
  .tip {
    position: absolute;
    top: -6px;
    transform: translate(-50%, -100%);
    background: var(--text);
    color: var(--bg);
    border-radius: var(--radius-sm);
    padding: 4px 8px;
    font-size: 0.75rem;
    white-space: nowrap;
    pointer-events: none;
    font-variant-numeric: tabular-nums;
  }
  .tip span { opacity: 0.75; margin-left: 4px; }
</style>
