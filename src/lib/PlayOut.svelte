<script>
  /**
   * Play a position out against Stockfish, in a full-screen sheet.
   * Props: fen (start position, the player to move), color (player's side), onclose.
   * Unrated; each finished game counts once toward the daily goal.
   */
  import { onMount } from 'svelte';
  import PositionBoard from './PositionBoard.svelte';
  import PromotionPicker from './PromotionPicker.svelte';
  import { Chess } from './chess.js';
  import { movableDests } from './midgame.js';
  import { needsPromotion } from './promotion.js';
  import { getEngine } from './engine.js';
  import { scoreToCp } from './uci.js';
  import { progress } from './progress.svelte.js';
  import { logActivity } from './streak.js';
  import { analysisUrl } from './lichess.js';
  import { copyText } from './clipboard.js';
  import { STRENGTHS, DEFAULT_STRENGTH, gameEnd, pgnFrom, resignResult, strengthFor, summary } from './playout.js';

  let { fen: startFen, color = 'white', onclose = () => {} } = $props();

  let san = $state([]); // moves played, in SAN
  let lastMove = $state(undefined);
  let thinking = $state(false);
  let end = $state(null); // { result, reason, text }
  let startCp = $state(null);
  let copied = $state('');
  let picker = $state();
  let dialog = $state();
  let gen = 0; // bumps on take-back / close so stale engine replies are dropped

  const strength = $derived(progress.save.settings?.playStrength ?? DEFAULT_STRENGTH);
  const fen = $derived(replay(san).fen());
  const turn = $derived(fen.split(' ')[1] === 'w' ? 'white' : 'black');
  const movable = $derived(!end && !thinking && turn === color ? { color, dests: movableDests(fen) } : null);
  const pairs = $derived(movePairs(startFen, san));

  function replay(list) {
    const c = new Chess(startFen);
    for (const m of list) c.move(m);
    return c;
  }

  function movePairs(start, list) {
    const [, side, , , , num] = start.split(' ');
    const out = [];
    let n = +num || 1;
    let row = null;
    let white = side === 'w';
    for (const m of list) {
      if (white) out.push((row = { n, w: m, b: null }));
      else {
        if (!row) out.push((row = { n, w: '…', b: null }));
        row.b = m;
        row = null;
        n++;
      }
      white = !white;
    }
    return out;
  }

  function setStrength(id) {
    progress.update((s) => {
      s.settings = { ...s.settings, playStrength: id };
    });
  }

  function finish(result, reason, extra = {}) {
    end = { result, reason, text: summary({ result, reason, color, startCp, ...extra }) };
    progress.update((s) => logActivity(s));
  }

  function checkEnd(c) {
    const e = gameEnd(c);
    if (e) finish(e.result, e.reason);
    return !!e;
  }

  async function engineMove() {
    const my = ++gen;
    thinking = true;
    const s = strengthFor(strength);
    try {
      const r = await getEngine().analyse(fen, { depth: s.depth, movetime: s.movetime, skill: s.skill });
      if (my !== gen || end || !r.bestMove) return;
      const c = replay(san);
      const m = c.move({ from: r.bestMove.slice(0, 2), to: r.bestMove.slice(2, 4), promotion: r.bestMove[4] });
      san = [...san, m.san];
      lastMove = [m.from, m.to];
      checkEnd(c);
    } catch {
      if (my === gen) end = { result: '*', reason: '', text: 'The engine stopped on this browser. Reload the page to play again.' };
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
    san = [...san, m.san];
    lastMove = [m.from, m.to];
    if (!checkEnd(c)) engineMove();
  }

  function takeBack() {
    gen++;
    thinking = false;
    // Undo the engine's reply and your move, back to your turn.
    const mine = color === 'white' ? 'w' : 'b';
    let list = san.slice(0, -1);
    while (list.length && replay(list).turn() !== mine) list = list.slice(0, -1);
    san = list;
    lastMove = undefined;
    end = null;
    if (replay(list).turn() !== mine) engineMove();
  }

  function resign() {
    gen++;
    thinking = false;
    finish(resignResult(color), 'resignation', { resigned: true });
  }

  async function stop() {
    gen++;
    thinking = false;
    let endCp = null;
    try {
      const r = await getEngine().analyse(fen, { depth: 12 });
      const v = scoreToCp(r.lines?.[0]?.score);
      endCp = turn === color ? v : -v;
    } catch {
      endCp = null;
    }
    finish('*', 'stopped', { stopped: true, endCp });
  }

  async function copyPgn() {
    copied = (await copyText(pgnFrom(startFen, san, end?.result ?? '*'))) ? 'Copied' : "Couldn't copy";
    setTimeout(() => (copied = ''), 2000);
  }

  function close() {
    gen++;
    onclose();
  }

  onMount(() => {
    dialog?.focus();
    const my = gen;
    getEngine()
      .analyse(startFen, { depth: 12 })
      .then((r) => {
        if (my !== gen) return;
        const v = scoreToCp(r.lines?.[0]?.score);
        startCp = turn === color ? v : -v;
      })
      .catch(() => {});
    if (turn !== color) engineMove();
  });
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && close()} />

