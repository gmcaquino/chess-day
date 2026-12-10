<script>
  import { untrack } from 'svelte';
  import PositionBoard from './PositionBoard.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import { progress } from './progress.svelte.js';
  import { recordStudy } from './drill.js';
  import { moveNote, studySide } from './moveNotes.js';
  import { movesText } from './openings.js';
  import { movableDests } from './midgame.js';
  import { DEFAULT_SETTINGS } from './settings.js';
  import { playMove } from './sound.js';
  import { branchNote, branchPoint, isPlayerPly, learnPaths, learnTree, moveKey, nextPathIndex, openingProgress, pathPositions, pathSan, plyLabel } from './learn.js';

  /**
   * Learn mode: play an opening's moves on the board, then carry on into its
   * next variation from the point where it splits.
   * Props: line (the opening), openings (all lines), onclose, backLabel
   */
  let { line, openings, onclose = () => {}, backLabel = 'My list' } = $props();

  const side = untrack(() => studySide(line));
  const paths = untrack(() => learnPaths(learnTree(openings, line), side));
  const batch = $derived({ ...DEFAULT_SETTINGS, ...progress.save.settings }.learnBatch || 10);
  const learned = $derived(progress.save.openings.learned ?? {});
  const overall = $derived(openingProgress(paths, side, learned));

  let path = $state(null); // current line being played (UCI)
  let prev = null; // the line played before it, for the branch point
  let ply = $state(0); // moves played so far on `path`
  let status = $state('play'); // play | auto | summary | done
  let newCount = $state(0);
  let slips = $state(0);
  let shown = $state(false); // arrow shown for the move to play
  let fresh = $state(false); // the move to play is new to you
  let message = $state('');
  let banner = $state('');
  let view = $state(null); // ply being looked back at, or null for the live position
  let timer;
  let logged = false;

  const positions = $derived(path ? pathPositions(path) : []);
  const sans = $derived(path ? pathSan(path) : []);
  const shownPly = $derived(view ?? ply);
  const pos = $derived(positions[shownPly]);
  const expected = $derived(path && status === 'play' && ply < path.length ? path[ply] : null);
  const shapes = $derived(expected && shown && view === null ? [{ orig: expected.slice(0, 2), dest: expected.slice(2, 4), brush: 'green' }] : []);
  const movable = $derived(expected && view === null ? { color: side, dests: movableDests(positions[ply].fen) } : null);
  const lastNote = $derived(ply > 0 && view === null ? moveNote(positions[ply - 1].fen, sans[ply - 1]) : '');

  function startNext() {
    const i = nextPathIndex(paths, side, progress.save.openings.learned ?? {});
    if (i < 0) {
      finish('done');
      return;
    }
    const next = paths[i];
    banner = branchNote(prev, next);
    ply = branchPoint(prev, next);
    path = next;
    view = null;
    advance();
  }

  // Play the opponent's book moves after a short pause, and stop at the player's next move.
  function advance() {
    clearTimeout(timer);
    if (ply >= path.length) {
      prev = path;
      if (newCount >= batch) finish('summary');
      else startNext();
      return;
    }
    if (!isPlayerPly(ply, side)) {
      status = 'auto';
      timer = setTimeout(() => {
        playMove(positions[ply].fen, positions[ply + 1].fen);
        ply++;
        advance();
      }, 550);
      return;
    }
    fresh = !progress.save.openings.learned?.[moveKey(path, ply)];
    shown = fresh;
    message = fresh ? `New move: ${plyLabel(ply, sans[ply])}. Play it on the board.` : 'Your move. Play it from memory.';
    status = 'play';
  }

  function played(from, to) {
    if (!expected) return;
    if (from === expected.slice(0, 2) && to === expected.slice(2, 4)) {
      const key = moveKey(path, ply);
      if (fresh) {
        newCount++;
        progress.update((s) => {
          s.openings.learned = { ...(s.openings.learned ?? {}), [key]: Date.now() };
        });
      }
      playMove(positions[ply].fen, positions[ply + 1].fen);
      banner = '';
      ply++;
      // Stop for a summary once this session's new moves are done; Keep going resumes here.
      if (fresh && newCount >= batch && ply < path.length) finish('summary');
      else advance();
    } else {
      slips++;
      shown = true;
      message = `Not this one. The arrow shows ${plyLabel(ply, sans[ply])}.`;
    }
  }

  function finish(kind) {
    clearTimeout(timer);
    status = kind;
    if (!logged && (newCount || kind === 'done')) {
      logged = true;
      progress.update((s) => {
        recordStudy(s.openings.progress, line.id, 'walkthrough');
      });
    }
  }

  function keepGoing() {
    newCount = 0;
    slips = 0;
    logged = false;
    if (path && ply < path.length) advance();
    else startNext();
  }

  function step(to) {
    if (!path) return;
    const t = Math.max(0, Math.min(ply, to));
    view = t === ply ? null : t;
  }

  function onkey(e) {
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'ArrowLeft') step(shownPly - 1);
    else if (e.key === 'ArrowRight') step(shownPly + 1);
    else if (e.key === 'Escape' && view !== null) view = null;
    else return;
    e.preventDefault();
  }

  untrack(startNext);
  $effect(() => () => clearTimeout(timer));
