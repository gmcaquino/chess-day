<script>
  import TrainLayout from '../lib/TrainLayout.svelte';
  import PositionBoard from '../lib/PositionBoard.svelte';
  import PromotionPicker from '../lib/PromotionPicker.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { logActivity } from '../lib/streak.js';
  import { getEngine } from '../lib/engine.js';
  import { scoreToCp } from '../lib/uci.js';
  import { Chess } from '../lib/chess.js';
  import { movableDests } from '../lib/midgame.js';
  import { needsPromotion } from '../lib/promotion.js';
  import { ENDGAMES, LEVELS } from '../lib/data/endgames.js';
  import { HOLD, checkGoal, endgameSummary, mastered, recordEndgame } from '../lib/endgame.js';
  import { topOnNewScreen } from '../lib/screen.svelte.js';

  // Full strength, capped so a reply takes about a second on a phone.
  const REPLY = { depth: 20, movetime: 800 };

  let eg = $state(null);
  let san = $state([]);
  let lastMove = $state(undefined);
  let thinking = $state(false);
  let outcome = $state(null); // { status, reason }
  let playerCp = $state(null);
  let hint = $state(null); // uci
  let hinting = $state(false);
  let picker = $state();
  let gen = 0;
  topOnNewScreen(() => eg?.id);

  const color = $derived(eg ? (eg.fen.split(' ')[1] === 'w' ? 'white' : 'black') : 'white');
  const fen = $derived(eg ? replay(san).fen() : '');
  const turn = $derived(fen.split(' ')[1] === 'w' ? 'white' : 'black');
  const movable = $derived(eg && !outcome && !thinking && turn === color ? { color, dests: movableDests(fen) } : null);
  const playerMoves = $derived(Math.ceil(san.length / 2));
  const recs = $derived(progress.save.endgames ?? {});
  const sum = $derived(endgameSummary(progress.save, ENDGAMES));
  const shapes = $derived(hint ? [{ orig: hint.slice(0, 2), dest: hint.slice(2, 4), brush: 'green' }] : []);

  function replay(list) {
    const c = new Chess(eg.fen);
    for (const m of list) c.move(m);
    return c;
  }

  function open(e) {
    gen++;
    eg = e;
    san = [];
    lastMove = undefined;
    outcome = null;
    playerCp = null;
    hint = null;
    thinking = false;
  }

  function restart() {
    open(eg);
  }

  function settle(c, promoted) {
    const g = checkGoal(eg, { chess: c, color, playerCp, playerMoves: Math.ceil(san.length / 2), promoted });
    if (!g) return false;
    outcome = g;
    thinking = false;
    const id = eg.id;
    progress.update((s) => {
      recordEndgame(s, id, g.status === 'success');
      logActivity(s);
    });
    return true;
  }

  async function reply(promoted) {
    const my = ++gen;
    thinking = true;
    try {
      const r = await getEngine().analyse(fen, REPLY);
      if (my !== gen || outcome) return;
      playerCp = r.lines?.[0]?.score ? -scoreToCp(r.lines[0].score) : null;
      // Check the eval first: a slipped win or a lost draw ends before the reply.
      if (settle(replay(san), promoted)) return;
      if (!r.bestMove) return;
      const c = replay(san);
      const m = c.move({ from: r.bestMove.slice(0, 2), to: r.bestMove.slice(2, 4), promotion: r.bestMove[4] });
      san = [...san, m.san];
      lastMove = [m.from, m.to];
      settle(c, false);
    } catch {
      if (my === gen) outcome = { status: 'error', reason: 'The engine stopped on this browser. Reload the page and try again.' };
    } finally {
      if (my === gen) thinking = false;
    }
  }

  async function onmove(from, to, said) {
    if (!movable) return;
    let promotion = said;
    if (!promotion && needsPromotion(fen, from, to)) {
      promotion = await picker.ask(color);
      if (!promotion) return;
    }
    const c = replay(san);
    let m;
    try {
      m = c.move({ from, to, promotion });
    } catch {
      return;
    }
    hint = null;
    playerCp = null; // the old eval no longer applies; the engine's reply brings a fresh one
    san = [...san, m.san];
    lastMove = [m.from, m.to];
    if (!settle(c, !!m.promotion)) reply(!!m.promotion);
  }

  async function showHint() {
    if (!movable || hinting) return;
    hinting = true;
    try {
      const r = await getEngine().analyse(fen, { depth: 16, movetime: 800 });
      if (r.bestMove) hint = r.bestMove;
    } catch {
      hint = null;
    }
    hinting = false;
  }

  const goalText = (e) => (e.goal === 'win' ? (e.convert ? 'Win: promote and keep the edge, or mate' : 'Win: checkmate') : `Draw: hold for ${e.hold ?? HOLD} moves or reach a draw`);
