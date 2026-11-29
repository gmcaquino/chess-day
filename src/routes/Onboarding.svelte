<script>
  import { progress } from '../lib/progress.svelte.js';
  import { completeOnboarding } from '../lib/onboarding.js';
  import { SEED_SOURCES, seedRating } from '../lib/rating.js';

  let source = $state('chesscom');
  let elo = $state('');
  const value = $derived(Number.parseInt(elo, 10));
  const valid = $derived(Number.isFinite(value) && value >= 100 && value <= 3500);

  function start(e) {
    e.preventDefault();
    if (!valid) return;
    progress.update((s) => completeOnboarding(s, value, source));
  }

  function skip() {
    progress.update((s) => completeOnboarding(s, null, source));
  }
</script>

<section class="onboarding">
  <h1>Welcome to Chess Day</h1>
  <p>
    Train openings, midgame decisions and checkmates. Enter your official rating so the
    puzzles start at the right level. It only sets your starting point: each area then keeps
    its own rating that moves with your results.
  </p>

  <form onsubmit={start}>
    <label>
      <span>Where is your rating from?</span>
      <select bind:value={source}>
        {#each Object.entries(SEED_SOURCES) as [key, s] (key)}
          <option value={key}>{s.label}</option>
        {/each}
      </select>
    </label>

    <label>
      <span>Your rating</span>
      <input type="number" inputmode="numeric" min="100" max="3500" placeholder="e.g. 1200" bind:value={elo} />
    </label>

    {#if valid}
      <p class="preview">You will start at <strong>{seedRating(value, source)}</strong> in every area.</p>
    {:else if elo !== ''}
      <p class="preview error">Enter a rating between 100 and 3500.</p>
    {/if}

    <div class="buttons">
      <button type="submit" class="primary" disabled={!valid}>Start training</button>
      <button type="button" onclick={skip}>Skip, start at 1200</button>
    </div>
  </form>
</section>

<style>
  .onboarding { max-width: 480px; margin: 24px auto; }
  h1 { font-size: 1.6rem; margin: 0 0 8px; }
  p { color: var(--muted); line-height: 1.5; }
  form { display: grid; gap: 16px; margin-top: 20px; }
  label { display: grid; gap: 6px; font-weight: 600; }
  select, input {
    font: inherit;
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
  }
  .preview { margin: 0; color: var(--text); }
  .error { color: #c0392b; }
  .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
  .primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .primary:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
