<script>
  // Email + password sign-in for the personal account (KAN-63).
  import { account } from './account.svelte.js';

  let { intro = 'Sign in to keep your progress safe and use it on your phone and computer.' } = $props();

  let email = $state('');
  let password = $state('');
  let busy = $state(false);
  let error = $state('');

  async function submit(create) {
    if (!email.trim() || !password) {
      error = 'Enter your email and a password.';
      return;
    }
    busy = true;
    error = '';
    const r = await account.signIn(email, password, create);
    busy = false;
    if (!r.ok) error = r.error;
    else password = '';
  }
</script>

<form onsubmit={(e) => { e.preventDefault(); submit(false); }}>
  {#if intro}<p class="hint">{intro}</p>{/if}
  <label class="field"><span class="label">Email</span><input type="email" autocomplete="email" bind:value={email} required /></label>
  <label class="field"><span class="label">Password</span><input type="password" autocomplete="current-password" minlength="6" bind:value={password} required /></label>
  <div class="actions">
    <button class="primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    <button type="button" onclick={() => submit(true)} disabled={busy}>Create account</button>
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</form>

<style>
  form { display: grid; gap: 12px; text-align: left; }
  .hint { margin: 0; color: var(--muted); font-family: var(--font-aside); font-style: italic; font-size: 1.05rem; line-height: 1.3; }
  .field { display: grid; gap: 4px; }
  .label { font-weight: 600; }
  .actions { display: flex; gap: 10px; flex-wrap: wrap; }
  .error { margin: 0; color: var(--bad); font-size: var(--fs-sm); }
</style>
