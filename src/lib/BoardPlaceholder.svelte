<script>
  /** Board-sized stand-in shown while a position loads, so the layout does not jump. */
  let { label = 'Loading position' } = $props();
</script>

<div class="placeholder" role="status" aria-label={label}>
  <span class="label">{label}</span>
</div>

<style>
  .placeholder {
    position: relative;
    width: var(--board-size);
    aspect-ratio: 1;
    margin: 0 auto;
    border-radius: 4px;
    background-color: var(--surface);
    background-image: conic-gradient(var(--border) 25%, transparent 0 50%, var(--border) 0 75%, transparent 0);
    background-size: 25% 25%;
    opacity: 0.7;
    animation: breathe 1.6s ease-in-out infinite;
    display: grid;
    place-items: center;
  }
  .label {
    padding: 6px 12px;
    border-radius: 999px;
    background: var(--surface);
    color: var(--muted);
    font-size: var(--fs-sm);
    border: 1px solid var(--border);
  }
  @keyframes breathe { 50% { opacity: 0.45; } }
</style>
