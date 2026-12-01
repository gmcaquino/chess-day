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
  }
  .label { color: var(--muted); font-size: var(--fs-sm); }
  .value { font-weight: 700; font-size: 1.1rem; }
  .delta { font-weight: 700; font-size: 1.1rem; }
  .up { border-color: color-mix(in srgb, var(--good) 45%, var(--border)); }
  .down { border-color: color-mix(in srgb, var(--bad) 45%, var(--border)); }
  .up .delta { color: var(--good); }
  .down .delta { color: var(--bad); }
  .same .delta { color: var(--muted); }
</style>
