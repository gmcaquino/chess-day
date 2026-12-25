<script>
  import { untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { Chess } from 'chess.js';
  import PositionBoard from './PositionBoard.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import BoardVerdict from './BoardVerdict.svelte';
  import LearnPane from './LearnPane.svelte';
  import { progress } from './progress.svelte.js';
  import { recordStudy } from './drill.js';
  import { moveNote, studySide } from './moveNotes.js';
  import { alsoSafe, trapNote } from './data/cheese.js';
  import { linePgn, movesText } from './openings.js';
  import { lineUrl } from './lichess.js';
  import { copyText } from './clipboard.js';
  import { movableDests } from './midgame.js';
  import { DEFAULT_SETTINGS } from './settings.js';
  import { playMove, playResult } from './sound.js';
  import { logActivity } from './streak.js';
  import { answerMove } from './moveReviews.js';
  import { autoReply, backTarget, learnArrow, learnOptions, learnPaths, learnTree, newLearnedKey, moveKey, openingProgress, pathPositions, pathSan, plyLabel } from './learn.js';
  import { bookIndex, bookOptions, lineAt, otherReplies } from './book.js';
  import { loadPopularity } from './data/popularity.js';

  /**
   * Learn mode: from the initial position the player plays their own side, with
   * an arrow on each move not learned yet; only moves they play count as
   * learned. The opponent's moves are played for them: the opening's own first,
   * then the most common book reply (Other replies lets them switch to
   * another). At each of the player's branches the pane asks how to proceed, listing each book move with how often masters
   * play it. Pick one (or play it on the board) and the line carries on; Back
   * a move to try another branch. Off-book moves are taken back and an arrow shows
   * the move to play; missing a learned move brings its review forward.
   * Props: line (the opening), openings (all lines), onclose, backLabel,
   *        startMoves (resume at these moves), nextFor(line) (opens the line after it, or null if none), onstudy(line, moves) to drill the line so far, then resume Learn at `moves`
   */
  let { line, openings, startMoves = null, onclose = () => {}, backLabel = 'My openings', onstudy = () => {}, nextFor = () => null } = $props();

  const side = untrack(() => studySide(line));
  const base = untrack(() => line.uci.length);
  const index = untrack(() => bookIndex(openings));
  const paths = untrack(() => learnPaths(learnTree(openings, line), side));
  const batch = $derived({ ...DEFAULT_SETTINGS, ...progress.save.settings }.learnBatch || 10);
  const learned = $derived(progress.save.openings.learned ?? {});
  const overall = $derived(openingProgress(paths, side, learned));

  let moves = $state(untrack(() => startMoves ?? [])); // UCI moves on the board
  let auto = $state(false); // a book move is about to be played for you
  let feedback = $state(null); // verdict on your last board move, shown above the board
  let paneOpen = $state(true);
  // TrainLayout's side-by-side query: there the pane has its own room beside the board.
  const wide = new MediaQuery('(min-width: 900px) and (min-height: 560px)');
  let missed = $state(false); // you missed the move here: its arrow shows even if learned
  let newCount = $state(0);
  let popularity = $state({});
  let timer;
  let logged = false;

  loadPopularity().then((p) => (popularity = p));

  const positions = $derived(pathPositions(moves));
  const sans = $derived(pathSan(moves));
  const pos = $derived(positions.at(-1));
  const options = $derived(learnOptions(bookOptions(index, moves, popularity), line.uci, moves.length));
  const turn = $derived(moves.length % 2 === 0 ? 'white' : 'black');
  const yours = $derived(turn === side);
  const ended = $derived(!auto && options.length === 0);
  const current = $derived(moves.length < base ? line : lineAt(index, moves));
  const single = $derived(options.length === 1 ? options[0] : null);
  const shapes = $derived(auto ? [] : learnArrow(paths, moves, side, options, missed ? {} : learned));
  const canBack = $derived(backTarget(moves.length - 1, side) < moves.length);
  const movable = $derived(!auto && options.length ? { color: turn, dests: movableDests(pos.fen) } : null);
  const lastNote = $derived(moves.length ? (trapNote(line, moves.length - 1) ?? moveNote(positions.at(-2).fen, sans.at(-1))) : '');
  const others = $derived(auto ? [] : otherReplies(index, moves, side, base, popularity));
  const crumb = $derived([line.family || line.name, movesText(sans)].filter(Boolean).join(' › '));
  const title = $derived(options.length > 1 ? 'How would you like to proceed?' : yours ? `Your move: ${single?.label}` : 'Book reply');

  /** Play a move, record it if it was yours, then carry on with the opponent's reply. */
  function play(uci) {
    const next = [...moves, uci];
    playMove(pos.fen, pathPositions(next).at(-1).fen);
    // The visit counts from your first move, learned or not.
    if (!logged && moves.length % 2 === (side === 'white' ? 0 : 1)) {
      logged = true;
      progress.update((s) => recordStudy(s.openings.progress, line.id, 'learn'));
    }
    const key = newLearnedKey(next, side, learned);
    if (key) {
      newCount++;
      progress.update((s) => {
        s.openings.learned = { ...(s.openings.learned ?? {}), [key]: Date.now() };
      });
    }
    missed = false;
    moves = next;
    forward();
  }

  function say(tone, headline, detail) {
    feedback = { tone, headline, detail };
  }

  /** An option tapped in the pane: no verdict to give. */
  function pickOption(uci) {
    feedback = null;
    play(uci);
  }

  // After a move: the opponent's reply is played for you; on your turn a choice opens the pane.
  function forward() {
    clearTimeout(timer);
    const reply = autoReply(learnOptions(bookOptions(index, moves, popularity), line.uci, moves.length), moves.length, side);
    if (reply) {
      auto = true;
      timer = setTimeout(() => {
        auto = false;
        play(reply);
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
    feedback = null;
    moves = moves.slice(0, -1);
    play(uci);
  }

  function onboard(from, to) {
    const uci = options.find((o) => o.uci.slice(0, 4) === from + to)?.uci;
    if (uci) {
      const retried = missed;
      play(uci);
      if (retried) feedback = null; // no praise for the move you were shown
      else say('good', 'Correct.');
      return;
    }
    const also = line.defend && alsoSafe(line, moves.length, new Chess(pos.fen).move({ from, to }).san);
    if (also) say('ok', also);
    else miss();
    paneOpen = true;
  }

  // The arrow's move is the one to play; any other book move still carries on.
  function miss() {
    const [arrow] = learnArrow(paths, moves, side, options);
    const move = options.find((o) => o.uci.slice(0, 4) === arrow.orig + arrow.dest);
    if (!missed) {
      missed = true;
      playResult(false);
      // A learned move counts as missed for reviews, as in Review.
      const key = moveKey([...moves, move.uci], moves.length);
      if (learned[key]) {
        progress.update((s) => {
          s.openings.reviews ??= {};
          answerMove(s.openings.reviews, key, false, Date.now(), s.openings.learned);
          logActivity(s);
        });
      }
    }
    if (options.length > 1) say('bad', 'Not a book move.', `Play ${move.label}, or another listed move, to carry on.`);
    else say('bad', 'Not quite.', `The book move is ${move.label}: play it to carry on.`);
  }

  function back() {
    if (canBack) backTo(moves.length - 1);
  }

  /** Jump back to an earlier move, always onto your own turn. `n` is the number of plies kept. */
  function backTo(n) {
    clearTimeout(timer);
    auto = false;
    feedback = null;
    missed = false;
    moves = moves.slice(0, backTarget(n, side));
    paneOpen = true;
  }

  let copyState = $state('idle'); // idle | copied | failed
  let copyTimer;
  async function copyPgn() {
    copyState = (await copyText(linePgn({ ...current, san: sans }))) ? 'copied' : 'failed';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copyState = 'idle'), 2000);
  }

  // The drill keeps the side you learned: deeper lines can belong to a family studied from the other one.
  const drill = () => onstudy({ ...current, side }, [...moves]);

  function onkey(e) {
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'ArrowLeft' && canBack) back();
    else return;
    e.preventDefault();
  }

  untrack(forward);
  $effect(() => () => clearTimeout(timer));
</script>

<svelte:window onkeydown={onkey} />

{#snippet choices()}
  <LearnPane bind:open={paneOpen} {options} {others} onother={switchReply} {title} {crumb} {ended} {canBack} onpick={pickOption} onback={back} ondrill={drill} name={current.name} onnext={ended ? nextFor(current) : null} onchoices={onclose} docked={wide.current} waiting={wide.current && auto} />
{/snippet}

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
  {#snippet verdict()}<BoardVerdict {feedback} />{/snippet}
  {#snippet stage()}
  <div class="stage">
    <PositionBoard fen={pos.fen} orientation={side} lastMove={pos.lastMove} {shapes} {movable} onmove={onboard} />
    {#if !wide.current && !auto}{@render choices()}{/if}
  </div>
  {/snippet}
  {#snippet panel()}
  <!-- Never over the board on desktop: it would hide squares you have to play (KAN-451). -->
  {#if wide.current}{@render choices()}{/if}
  <p class="now"><span class="label">Now in</span> {current.name}</p>
  {#if lastNote}
    <!-- A defend idea already starts with its move number. -->
    <p class="note">{#if lastNote !== line.defend?.idea}<strong>{plyLabel(moves.length - 1, sans.at(-1))}</strong>{/if} {lastNote}</p>
  {/if}
  {#if newCount}
    <p class="count" class:goal={newCount >= batch}>{newCount >= batch ? `Nice session: ${newCount} new moves learned.` : `New this session: ${newCount} of ${batch}`}</p>
  {/if}
  <ol class="moves" aria-label="Moves so far (tap one to go back to it)">
    {#each sans as san, i (i)}
      <li class:black={i % 2 === 1}>
        {#if i % 2 === 0}<span class="num">{i / 2 + 1}.</span>{/if}
        <button class="move" class:fixed={i < base} disabled={backTarget(i + 1, side) >= moves.length} onclick={() => backTo(i + 1)}>{san}</button>
      </li>
    {/each}
  </ol>
  <!-- The open docked pane has these two already, and the column has no room to spare. -->
  {#if !(wide.current && paneOpen)}
    <div class="actions">
      <button onclick={back} disabled={!canBack}>&lsaquo; Back a move</button>
      <button onclick={drill}>Drill this line</button>
    </div>
  {/if}
  {#if sans.length}
    <div class="links">
      <button class="copy" onclick={copyPgn} aria-live="polite">{copyState === 'copied' ? 'Copied' : copyState === 'failed' ? "Couldn't copy" : 'Copy PGN'}</button>
      <a class="analyse" href={lineUrl(sans, side)} target="_blank" rel="noopener noreferrer">Open on Lichess &nearr;</a>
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
  /* scroll-margin keeps the verdict row in view when a pick scrolls to the board. */
  .stage { position: relative; width: var(--board-size); margin: 0 auto; scroll-margin-top: 56px; }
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
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
  .links :global(a.analyse) { margin-top: 0; }
  .copy { min-height: 32px; padding: 0 10px; font-size: var(--fs-sm); font-weight: 550; }
</style>
