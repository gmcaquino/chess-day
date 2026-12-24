<script>
  import TrainLayout from '../lib/TrainLayout.svelte';
  import PositionBoard from '../lib/PositionBoard.svelte';
  import PromotionPicker from '../lib/PromotionPicker.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { logActivity } from '../lib/streak.js';
  import { getEngine } from '../lib/engine.js';
  import { movableDests } from '../lib/midgame.js';
  import { needsPromotion } from '../lib/promotion.js';
  import { SITES, analyseGame, download, findMistakes, gameFromPgn, judge, moveLabel, pawns, sanOf, splitPgn } from '../lib/mygames.js';
  import { addAnalysis, answer, loadGames, queue, writeGames } from '../lib/mygamesStore.js';
  import { topOnNewScreen } from '../lib/screen.svelte.js';

  const COUNTS = [20, 30, 50];
  // Phones analyse a little shallower so a batch of games stays quick.
  const DEPTH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 9 : 11;

  let data = $state(loadGames());
  let site = $state(data.site);
  let username = $state(data.username);
  let count = $state(COUNTS[0]);
  let pasteOpen = $state(false);
  let pasted = $state('');

  let phase = $state('idle'); // idle | downloading | analysing
  let error = $state('');
  let done = $state(0);
  let total = $state(0);
  let found = $state(0);
  let signal = { cancelled: false };

  let puzzle = $state(null);
  let result = $state(null); // { correct, san }
  let checking = $state(false);
  let picker = $state();
  // The list or a puzzle; Next mistake stays on the puzzle screen.
  topOnNewScreen(() => (puzzle ? 'puzzle' : 'list'));

  const games = $derived(Object.values(data.games).sort((a, b) => (b.date || '').localeCompare(a.date || '')));
  const todo = $derived(queue(data));
  const game = $derived(puzzle ? data.games[puzzle.game] : null);
  const movable = $derived(puzzle && !result && !checking ? { color: game?.color, dests: movableDests(puzzle.fen) } : null);
  const shownFen = $derived(result?.fen ?? puzzle?.fen);

  function save(fn) {
    const draft = $state.snapshot(data);
    fn(draft);
    data = draft;
    writeGames(draft);
  }

  async function run(list) {
    const fresh = list.filter((g) => !data.games[g.id]?.analysed);
    total = fresh.length;
    done = 0;
    found = 0;
    if (!fresh.length) {
      phase = 'idle';
      error = list.length ? '' : 'No standard games found for that player.';
      return;
    }
    phase = 'analysing';
    const engine = getEngine();
    const mySignal = (signal = { cancelled: false });
    for (const g of fresh) {
      let res;
      try {
        res = await analyseGame(g, (fen) => engine.analyse(fen, { depth: DEPTH }), mySignal);
      } catch {
        error = 'The chess engine stopped on this browser. Reload the page and try again; games analysed so far are kept.';
        break;
      }
      if (!res || mySignal.cancelled) break;
      const mistakes = findMistakes(g, res.evals, res.best).map((m) => ({ ...m, bestSan: sanOf(m.fen, m.best) }));
      save((d) => addAnalysis(d, g, mistakes));
      found += mistakes.length;
      done++;
    }
    phase = 'idle';
  }

  async function fetchGames(e) {
    e?.preventDefault();
    const name = username.trim();
    if (!name) return;
    error = '';
    save((d) => {
      d.site = site;
      d.username = name;
    });
    phase = 'downloading';
    try {
      await run(await download(site, name, count));
    } catch (err) {
      phase = 'idle';
      error = err?.message?.includes('fetch') ? `Could not reach ${SITES[site].label}. Check your connection and try again.` : err?.message ?? 'Download failed.';
    }
  }

  async function analysePasted() {
    const name = username.trim();
    error = '';
    if (!name) {
      error = 'Type your username first, so the app knows which side you played.';
      return;
    }
    const list = splitPgn(pasted).map((p) => gameFromPgn(p, name)).filter(Boolean);
    if (!list.length) {
      error = `No games with ${name} found in that PGN.`;
      return;
    }
    pasteOpen = false;
    pasted = '';
    await run(list);
  }

  function cancel() {
    signal.cancelled = true;
    getEngine().stop();
  }

  function start() {
    puzzle = todo[0] ?? null;
    result = null;
  }

  async function onmove(from, to, said) {
    if (!puzzle || result || checking) return;
    let promo = said ?? '';
    if (!promo && needsPromotion(puzzle.fen, from, to)) {
      promo = (await picker.ask(game.color)) ?? '';
      if (!promo) return;
    }
    const uci = from + to + promo;
    checking = true;
    let verdict;
    try {
      verdict = await judge(puzzle, uci, (fen, moves) => getEngine().analyse(fen, { depth: DEPTH + 1, searchMoves: moves }));
    } catch {
      verdict = { correct: uci === puzzle.best };
    }
    checking = false;
    const id = puzzle.id;
    save((d) => answer(d, id, verdict.correct));
    progress.update((s) => logActivity(s));
    result = { ...verdict, san: sanOf(puzzle.fen, uci), fen: puzzle.fen };
  }

  function next() {
    puzzle = queue(data).find((p) => p.id !== puzzle?.id) ?? null;
    result = null;
  }

  function forget() {
    if (!confirm('Remove all downloaded games and their puzzles from this device?')) return;
    save((d) => {
      d.games = {};
      d.puzzles = {};
    });
    puzzle = null;
  }

  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const resultText = (r) => (r === '1-0' ? 'won by White' : r === '0-1' ? 'won by Black' : r === '1/2-1/2' ? 'drawn' : '');
