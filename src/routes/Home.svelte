<script>
  import { href } from '../lib/router.js';

  const cards = [
    { route: 'openings', title: 'Openings', blurb: 'Walk through, drill and quiz the openings you pick.' },
    { route: 'midgame', title: 'Midgame', blurb: 'Pick the best of three candidate moves.' },
    { route: 'checkmate', title: 'Checkmate', blurb: 'Find the mate and learn the named patterns.' },
  ];
</script>

<h1>Train today</h1>
<div class="cards">
  {#each cards as card (card.route)}
    <a class="card" href={href(card.route)}>
      <h2>{card.title}</h2>
      <p>{card.blurb}</p>
    </a>
  {/each}
</div>

<style>
  h1 { font-size: 1.5rem; margin: 8px 0 16px; }
  .cards {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  }
  .card {
    display: block;
    padding: 20px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    text-decoration: none;
  }
  .card:hover { border-color: var(--accent); }
  h2 { margin: 0 0 6px; font-size: 1.2rem; }
  p { margin: 0; color: var(--muted); }
</style>
