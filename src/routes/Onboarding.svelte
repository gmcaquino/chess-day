<script>
  import AccountForm from '../lib/AccountForm.svelte';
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
  <span class="piece-icon knight mark" aria-hidden="true"></span>
  <h1>Welcome to Chess Day</h1>
  <p class="lead">Openings, midgame decisions and checkmates, at your level. Tell us your rating and we'll pick where you start.</p>

  <form onsubmit={start}>
    <fieldset>
      <legend>Your rating is from</legend>
      <div class="sources">
        {#each Object.entries(SEED_SOURCES) as [key, s] (key)}
          <button type="button" aria-pressed={source === key} onclick={() => (source = key)}>{s.label}</button>
        {/each}
      </div>
    </fieldset>

    <label>
      <span>Rating</span>
      <input type="number" inputmode="numeric" min="100" max="3500" placeholder="1200" bind:value={elo} />
    </label>

    <p class="preview" class:error={!valid && elo !== ''} aria-live="polite">
      {#if valid}
        You'll start at <strong class="num">{seedRating(value, source)}</strong> in each area. Each one then moves with your results.
      {:else if elo !== ''}
        Enter a rating between 100 and 3500.
      {:else}
        Each area keeps its own rating after this.
      {/if}
    </p>

    <button type="submit" class="primary" disabled={!valid}>Start training</button>
    <button type="button" class="link" onclick={skip}>I don't have a rating, start at 1200</button>
  </form>

  <details class="have-account">
    <summary>Already have an account? Sign in</summary>
    <AccountForm intro="Your ratings and progress will load from your account." />
  </details>
</section>

<style>
  .onboarding { max-width: 440px; margin: 32px auto; display: grid; gap: 8px; }
  .mark { font-size: 56px; width: 64px; height: 64px; border-radius: 50%; background-color: var(--accent-soft); background-size: 78%; }
  h1 { margin: 12px 0 0; }
  .lead { margin: 0; color: var(--muted); }
  form { display: grid; gap: 18px; margin-top: 20px; }
  fieldset { border: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  legend, label > span { font-weight: 600; font-size: var(--fs-sm); padding: 0; margin-bottom: 8px; }
  label { display: grid; }
  .sources { display: flex; flex-wrap: wrap; gap: 8px; }
  .sources button { flex: 1 1 auto; padding: 0 14px; }
  input {
    font: inherit;
    font-size: var(--fs-xl);
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    min-height: 60px;
    padding: 0 16px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text);
  }
  input::placeholder { color: color-mix(in srgb, var(--muted) 50%, transparent); }
  input:focus { border-color: var(--accent); outline: none; box-shadow: 0 0 0 3px var(--accent-soft); }
  .preview { margin: -6px 0 0; color: var(--muted); font-size: var(--fs-sm); min-height: 1.5em; }
  .preview strong { color: var(--text); }
  .preview.error { color: var(--bad); }
  .primary { min-height: 52px; }
  .have-account { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border); }
  .have-account summary { cursor: pointer; color: var(--muted); font-size: var(--fs-sm); margin-bottom: 12px; }
  .link { border: none; background: none; color: var(--muted); text-decoration: underline; text-underline-offset: 3px; font-weight: 450; }
</style>
