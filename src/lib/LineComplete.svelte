<script>
  /**
   * What to do once a line is finished. The parent supplies the glass surface.
   * Props: name (the line), ondrill, onnext (null hides Next line), onchoices
   */
  let { name = '', ondrill, onnext = null, onchoices } = $props();
</script>

<div class="complete">
  <h3>Line complete</h3>
  <p>{name}</p>
  <div class="choices">
    <button class="primary" onclick={ondrill}>Drill it</button>
    {#if onnext}<button onclick={onnext}>Next line</button>{/if}
    <button onclick={onchoices}>Back to choices</button>
  </div>
</div>

<style>
  .complete { display: grid; gap: 6px; }
  h3 { margin: 0; font-size: 0.95rem; letter-spacing: -0.01em; }
  p { margin: 0; font-size: var(--fs-sm); color: var(--muted); overflow-wrap: anywhere; }
  .choices { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
  button { flex: 1 1 auto; white-space: nowrap; }
  @media (max-width: 480px) { h3 { font-size: 0.85rem; } }
</style>
