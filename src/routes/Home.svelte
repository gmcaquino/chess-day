<script>
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { SEED_SOURCES } from '../lib/rating.js';
  import { dueReviews } from '../lib/reviews.js';

  const cards = [
    { route: 'openings', title: 'Openings', blurb: 'Walk through, drill and quiz the openings you pick.', icon: '♞' },
    { route: 'midgame', title: 'Midgame', blurb: 'Pick the best of three candidate moves.', icon: '♜' },
    { route: 'checkmate', title: 'Checkmate', blurb: 'Find the mate and learn the named patterns.', icon: '♛' },
  ];

  const ratings = $derived(progress.save.ratings);
  const reviewsDue = $derived(dueReviews(progress.save.midgame.reviews).length);

  function startOver() {
    if (confirm('Delete all your ratings and progress on this device?')) progress.reset();
  }
</script>

<h1>Train today</h1>
<div class="cards">
  {#each cards as card (card.route)}
    {@const r = ratings[card.route]}
    <a class="card" href={href(card.route)}>
      <span class="icon" aria-hidden="true">{card.icon}</span>
      <span class="body">
        <span class="top">
          <h2>{card.title}</h2>
          <span class="rating" title="Your {card.title} rating">{r.rating}</span>
        </span>
        <p>{card.blurb}</p>
        <span class="games">
          {r.games ? `${r.games} played` : 'Not started'}
          {#if card.route === 'midgame' && reviewsDue}<span class="due"> · {reviewsDue} review{reviewsDue === 1 ? '' : 's'} due</span>{/if}
        </span>
      </span>
    </a>
  {/each}
</div>

<footer>
  {#if progress.save.seedElo}
    <span>Started from {progress.save.seedElo} ({SEED_SOURCES[progress.save.seedSource]?.label ?? 'official rating'}).</span>
  {/if}
  <button class="link" onclick={startOver}>Start over</button>
</footer>

<style>
  h1 { font-size: 1.5rem; margin: 8px 0 16px; }
  .cards {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  }
  .card {
    display: flex;
    gap: 14px;
    padding: 18px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
    text-decoration: none;
  }
  .card:hover, .card:focus-visible { border-color: var(--accent); }
  .icon { font-size: 2rem; line-height: 1; }
  .body { display: grid; gap: 6px; flex: 1; }
  .top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  h2 { margin: 0; font-size: 1.2rem; }
  .rating { font-weight: 700; font-size: 1.2rem; color: var(--accent); font-variant-numeric: tabular-nums; }
  p { margin: 0; color: var(--muted); }
  .games { font-size: 0.85rem; color: var(--muted); }
  .due { color: var(--accent); font-weight: 600; }
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-top: 24px;
    color: var(--muted);
    font-size: 0.9rem;
  }
  .link { border: none; background: none; color: var(--muted); text-decoration: underline; padding: 0; min-height: 44px; }
</style>
