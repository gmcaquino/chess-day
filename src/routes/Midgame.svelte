<script>
  import Board from '../lib/Board.svelte';
  import { href } from '../lib/router.js';

  let board;
  let last = $state('');
</script>

<a href={href('home')}>&larr; Home</a>
<h1>Midgame</h1>
<p class="note">Positions near your rating with three candidate moves to choose from. Coming soon: for now the board below is free play.</p>

<Board bind:this={board} onmove={(m) => (last = m.san)} />

<div class="bar">
  <span>{last ? `Last move: ${last}` : 'Make a move'}</span>
  <button onclick={() => { board.reset(); last = ''; }}>Reset</button>
</div>

<style>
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
