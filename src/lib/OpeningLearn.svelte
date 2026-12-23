<script>
  import { untrack } from 'svelte';
  import PositionBoard from './PositionBoard.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import LearnPane from './LearnPane.svelte';
  import { progress } from './progress.svelte.js';
  import { recordStudy } from './drill.js';
  import { moveNote, studySide } from './moveNotes.js';
  import { trapNote } from './data/cheese.js';
  import { movesText } from './openings.js';
  import { movableDests } from './midgame.js';
  import { DEFAULT_SETTINGS } from './settings.js';
  import { playMove } from './sound.js';
  import { isPlayerPly, learnPaths, learnTree, moveKey, openingProgress, pathPositions, pathSan, plyLabel } from './learn.js';
  import { bookIndex, bookOptions, lineAt, otherReplies } from './book.js';
  import { loadPopularity } from './data/popularity.js';

  /**
   * Learn mode: the opening's own moves are played, then the player plays their
   * side and the opponent's most common book reply is played for them (Other
   * replies lets them switch to another). At each of the player's branches the
   * pane asks how to proceed, listing each book move with how often masters
   * play it. Pick one (or play it on the board) and the line carries on; Back
   * a move to try another branch. Off-book moves are taken back with a hint.
   * Props: line (the opening), openings (all lines), onclose, backLabel,
   *        startMoves (resume at these moves), onstudy(line, mode) to open the drill ('drill') or walkthrough ('walk') for the line so far
   */
  let { line, openings, startMoves = null, onclose = () => {}, backLabel = 'My list', onstudy = () => {} } = $props();

  const side = untrack(() => studySide(line));
  const base = untrack(() => line.uci.length);
  const index = untrack(() => bookIndex(openings));
  const paths = untrack(() => learnPaths(learnTree(openings, line), side));
  const batch = $derived({ ...DEFAULT_SETTINGS, ...progress.save.settings }.learnBatch || 10);
  const learned = $derived(progress.save.openings.learned ?? {});
  const overall = $derived(openingProgress(paths, side, learned));

  let moves = $state(untrack(() => startMoves ?? [])); // UCI moves on the board
  let auto = $state(false); // a book move is about to be played for you
  let note = $state(''); // gentle correction after an off-book move
  let paneOpen = $state(true);
  let newCount = $state(0);
  let popularity = $state({});
  let timer;
  let logged = false;

  loadPopularity().then((p) => (popularity = p));

  const positions = $derived(pathPositions(moves));
  const sans = $derived(pathSan(moves));
  const pos = $derived(positions.at(-1));
  const options = $derived(bookOptions(index, moves, popularity));
  const turn = $derived(moves.length % 2 === 0 ? 'white' : 'black');
  const yours = $derived(turn === side);
  const ended = $derived(!auto && options.length === 0);
  const current = $derived(lineAt(index, moves));
  const single = $derived(options.length === 1 ? options[0] : null);
  const fresh = $derived(single && yours && !learned[moveKey([...moves, single.uci], moves.length)]);
  const shapes = $derived(single && fresh && !auto ? [{ orig: single.uci.slice(0, 2), dest: single.uci.slice(2, 4), brush: 'green' }] : []);
  const movable = $derived(!auto && options.length ? { color: turn, dests: movableDests(pos.fen) } : null);
  const lastNote = $derived(moves.length ? (trapNote(line, moves.length - 1) ?? moveNote(positions.at(-2).fen, sans.at(-1))) : '');
  const others = $derived(auto ? [] : otherReplies(index, moves, side, base, popularity));
  const crumb = $derived(`${line.family || line.name} › ${movesText(sans)}`);
  const title = $derived(
    ended ? 'End of the book line' : options.length > 1 ? 'How would you like to proceed?' : yours ? `Your move: ${single?.label}` : 'Book reply',
  );

  /** Play a move, record it if it was yours, then carry on through forced book replies. */
  function play(uci) {
    const i = moves.length;
    const next = [...moves, uci];
    playMove(pos.fen, pathPositions(next).at(-1).fen);
    if (isPlayerPly(i, side) && !learned[moveKey(next, i)]) {
      newCount++;
      progress.update((s) => {
        s.openings.learned = { ...(s.openings.learned ?? {}), [moveKey(next, i)]: Date.now() };
      });
      if (!logged) {
        logged = true;
        progress.update((s) => recordStudy(s.openings.progress, line.id, 'walkthrough'));
      }
    }
    moves = next;
    note = '';
    forward();
  }

  // After a move: the opponent's most common book reply is played for you; on your turn a choice opens the pane.
  function forward() {
    clearTimeout(timer);
    const opts = bookOptions(index, moves, popularity);
    const theirs = moves.length % 2 !== (side === 'white' ? 0 : 1);
    if (moves.length < base || (opts.length && theirs)) {
      auto = true;
      timer = setTimeout(() => {
        auto = false;
        play(moves.length < base ? line.uci[moves.length] : opts[0].uci);
      }, moves.length < base ? 450 : 600);
      return;
    }
    auto = false;
    paneOpen = true;
  }

  /** Take back the opponent's reply and play another one instead. */
  function switchReply(uci) {
    clearTimeout(timer);
    auto = false;
    moves = moves.slice(0, -1);
    play(uci);
  }

  function onboard(from, to) {
    const uci = options.find((o) => o.uci.slice(0, 4) === from + to)?.uci;
    if (uci) return play(uci);
    note = options.length > 1 ? "That one isn't a book move here. Try one of these lines instead." : `Not quite. The book move here is ${single?.label}.`;
    paneOpen = true;
  }

  function back() {
    clearTimeout(timer);
    auto = false;
    note = '';
    if (moves.length > base) moves = moves.slice(0, -1);
    paneOpen = true;
  }

  /** Jump back to an earlier move (not before the opening's own moves). */
  function backTo(n) {
    clearTimeout(timer);
    auto = false;
    note = '';
    moves = moves.slice(0, Math.max(base, n));
    paneOpen = true;
  }

  function onkey(e) {
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'ArrowLeft' && moves.length > base) back();
    else return;
    e.preventDefault();
  }

  untrack(forward);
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
  <div class="stage">
    <PositionBoard fen={pos.fen} orientation={side} lastMove={pos.lastMove} {shapes} {movable} onmove={onboard} />
    {#if !auto && moves.length >= base}
      <LearnPane bind:open={paneOpen} {options} {others} onother={switchReply} {title} {note} {crumb} {ended} canBack={moves.length > base} onpick={play} onback={back} ondrill={() => onstudy(current, 'drill')} />
    {/if}
  </div>
  {/snippet}
  {#snippet panel()}
  <p class="now"><span class="label">Now in</span> {current.name}</p>
  {#if lastNote}<p class="note"><strong>{plyLabel(moves.length - 1, sans.at(-1))}</strong> {lastNote}</p>{/if}
  {#if newCount}
    <p class="count" class:goal={newCount >= batch}>{newCount >= batch ? `Nice session: ${newCount} new moves learned.` : `New this session: ${newCount} of ${batch}`}</p>
  {/if}
  <ol class="moves" aria-label="Moves so far (tap one to go back to it)">
    {#each sans as san, i (i)}
      <li class:black={i % 2 === 1}>
        {#if i % 2 === 0}<span class="num">{i / 2 + 1}.</span>{/if}
        <button class="move" class:fixed={i < base} disabled={i + 1 < base || i + 1 === moves.length} onclick={() => backTo(i + 1)}>{san}</button>
      </li>
    {/each}
  </ol>
  <div class="actions">
    <button onclick={back} disabled={moves.length <= base}>&lsaquo; Back a move</button>
    <button onclick={() => onstudy(current, 'drill')}>Drill this line</button>
    <button onclick={() => onstudy(current, 'walk')}>Play this line</button>
  </div>
  {/snippet}
  </TrainLayout>
</div>

<style>
  .learn { display: grid; gap: 8px; }
  .top { max-width: var(--content); width: 100%; margin: 0 auto; }
  .heading { max-width: var(--content); margin: 0 auto 8px; }
  h2 { margin: 0; }
  .muted { color: var(--muted); margin: 2px 0 0; font-size: var(--fs-sm); }
  .stage { position: relative; width: var(--board-size); margin: 0 auto; }
  .now { margin: 0; font-weight: 650; }
  .now .label { margin-right: 6px; color: var(--muted); font-weight: 450; font-size: var(--fs-sm); }
  .note { margin: 0; color: var(--muted); font-size: var(--fs-sm); }
  .count { margin: 0; color: var(--muted); font-size: var(--fs-sm); font-variant-numeric: tabular-nums; }
  .count.goal { color: var(--good); font-weight: 600; }
  .moves { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px 0; font-variant-numeric: tabular-nums; }
  .moves li { display: inline-flex; align-items: center; }
  .moves li.black { margin-right: 6px; }
  .num { color: var(--muted); font-size: var(--fs-sm); margin: 0 2px 0 4px; }
  .move { min-height: 30px; padding: 0 6px; border-color: transparent; background: transparent; font-weight: 550; }
  .move:not(:disabled):hover { border-color: var(--border); }
  .move:disabled { opacity: 1; cursor: default; }
  .move.fixed { color: var(--muted); }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
</style>
