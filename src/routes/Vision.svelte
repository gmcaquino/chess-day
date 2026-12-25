<script>
  import { onDestroy } from 'svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { logActivity } from '../lib/streak.js';
  import { playResult } from '../lib/sound.js';
  import { BOARD_THEMES, boardTheme } from '../lib/settings.js';
  import VoiceButton from '../lib/VoiceButton.svelte';
  import { topOnNewScreen } from '../lib/screen.svelte.js';
  import { DURATION, MODES, ORIENTATIONS, bestKey, choices, isLight, nextSquare, recordRun, scoreRun, squareAt } from '../lib/vision.js';

  const FLASH_MS = 260;

  let mode = $state('find');
  let orientation = $state('white');
  let phase = $state('setup'); // setup | run | done
  let side = $state('white'); // board side at the bottom for this run
  let target = $state(null);
  let options = $state([]);
  let answers = $state([]);
  let left = $state(DURATION);
  let flash = $state(null); // { sq, ok, picked }
  let result = $state(null); // { correct, wrong, accuracy, best, isNew }
  // The run's result shows under the same board, so only setup and run are screens.
  topOnNewScreen(() => (phase === 'setup' ? 'setup' : 'run'));

  let timer = null;
  let flashTimer = null;
  let endsAt = 0;

  const colors = $derived(BOARD_THEMES[boardTheme(progress.save.settings)].colors);
  const bests = $derived(progress.save.vision?.best ?? {});
  const score = $derived(answers.filter((a) => a.ok).length);
  const cells = $derived(Array.from({ length: 64 }, (_, i) => squareAt(Math.floor(i / 8), i % 8, side)));

  function ask() {
    target = nextSquare(Math.random, target);
    if (mode === 'name') options = choices(target);
  }

  function start() {
    side = orientation === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : orientation;
    answers = [];
    flash = null;
    result = null;
    target = null;
    ask();
    left = DURATION;
    endsAt = Date.now() + DURATION * 1000;
    phase = 'run';
    clearInterval(timer);
    timer = setInterval(tick, 100);
  }

  function tick() {
    const ms = endsAt - Date.now();
    left = Math.max(0, Math.ceil(ms / 1000));
    if (ms <= 0) finish();
  }

  function finish() {
    clearInterval(timer);
    timer = null;
    const s = scoreRun(answers);
    let rec;
    progress.update((save) => {
      rec = recordRun(save, mode, orientation, s.correct);
      if (answers.length) logActivity(save);
    });
    result = { ...s, ...rec };
    phase = 'done';
  }

  function answer(picked) {
    if (phase !== 'run') return;
    const ok = picked === target;
    answers.push({ square: target, picked, ok });
    flash = { sq: target, picked, ok };
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => (flash = null), FLASH_MS);
    playResult(ok);
    ask();
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    phase = 'setup';
  }

  onDestroy(() => {
    clearInterval(timer);
    clearTimeout(flashTimer);
  });

  // pointerdown answers at once on phones (no click delay); keyboard still uses click.
  function press(e, value) {
    if (e.type === 'pointerdown' && e.button !== 0) return;
    if (e.type === 'click' && e.detail !== 0) return; // already handled on pointerdown
    e.preventDefault();
    answer(value);
  }
</script>

<a class="back-link" href={href('home')}>&larr; Home</a>

<h1>Board vision</h1>

