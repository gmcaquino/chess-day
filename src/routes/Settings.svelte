<script>
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { account } from '../lib/account.svelte.js';
  import AccountForm from '../lib/AccountForm.svelte';
  import { SHORTCUT_HELP } from '../lib/shortcuts.js';
  import { LEARN_BATCH_CHOICES } from '../lib/learn.js';
  import { BOARD_THEMES, DEFAULT_SETTINGS, GOAL_CHOICES, SETTING_LABELS, boardTheme, isDefaultSettings, restoreDefaults } from '../lib/settings.js';

  const settings = $derived({ ...DEFAULT_SETTINGS, ...progress.save.settings });
  const atDefaults = $derived(isDefaultSettings(settings));
  let restored = $state(false);

  function restore() {
    progress.update(restoreDefaults);
    restored = true;
  }

  // Any later change hides the "restored" note.
  $effect(() => {
    if (!atDefaults) restored = false;
  });

  function setGoal(n) {
    progress.update((s) => {
      s.settings = { ...DEFAULT_SETTINGS, ...s.settings, dailyGoal: n };
    });
  }

  function setBatch(n) {
    progress.update((s) => {
      s.settings = { ...DEFAULT_SETTINGS, ...s.settings, learnBatch: n };
    });
  }

  function setTheme(t) {
    progress.update((s) => {
      s.settings = { ...DEFAULT_SETTINGS, ...s.settings, boardTheme: t };
    });
  }

  function toggle(key) {
    progress.update((s) => {
      s.settings = { ...DEFAULT_SETTINGS, ...s.settings, [key]: !settings[key] };
    });
  }

  const SYNC_TEXT = { idle: '', syncing: 'Syncing…', offline: 'Offline. Changes will sync when you are back online.', error: 'Sync failed. Try again in a moment.' };
  const syncText = $derived(
    account.status === 'synced' && account.lastSync
      ? `Synced at ${account.lastSync.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
      : SYNC_TEXT[account.status] ?? '',
  );
</script>

<h1>Settings</h1>

<section class="account" aria-labelledby="account-h">
  <h2 id="account-h">Account</h2>
  {#if account.signedIn}
    <div class="list acct-card">
      <div class="acct-row">
        <span class="text">
          <span class="label">{account.email}</span>
          <span class="hint">Your ratings, lists and settings are saved to your account and follow you to any device you sign in on.</span>
        </span>
      </div>
      <div class="acct-actions">
        <button onclick={() => account.sync()} disabled={account.status === 'syncing'}>Sync now</button>
        <button onclick={() => account.signOut()}>Sign out</button>
        <span class="fine" role="status">{syncText}</span>
      </div>
    </div>
    <p class="fine">Signing out keeps your progress on this device.</p>
  {:else}
    <div class="list acct-card"><AccountForm /></div>
  {/if}
</section>

<ul class="list settings">
  {#each Object.entries(SETTING_LABELS) as [key, { label, hint }] (key)}
    <li>
      <label class="row">
        <span class="text">
          <span class="label">{label}</span>
          <span class="hint">{hint}</span>
        </span>
        <input type="checkbox" role="switch" checked={settings[key]} onchange={() => toggle(key)} />
      </label>
    </li>
  {/each}
  <li>
    <div class="row goal-row">
      <span class="text">
        <span class="label" id="theme-label">Board colours</span>
        <span class="hint">Square colours on every board.</span>
      </span>
      <div class="themes" role="radiogroup" aria-labelledby="theme-label">
        {#each Object.entries(BOARD_THEMES) as [key, t] (key)}
          <button class="theme" role="radio" aria-checked={boardTheme(settings) === key} onclick={() => setTheme(key)}>
            <span class="swatch" style="--l: {t.colors[0]}; --d: {t.colors[1]}" aria-hidden="true"></span>
            {t.label}
          </button>
        {/each}
      </div>
    </div>
  </li>
  <li>
    <div class="row goal-row">
      <span class="text">
        <span class="label" id="goal-label">Daily goal</span>
        <span class="hint">Puzzles and positions per day, shown on the home screen.</span>
      </span>
      <div class="segmented goal-choices" role="tablist" aria-labelledby="goal-label">
        {#each GOAL_CHOICES as n (n)}
          <button role="tab" aria-selected={settings.dailyGoal === n} onclick={() => setGoal(n)}>{n || 'Off'}</button>
        {/each}
      </div>
    </div>
  </li>
  <li>
    <div class="row goal-row">
      <span class="text">
        <span class="label" id="batch-label">Learn session length</span>
        <span class="hint">New opening moves per Learn session before a short summary.</span>
      </span>
      <div class="segmented goal-choices" role="radiogroup" aria-labelledby="batch-label">
        {#each LEARN_BATCH_CHOICES as n (n)}
          <button role="radio" aria-checked={settings.learnBatch === n} onclick={() => setBatch(n)}>{n}</button>
        {/each}
      </div>
    </div>
  </li>
</ul>
<p class="fine">Board colours change right away; other changes apply to the next board you open. They are saved on this device and included in backups.</p>
<div class="restore">
  <button onclick={restore} disabled={atDefaults}>Restore defaults</button>
  <span class="fine" role="status">{restored ? 'Settings are back to their defaults. Your progress is unchanged.' : ''}</span>
</div>

<section class="keys" aria-labelledby="keys-h">
  <h2 id="keys-h">Keyboard shortcuts</h2>
  <p class="hint">On the training screens. Press ? there to see this list.</p>
  <dl class="list">
    {#each SHORTCUT_HELP as k (k.what)}
      <div class="key-row"><dt>{#each k.keys as c (c)}<kbd>{c}</kbd>{/each}</dt><dd>{k.what}</dd></div>
    {/each}
  </dl>
</section>

<style>
  h1 { margin: 8px 0 16px; }
  .account { max-width: 640px; margin: 0 auto 28px; }
  .account h2 { margin: 0 0 10px; font-size: var(--fs-lg); }
  .acct-card { display: grid; gap: 12px; padding: 16px 20px; margin: 0; }
  .acct-row .text { display: grid; gap: 2px; }
  .acct-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .acct-actions .fine { margin: 0; }
  .keys { max-width: 640px; margin: 28px auto 0; }
  .keys h2 { margin: 0 0 2px; font-size: var(--fs-lg); }
  .keys dl { margin: 10px 0 0; }
  .key-row { display: grid; grid-template-columns: 9rem 1fr; gap: 12px; align-items: center; padding: 10px 20px; }
  .key-row + .key-row { border-top: 1px solid var(--border); }
  dt { display: flex; gap: 4px; }
  dd { margin: 0; color: var(--muted); font-size: var(--fs-sm); }
  dt kbd { min-width: 1.8em; padding: 1px 6px; text-align: center; font-family: inherit; font-size: 0.8rem; font-weight: 600; line-height: 1.6; border: 1px solid var(--border); border-bottom-width: 2px; border-radius: 5px; background: var(--bg); color: var(--text); }
  @media (hover: none), (pointer: coarse) { .keys { display: none; } }
  .settings, .fine, .restore, h1 { max-width: 640px; margin-inline: auto; }
  .restore { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 16px; }
  .restore .fine { margin: 0; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 20px; cursor: pointer; }
  .text { display: grid; gap: 2px; }
  .goal-row { cursor: default; flex-wrap: wrap; }
  .goal-choices { flex: none; }
  .themes { display: flex; gap: 8px; flex-wrap: wrap; }
  .theme { display: grid; justify-items: center; gap: 4px; min-width: 64px; padding: 8px 10px; font-size: var(--fs-sm); font-weight: 550; }
  .theme[aria-checked='true'] { border-color: rgb(255 255 255 / 0.6); box-shadow: 0 0 0 1px rgb(255 255 255 / 0.6); color: var(--text); }
  .swatch { width: 32px; height: 32px; border-radius: 4px; background: conic-gradient(var(--d) 0 25%, var(--l) 0 50%, var(--d) 0 75%, var(--l) 0); }
  .goal-choices button { flex: none; min-width: 44px; min-height: 36px; }
  .label { font-weight: 600; }
  .hint, .fine { color: var(--muted); font-size: var(--fs-sm); }
  .hint { font-family: var(--font-aside); font-style: italic; font-size: 1.05rem; line-height: 1.3; }
  .fine { margin-top: 12px; }
  input[type='checkbox'] {
    appearance: none;
    flex: none;
    width: 44px;
    height: 26px;
    border-radius: 13px;
    background: var(--border);
    position: relative;
    cursor: pointer;
    transition: background-color 150ms ease;
    margin: 0;
  }
  input[type='checkbox']::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #f1f0ee;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.25);
    transition: transform 150ms ease;
  }
  input[type='checkbox']:checked { background: var(--accent); }
  input[type='checkbox']:checked::after { transform: translateX(18px); }
  input[type='checkbox']:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) {
    input[type='checkbox'], input[type='checkbox']::after { transition: none; }
  }
</style>
