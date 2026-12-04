<script>
  /** One muted line with the session score, e.g. "3 of 4 this session · 2 in a row". */
  import { tallyText } from './session.js';
  let { tally } = $props();
  const text = $derived(tallyText(tally));
</script>

{#if text}<p class="session-score">{text}</p>{/if}

<style>
  .session-score { width: 100%; max-width: var(--content); margin: 8px auto 0; color: var(--muted); font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
</style>