<div class="sheet" role="dialog" aria-modal="true" aria-label="Play it out" tabindex="-1" bind:this={dialog}>
  <div class="inner">
    <div class="top">
      <h2>Play it out</h2>
      <button class="close" onclick={close} aria-label="Close">✕</button>
    </div>
    <p class="muted">You play {color}. Unrated practice against Stockfish.</p>
    <div class="strength" role="radiogroup" aria-label="Engine strength">
      {#each STRENGTHS as s (s.id)}
        <button role="radio" aria-checked={strength === s.id} class:on={strength === s.id} onclick={() => setStrength(s.id)}>{s.label}</button>
      {/each}
    </div>
    <div class="layout">
      <div class="board">
        <PositionBoard {fen} orientation={color} {lastMove} {movable} {onmove} />
        <PromotionPicker bind:this={picker} />
      </div>
      <div class="side">
        <p class="status" aria-live="polite">
          {#if end}<strong>{end.text}</strong>{:else if thinking}Stockfish is thinking...{:else}Your move.{/if}
        </p>
        <ol class="moves" aria-label="Moves">
          {#each pairs as p, i (i)}
            <li><span class="n">{p.n}.</span> <span>{p.w}</span> <span>{p.b ?? ''}</span></li>
          {/each}
        </ol>
        <div class="row">
          {#if !end}
            <button onclick={takeBack} disabled={!san.length || thinking}>Take back</button>
            <button onclick={resign}>Resign</button>
            <button onclick={stop}>Stop</button>
          {:else}
            <button onclick={copyPgn}>{copied || 'Copy PGN'}</button>
            <a class="lichess" href={analysisUrl(startFen, color)} target="_blank" rel="noopener noreferrer">Analyse on Lichess &nearr;</a>
            <button onclick={takeBack} disabled={!san.length}>Take back</button>
            <button class="primary" onclick={close}>Done</button>
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .sheet { position: fixed; inset: 0; z-index: 50; overflow-y: auto; background: var(--bg, #f3f4f6); outline: none; }
  .inner { max-width: 960px; margin: 0 auto; padding: max(12px, env(safe-area-inset-top)) 16px max(24px, env(safe-area-inset-bottom)); }
  .top { display: flex; align-items: center; justify-content: space-between; }
  h2 { margin: 0; }
  .close { min-width: 44px; min-height: 44px; padding: 0; font-size: 1.1rem; }
  .muted { color: var(--muted); margin: 4px 0 8px; }
  .strength { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 10px; }
  .strength button { min-height: 34px; padding: 0 12px; font-size: 0.85rem; }
  .strength button.on { border-color: var(--accent); color: var(--accent); font-weight: 700; }
  .layout { display: grid; gap: 16px; }
  .board { position: relative; width: min(100%, 560px, calc(100vh - 180px)); }
  .status { margin: 0 0 8px; min-height: 1.4em; }
  .moves { list-style: none; margin: 0 0 8px; padding: 0; max-height: 180px; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 2px 12px; font-variant-numeric: tabular-nums; }
  .moves li { display: grid; grid-template-columns: 2.4em 1fr 1fr; gap: 4px; }
  .n { color: var(--muted); }
  .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .lichess { font-size: var(--fs-sm, 0.9rem); }
  @media (min-width: 860px) {
    .layout { grid-template-columns: auto 1fr; align-items: start; }
    .board { width: min(560px, calc(100vh - 180px)); }
  }
</style>
