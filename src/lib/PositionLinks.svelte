<script>
  /** "Play it out", "Analyse on Lichess" and "Copy position" for a position after answering. */
  import { analysisUrl } from './lichess.js';
  import { copyText } from './clipboard.js';
  import PlayOut from './PlayOut.svelte';
  let { fen, color = 'white' } = $props();
  let playing = $state(false);
  let state = $state('idle'); // idle | copied | failed
  let timer;

  async function copy() {
    state = (await copyText(fen)) ? 'copied' : 'failed';
    clearTimeout(timer);
    timer = setTimeout(() => (state = 'idle'), 2000);
  }
</script>

<div class="links">
  {#if fen}<button class="play" onclick={() => (playing = true)}>Play it out</button>{/if}
  <a class="analyse" href={analysisUrl(fen, color)} target="_blank" rel="noopener noreferrer">Analyse on Lichess &nearr;</a>
  <button class="copy" onclick={copy} aria-live="polite">
    {state === 'copied' ? 'Copied' : state === 'failed' ? "Couldn't copy" : 'Copy position'}
  </button>
</div>
{#if playing}<PlayOut {fen} {color} onclose={() => (playing = false)} />{/if}

<style>
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; margin-top: 8px; }
  .links :global(a.analyse) { margin-top: 0; }
  .play { min-height: 32px; padding: 0 12px; font-size: var(--fs-sm); font-weight: 650; color: var(--accent); }
  .copy { min-height: 32px; padding: 0 10px; font-size: var(--fs-sm); font-weight: 550; }
</style>