</script>

<a class="back-link" href={href('home')}>&larr; Home</a>

{#if eg}
  <button class="back" onclick={() => { gen++; eg = null; }}>&larr; All endgames</button>
  <TrainLayout>
    {#snippet prompt()}
      <p class="task"><strong>{eg.name}.</strong> You play {color}. {goalText(eg)}.</p>
    {/snippet}
    {#snippet stage()}
      <div class="stage">
        <PositionBoard {fen} orientation={color} {lastMove} {movable} {onmove} {shapes} />
        <PromotionPicker bind:this={picker} />
      </div>
    {/snippet}
    {#snippet panel()}
      <p class="explain">{eg.text}</p>
      <p class="status" class:good={outcome?.status === 'success'} class:bad={outcome && outcome.status !== 'success'} aria-live="polite">
        {#if outcome}
          <strong>{outcome.status === 'success' ? 'Goal reached.' : outcome.status === 'fail' ? 'Not this time.' : ''}</strong> {outcome.reason}
        {:else if thinking}
          Stockfish is thinking...
        {:else}
          Your move.{#if eg.goal === 'draw'}{' '}{playerMoves} of {eg.hold ?? HOLD} moves held.{/if}
        {/if}
      </p>
      <div class="row">
        <button onclick={showHint} disabled={!movable || hinting}>{hinting ? 'Thinking...' : 'Hint'}</button>
        <button class:primary={!!outcome} onclick={restart}>Restart</button>
      </div>
      {#if san.length}<p class="moves muted">{san.join(' ')}</p>{/if}
    {/snippet}
  </TrainLayout>
{:else}
  <h1>Endgames</h1>
  <p class="intro">Essential endgames against Stockfish at full strength. Win the won ones, hold the drawn ones. {sum.mastered} of {sum.total} mastered.</p>
  {#each LEVELS as level (level.id)}
    <h2>{level.label}</h2>
    <ul class="list">
      {#each ENDGAMES.filter((e) => e.level === level.id) as e (e.id)}
        {@const r = recs[e.id]}
        <li>
          <button class="item" onclick={() => open(e)}>
            <span class="name">{e.name}</span>
            <span class="goal" class:draw={e.goal === 'draw'}>{e.goal === 'win' ? 'Win' : 'Draw'}</span>
            <span class="state" class:done={mastered(r)}>{mastered(r) ? 'Mastered' : r?.tries ? `${r.tries} ${r.tries === 1 ? 'try' : 'tries'}` : 'New'}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/each}
{/if}

<style>
  .intro { color: var(--muted); max-width: 640px; }
  h2 { font-size: 1rem; margin: 18px 0 6px; }
  .list { list-style: none; margin: 0; padding: 0; border: none; background: none; display: grid; gap: 6px; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
  .list li { display: flex; }
  .item { width: 100%; height: 100%; display: grid; grid-template-columns: 1fr auto auto; gap: 8px; align-items: center; text-align: left; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
  .item:hover { border-color: var(--accent); }
  .name { font-weight: 600; }
  .goal { font-size: 0.72rem; font-weight: 700; padding: 1px 7px; border-radius: 999px; color: var(--good, #2e7d32); background: color-mix(in srgb, var(--good, #2e7d32) 14%, transparent); }
  .goal.draw { color: var(--accent); background: var(--accent-soft, color-mix(in srgb, var(--accent) 14%, transparent)); }
  .state { font-size: 0.78rem; color: var(--muted); min-width: 4.5em; text-align: right; }
  .state.done { color: var(--good, #2e7d32); font-weight: 650; }
  .back { margin: 4px 0 8px; }
  .stage { position: relative; }
  .task { margin: 0; }
  .explain { margin: 0 0 8px; font-size: 0.92rem; }
  .status { margin: 0 0 8px; }
  .status.good { color: var(--good, #2e7d32); }
  .status.bad { color: var(--bad, #c0392b); }
  .row { display: flex; gap: 8px; flex-wrap: wrap; }
  .moves { font-size: 0.85rem; margin-top: 8px; }
  .muted { color: var(--muted); }
</style>
