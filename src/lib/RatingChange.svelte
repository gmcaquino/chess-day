<script>
  /** Shows how a rating moved after a puzzle, e.g. "Checkmate 1532  +12". */
  let { label = 'Rating', before, after, delta } = $props();
  const sign = $derived(delta > 0 ? 'up' : delta < 0 ? 'down' : 'same');
</script>

<div class="change {sign}" role="status" aria-live="polite">
  <span class="label">{label}</span>
  <span class="value">{after}</span>
  <span class="delta" title="was {before}">{delta > 0 ? `+${delta}` : delta === 0 ? '±0' : delta}</span>
</div>

<style>
  .change {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface);
    font-variant-numeric: tabular-nums;
    animation: pop 0.25s ease-out;
  }
  .label { color: var(--muted); font-size: 0.9rem; }
  .value { font-weight: 700; }
  .delta { font-weight: 700; }
  .up .delta { color: var(--good); }
  .down .delta { color: var(--bad); }
  .same .delta { color: var(--muted); }
  @keyframes pop { from { transform: scale(0.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .change { animation: none; } }
</style>