{#if phase === 'setup'}
  <p class="intro">Learn the squares without the coordinates. Find the named square, or name the marked one, as many as you can in {DURATION} seconds.</p>

  <fieldset class="pick">
    <legend>Drill</legend>
    {#each Object.entries(MODES) as [k, label] (k)}
      <button class:on={mode === k} aria-pressed={mode === k} onclick={() => (mode = k)}>{label}</button>
    {/each}
  </fieldset>
  <fieldset class="pick">
    <legend>Board from</legend>
    {#each Object.entries(ORIENTATIONS) as [k, label] (k)}
      <button class:on={orientation === k} aria-pressed={orientation === k} onclick={() => (orientation = k)}>{label}</button>
    {/each}
  </fieldset>
  <button class="primary go" onclick={start}>Start</button>

  <h2>Personal bests</h2>
  <table class="bests">
    <thead><tr><th></th>{#each Object.values(ORIENTATIONS) as o (o)}<th>{o}</th>{/each}</tr></thead>
    <tbody>
      {#each Object.entries(MODES) as [m, label] (m)}
        <tr>
          <th scope="row">{label}</th>
          {#each Object.keys(ORIENTATIONS) as o (o)}<td>{bests[bestKey(m, o)] ?? '–'}</td>{/each}
        </tr>
      {/each}
    </tbody>
  </table>
{:else}
  <div class="run">
    <div class="bar">
      <span class="ask">
        {#if phase === 'done'}
          Time.
        {:else if mode === 'find'}
          Find <strong class="target">{target}</strong>
        {:else}
          Name the marked square
        {/if}
      </span>
      <span class="meta"><span class="score" aria-label="Correct">{score}</span><span class="time" class:low={left <= 5} aria-label="Seconds left">{left}s</span></span>
    </div>
    <div class="timeline" aria-hidden="true"><span style="width: {(100 * left) / DURATION}%"></span></div>
    <p class="side muted">{side === 'white' ? 'White' : 'Black'} at the bottom</p>

    <div class="board" class:find={mode === 'find' && phase === 'run'} style="--light: {colors[0]}; --dark: {colors[1]}" role={mode === 'find' ? 'grid' : 'img'} aria-label="Board without coordinates">
      {#each cells as sq (sq)}
        {@const marked = mode === 'name' && phase === 'run' && sq === target}
        {#if mode === 'find'}
          <button
            class="sq"
            class:light={isLight(sq)}
            class:good={flash && flash.sq === sq}
            class:bad={flash && !flash.ok && flash.picked === sq}
            aria-label="Square"
            tabindex={phase === 'run' ? 0 : -1}
            disabled={phase !== 'run'}
            onpointerdown={(e) => press(e, sq)}
            onclick={(e) => press(e, sq)}
          ></button>
        {:else}
          <span class="sq" class:light={isLight(sq)} class:marked class:good={flash && flash.sq === sq} class:bad={flash && !flash.ok && flash.sq === sq}></span>
        {/if}
      {/each}
    </div>

    {#if phase === 'run' && mode === 'name'}
      <div class="choices">
        {#each options as o (o)}
          <button onpointerdown={(e) => press(e, o)} onclick={(e) => press(e, o)}>{o}</button>
        {/each}
      </div>
    {/if}

    {#if phase === 'run'}
      <VoiceButton mode="square" active={phase === 'run'} onsquare={answer} keepListening={true} />
      <button class="link stop" onclick={stop}>Stop</button>
    {:else if result}
      <div class="done" role="status">
        <p><strong>{result.correct} correct</strong>, {result.wrong} wrong ({result.accuracy}%). {#if result.isNew}<span class="new">New best!</span>{:else}Best: {result.best}.{/if}</p>
        {#if answers.some((a) => !a.ok)}
          <p class="muted misses">Missed: {answers.filter((a) => !a.ok).map((a) => a.square).join(', ')}</p>
        {/if}
        <div class="row">
          <button class="primary" onclick={start}>Again</button>
          <button onclick={() => (phase = 'setup')}>Change drill</button>
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .intro { color: var(--muted); max-width: 640px; }
  h2 { font-size: 1rem; margin: 20px 0 6px; }
  .pick { border: none; padding: 0; margin: 0 0 12px; display: flex; flex-wrap: wrap; gap: 6px; }
  .pick legend { font-size: 0.85rem; color: var(--muted); margin-bottom: 4px; padding: 0; }
  .pick button.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--surface)); font-weight: 650; }
  .go { min-width: 140px; }
  .bests { border-collapse: collapse; font-size: 0.9rem; }
  .bests th, .bests td { padding: 6px 10px; text-align: center; border-bottom: 1px solid var(--border); }
  .bests th[scope='row'] { text-align: left; font-weight: 600; }
  .bests thead th { color: var(--muted); font-weight: 600; }

  .run { width: var(--board-size); max-width: 100%; }
  /* Where training screens have two columns, the nav moves into the room right of this board too. */
  @media (min-width: 900px) and (min-height: 560px) {
    :global(:root:has(.run > .board)) { --dock-x: calc(round(down, min(560px, max(280px, 100dvh - 290px)), 8px) / 2); }
  }
  .bar { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .ask { font-size: 1.15rem; }
  .target { font-size: 1.6rem; font-variant-numeric: tabular-nums; }
  .meta { display: flex; gap: 12px; align-items: baseline; font-variant-numeric: tabular-nums; }
  .score { font-size: 1.4rem; font-weight: 700; color: var(--good); }
  .time { font-weight: 650; }
  .time.low { color: var(--bad); }
  .timeline { height: 4px; background: var(--border); border-radius: 2px; overflow: hidden; margin: 6px 0 2px; }
  .timeline span { display: block; height: 100%; background: var(--accent); transition: width 0.1s linear; }
  .side { margin: 2px 0 6px; font-size: 0.82rem; }
  .muted { color: var(--muted); }

  .board { display: grid; grid-template-columns: repeat(8, 1fr); width: 100%; aspect-ratio: 1; border-radius: 4px; overflow: hidden; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  .sq { display: block; padding: 0; margin: 0; border: none; border-radius: 0; min-width: 0; min-height: 0; background: var(--dark); position: relative; transition: none; -webkit-tap-highlight-color: transparent; }
  button.sq:active:not(:disabled), button.sq:hover:not(:disabled) { background: var(--dark); }
  button.sq.light:active:not(:disabled), button.sq.light:hover:not(:disabled) { background: var(--light); }
  .sq.light { background: var(--light); }
  .find .sq { cursor: pointer; }
  button.sq:disabled { opacity: 1; cursor: default; }
  .sq.marked::after { content: ''; position: absolute; inset: 12%; border-radius: 50%; background: var(--accent); opacity: 0.85; }
  .sq.good { background: var(--good) !important; }
  .sq.bad { background: var(--bad) !important; }
  .choices { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 10px; }
  .choices button { font-size: 1.1rem; padding: 12px 0; transition: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .stop { margin-top: 10px; }
  .done { margin-top: 10px; }
  .done p { margin: 0 0 6px; }
  .new { color: var(--good); font-weight: 700; }
  .misses { font-size: 0.85rem; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; }
</style>