</script>

<svelte:window onkeydown={onkey} />

<div class="learn">
  <div class="top">
    <button class="back" onclick={onclose}>&larr; {backLabel}</button>
  </div>

  <TrainLayout>
  {#snippet prompt()}
  <div class="heading">
    <h2>Learn: {line.name}</h2>
    <p class="muted">You play {side === 'white' ? 'White' : 'Black'} · {overall.learned} of {overall.total} moves learned</p>
  </div>
  {/snippet}
  {#snippet stage()}
  {#if pos}
    <PositionBoard fen={pos.fen} orientation={side} lastMove={pos.lastMove} {shapes} {movable} onmove={played} />
  {/if}
  {/snippet}
  {#snippet panel()}
  {#if status === 'summary' || status === 'done'}
    <div class="summary" role="status">
      <h3>{status === 'done' ? 'Opening learned' : 'Nice session'}</h3>
      <p>You learned {newCount} new move{newCount === 1 ? '' : 's'} with {slips} slip{slips === 1 ? '' : 's'}.</p>
      {#if status === 'done'}
        <p class="muted">You've played every branch of {line.name}. Use the memory drill or the quiz to keep it fresh.</p>
      {/if}
      <div class="actions">
        {#if status === 'summary'}<button class="primary" onclick={keepGoing}>Keep going</button>{/if}
        <button onclick={onclose}>{status === 'summary' ? 'Review later' : 'Done'}</button>
      </div>
    </div>
  {:else}
    {#if banner}<p class="banner">{banner}</p>{/if}
    <p class="message" class:slip={message.startsWith('Not')} aria-live="polite">{status === 'auto' ? 'Book reply coming...' : message}</p>
    {#if lastNote}<p class="note"><strong>{plyLabel(ply - 1, sans[ply - 1])}</strong> {lastNote}</p>{/if}
    <p class="count">New this session: {newCount} of {batch} · Slips: {slips}</p>
  {/if}

  {#if path && ply > 0}
    <div class="moves">
      <p class="line-moves">{movesText(sans.slice(0, ply))}</p>
      <div class="stepper">
        <button onclick={() => step(shownPly - 1)} disabled={shownPly === 0} aria-label="Previous move">&lsaquo; Back</button>
        <span class="pos">{shownPly} / {ply}</span>
        <button onclick={() => step(shownPly + 1)} disabled={view === null} aria-label="Next move">Next &rsaquo;</button>
        {#if view !== null}<button class="primary" onclick={() => (view = null)}>Back to your move</button>{/if}
      </div>
    </div>
  {/if}
  {/snippet}
  </TrainLayout>
</div>

<style>
  .learn { display: grid; gap: 8px; }
  .top { max-width: var(--content); width: 100%; margin: 0 auto; }
  .heading { max-width: var(--content); margin: 0 auto 8px; }
  h2 { margin: 0; }
  .muted { color: var(--muted); margin: 2px 0 0; font-size: var(--fs-sm); }
  .banner { margin: 0; padding: 8px 12px; border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface)); border-radius: var(--radius-sm); font-weight: 600; font-size: var(--fs-sm); }
  .message { margin: 0; font-weight: 600; }
  .message.slip { color: var(--warn); }
  .note { margin: 0; color: var(--muted); font-size: var(--fs-sm); }
  .count { margin: 0; color: var(--muted); font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
  .moves { display: grid; gap: 6px; }
  .line-moves { margin: 0; font-variant-numeric: tabular-nums; word-spacing: 0.1em; overflow-wrap: anywhere; }
  .stepper { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .pos { min-width: 48px; text-align: center; color: var(--muted); font-variant-numeric: tabular-nums; }
  .summary { display: grid; gap: 8px; padding: 14px 16px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
  .summary h3, .summary p { margin: 0; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
</style>
