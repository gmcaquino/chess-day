<script>
  /**
   * The verdict on a move, directly above the board. The row is always there,
   * two lines high, so the board never moves when a verdict comes or goes.
   * Props: feedback ({ tone: 'good' | 'ok' | 'bad', headline, detail? } or null).
   * Pass a new object for each verdict so a repeat is announced again.
   */
  let { feedback = null } = $props();
</script>

<div class="verdict" aria-live="polite">
  {#key feedback}
    {#if feedback}
      <p class="result {feedback.tone}">{feedback.headline}{#if feedback.detail}{' '}<span class="detail">{feedback.detail}</span>{/if}</p>
    {/if}
  {/key}
</div>

<style>
  .verdict { display: grid; align-content: end; width: var(--board-size); min-height: 52px; margin: 0 auto 4px; }
  /* Compact, so two lines fit the row on a narrow phone. */
  .result { font-size: var(--fs-sm); line-height: 1.35; padding: 6px 10px 6px 26px; }
  .result::before { top: calc(6px + 0.675em - 4px); left: 11px; }
</style>