</script>

<a class="back-link" href={href('home')}>&larr; Home</a>
<h1>My games</h1>

{#if puzzle}
  <TrainLayout>
    {#snippet prompt()}
      <p class="task"><strong>{game?.color === 'white' ? 'White' : 'Black'} to move.</strong> In this game you played {moveLabel(puzzle.ply)}{puzzle.playedSan}. Find a better move.</p>
    {/snippet}
    {#snippet stage()}
      <div class="stage">
        <PositionBoard fen={shownFen} orientation={game?.color ?? 'white'} {movable} {onmove}
          shapes={result ? [{ orig: puzzle.best.slice(0, 2), dest: puzzle.best.slice(2, 4), brush: 'green' }, { orig: puzzle.played.slice(0, 2), dest: puzzle.played.slice(2, 4), brush: 'red' }] : []} />
        <PromotionPicker bind:this={picker} />
      </div>
    {/snippet}
    {#snippet panel()}
      {#if game}
        <p class="game-line">
          vs <strong>{game.opponent}</strong>{#if game.date} · {game.date}{/if}{#if resultText(game.result)} · {resultText(game.result)}{/if}
          {#if game.url}· <a href={game.url} target="_blank" rel="noopener">Open the game</a>{/if}
        </p>
      {/if}
      {#if checking}
        <p class="muted">Checking your move...</p>
      {:else if result}
        <p class="result" class:good={result.correct} class:bad={!result.correct} aria-live="polite">
          {result.correct ? (result.san === puzzle.bestSan ? 'Best move.' : 'Good move, close to the best.') : result.same ? 'That is the move you played in the game.' : 'Not this one.'}
        </p>
        <dl class="compare">
          <dt>You played</dt><dd>{moveLabel(puzzle.ply)}{puzzle.playedSan} <span class="muted">({pawns(puzzle.before)} to {pawns(puzzle.after)})</span></dd>
          <dt>Best</dt><dd>{moveLabel(puzzle.ply)}{puzzle.bestSan ?? puzzle.best} <span class="muted">(keeps about {pawns(puzzle.before)})</span></dd>
          <dt>Swing</dt><dd>{(puzzle.swing / 100).toFixed(1)} pawns</dd>
        </dl>
        {#if !result.correct}<p class="muted small">This one comes back for review tomorrow.</p>{/if}
        <div class="row">
          <button class="primary" onclick={next}>{queue(data).some((p) => p.id !== puzzle.id) ? 'Next mistake' : 'Done'}</button>
          <button onclick={() => (puzzle = null)}>Back to games</button>
        </div>
      {:else}
        <p class="muted">Play your move on the board.</p>
        <div class="row"><button onclick={() => (puzzle = null)}>Back to games</button></div>
      {/if}
    {/snippet}
  </TrainLayout>
{:else}
  <p class="intro">Bring in your recent games and replay the moments that cost you the most. Mistakes (a drop of 2 pawns or more) become puzzles: find a better move than the one you played.</p>

  <form class="fetch" onsubmit={fetchGames}>
    <div class="sites" role="radiogroup" aria-label="Site">
      {#each Object.entries(SITES) as [key, s] (key)}
        <label class:on={site === key}><input type="radio" name="site" value={key} bind:group={site} disabled={phase !== 'idle'} /> {s.label}</label>
      {/each}
    </div>
    <label class="user">
      <span>Username</span>
      <input bind:value={username} autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="your {SITES[site].label} name" disabled={phase !== 'idle'} />
    </label>
    <label class="count">
      <span>Games</span>
      <select bind:value={count} disabled={phase !== 'idle'}>
        {#each COUNTS as n (n)}<option value={n}>Last {n}</option>{/each}
      </select>
    </label>
    <button class="primary" type="submit" disabled={phase !== 'idle' || !username.trim()}>Get my games</button>
  </form>
  <p class="muted small">Public games only, no sign-in. <button class="link" onclick={() => (pasteOpen = !pasteOpen)} disabled={phase !== 'idle'}>Or paste PGN</button></p>

  {#if pasteOpen}
    <div class="paste">
      <textarea bind:value={pasted} rows="6" placeholder="Paste one or more games in PGN"></textarea>
      <button onclick={analysePasted} disabled={!pasted.trim()}>Analyse pasted games</button>
    </div>
  {/if}

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#if phase === 'downloading'}
    <p class="status" aria-live="polite">Downloading games from {SITES[site].label}...</p>
  {:else if phase === 'analysing'}
    <div class="status" aria-live="polite">
      <span>Analysed {done} of {plural(total, 'game')} · {plural(found, 'mistake')} found</span>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax={total} aria-valuenow={done}><span style:width="{total ? (100 * done) / total : 0}%"></span></div>
      <button onclick={cancel}>Stop</button>
    </div>
  {/if}

  {#if games.length}
    <section class="practice">
      <h2>{todo.length ? plural(todo.length, 'mistake') + ' to practise' : 'All caught up'}</h2>
      {#if todo.length}<button class="primary" onclick={start}>Start</button>{/if}
    </section>

    <h2 class="sub">Analysed games</h2>
    <ul class="games">
      {#each games as g (g.id)}
        <li>
          <span class="who">vs {g.opponent}</span>
          <span class="muted">{g.color} · {g.date}</span>
          <span class="n">{g.mistakes ? plural(g.mistakes, 'mistake') : 'clean'}</span>
          {#if g.url}<a href={g.url} target="_blank" rel="noopener" aria-label="Open the game against {g.opponent}">↗</a>{/if}
        </li>
      {/each}
    </ul>
    <p class="muted small">Games and their puzzles are kept on this device only and are not part of Back up; you can download them again any time. <button class="link" onclick={forget}>Clear games</button></p>
  {/if}
{/if}

<style>
  .intro { color: var(--muted); max-width: 640px; }
  .fetch { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; margin: 12px 0 4px; }
  .sites { display: flex; gap: 4px; }
  .sites label { display: inline-flex; align-items: center; gap: 4px; min-height: 40px; padding: 0 12px; border: 1px solid var(--border); border-radius: 8px; cursor: pointer; }
  .sites label.on { border-color: var(--accent); color: var(--accent); font-weight: 650; }
  .sites input { position: absolute; opacity: 0; pointer-events: none; }
  .user, .count { display: grid; gap: 2px; font-size: var(--fs-sm, 0.85rem); color: var(--muted); }
  .user input { min-height: 40px; min-width: 180px; }
  .count select { min-height: 40px; }
  .small { font-size: 0.85rem; }
  .muted { color: var(--muted); }
  .link { background: none; border: none; padding: 0; min-height: 0; color: var(--accent); text-decoration: underline; cursor: pointer; font: inherit; }
  .paste { display: grid; gap: 8px; max-width: 640px; }
  .paste textarea { width: 100%; font-family: ui-monospace, monospace; font-size: 0.8rem; }
  .paste button { justify-self: start; }
  .error { color: var(--bad, #c0392b); }
  .status { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; font-variant-numeric: tabular-nums; }
  .bar { flex: 1 1 160px; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--border) 70%, transparent); overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--accent); transform-origin: left; transition: width 0.3s; animation: fill-in 0.8s var(--ease) both; }
  .practice { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 20px 0 8px; padding: 12px 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); }
  .practice h2 { margin: 0; font-size: 1.05rem; }
  h2.sub { font-size: 1rem; margin: 16px 0 6px; }
  .games { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .games li { display: grid; grid-template-columns: 1fr auto auto auto; gap: 10px; align-items: center; padding: 6px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); }
  .games .n { font-variant-numeric: tabular-nums; font-size: 0.85rem; }
  .games a { text-decoration: none; }
  .stage { position: relative; }
  .task { margin: 0; }
  .game-line { margin: 0 0 8px; font-size: 0.9rem; }
  .result { font-weight: 650; }
  .result.good { color: var(--good, #2e7d32); }
  .result.bad { color: var(--bad, #c0392b); }
  .compare { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 8px 0; }
  .compare dt { color: var(--muted); }
  .compare dd { margin: 0; font-weight: 600; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
  @media (max-width: 480px) {
    .games li { grid-template-columns: 1fr auto auto; }
    .games li .muted { display: none; }
  }
</style>
