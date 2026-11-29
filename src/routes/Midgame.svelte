<script>
  import Board from '../lib/Board.svelte';
  import { href } from '../lib/router.js';
  import { getEngine } from '../lib/engine.js';
  import { formatScore } from '../lib/uci.js';

  let board;
  let last = $state('');
  let hint = $state('');

  async function ask() {
    hint = 'Thinking...';
    const engine = getEngine();
    const { bestMove, lines } = await engine.analyse(board.getFen(), { depth: 12 });
    hint = bestMove
      ? `Engine (${engine.threaded ? 'multi-threaded' : 'single-threaded'}): ${bestMove}, ${formatScore(lines[0]?.score)}`
      : 'No legal moves';
  }
</script>

<a href={href('home')}>&larr; Home</a>
<h1>Midgame</h1>
<p class="note">Positions near your rating with three candidate moves to choose from. Coming soon: for now the board below is free play.</p>

<Board bind:this={board} onmove={(m) => (last = m.san)} />

<div class="bar">
  <span>{last ? `Last move: ${last}` : 'Make a move'}</span>
  <span class="actions">
    <button onclick={ask}>Engine move</button>
    <button onclick={() => { board.reset(); last = ''; hint = ''; }}>Reset</button>
  </span>
</div>
{#if hint}<p class="hint">{hint}</p>{/if}

<style>
  .actions { display: flex; gap: 8px; }
  .hint { max-width: 560px; margin: 8px auto 0; color: var(--muted); }
  h1 { margin: 8px 0 4px; }
  .note { color: var(--muted); margin: 0 0 16px; }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    max-width: 560px;
    margin: 12px auto 0;
  }
</style>
