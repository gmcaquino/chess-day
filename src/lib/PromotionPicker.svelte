<script>
  import { tick } from 'svelte';
  import { PROMOTION_ROLES } from './promotion.js';
  import { autoQueenOn } from './settings.js';
  import { progress } from './progress.svelte.js';

  /**
   * Overlay for choosing a promotion piece. Place it inside a position: relative board wrapper.
   * Call ask('white' | 'black'); it resolves with 'q' | 'n' | 'r' | 'b', or null if cancelled.
   * With the "Always promote to a queen" setting on, it resolves 'q' straight away.
   */
  let color = $state(null);
  let resolve = null;
  let pickerEl = $state();

  export function ask(c) {
    if (autoQueenOn(progress.save.settings)) return Promise.resolve('q');
    color = c;
    tick().then(() => pickerEl?.querySelector('button')?.focus());
    return new Promise((r) => {
      resolve = r;
    });
  }

  function done(letter) {
    color = null;
    resolve?.(letter);
    resolve = null;
  }
</script>

{#if color}
  <div class="backdrop" role="presentation" onclick={() => done(null)} onkeydown={(e) => e.key === 'Escape' && done(null)}>
    <div class="picker" bind:this={pickerEl} role="dialog" aria-label="Promote to" tabindex="-1" onclick={(e) => e.stopPropagation()} onkeydown={() => {}}>
      {#each PROMOTION_ROLES as p (p.role)}
        <button onclick={() => done(p.letter)} aria-label={p.name}><span class="piece-icon {p.role} {color}"></span></button>
      {/each}
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: absolute;
    inset: 0;
    z-index: 10;
    display: grid;
    place-items: center;
    background: rgb(23 24 28 / 0.35);
    border-radius: 4px;
  }
  .picker {
    display: flex;
    gap: 6px;
    padding: 8px;
    border-radius: var(--radius);
    background: var(--surface-solid);
    border: 1px solid var(--border);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
    animation: result-in 140ms ease-out;
  }
  button {
    width: calc(var(--board-size) / 6);
    height: calc(var(--board-size) / 6);
    min-width: 52px;
    min-height: 52px;
    padding: 0;
    display: grid;
    place-items: center;
    background: var(--bg);
  }
  button:hover:not(:disabled) { background: var(--accent-soft); border-color: var(--accent); }
  .piece-icon { width: 82%; height: 82%; }
</style>
