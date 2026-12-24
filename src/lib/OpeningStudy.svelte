<script>
  import { untrack } from 'svelte';
  import { Chess } from 'chess.js';
  import PositionBoard from './PositionBoard.svelte';
  import DrillBoard from './DrillBoard.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import BoardVerdict from './BoardVerdict.svelte';
  import { progress } from './progress.svelte.js';
  import { recordStudy } from './drill.js';
  import { moveNote, namesAlong, studySide } from './moveNotes.js';
  import { linePgn, movesText } from './openings.js';
  import { trapNote } from './data/cheese.js';
  import { lineUrl } from './lichess.js';
  import { copyText } from './clipboard.js';
  import { otherBookMoves } from './quiz.js';
  import LineComplete from './LineComplete.svelte';

  /**
   * Walkthrough and memory drill for one opening line.
   * Props: line, openings (all lines), onclose, backLabel (where Back goes),
   *        inList (is the line in My list), onadd (add it; shown when not in the list),
   *        onchoices (leave for the list after a drill), nextFor(line) (opens the line after it, or null if none)
   */
  let { line, openings, onclose = () => {}, backLabel = 'My list', inList = true, onadd = null, startMode = 'walk', onchoices = onclose, nextFor = () => null } = $props();
  let addedHere = $state(false); // added from this screen, so keep showing the confirmation

  let mode = $state(untrack(() => startMode)); // 'walk' | 'drill'
  let side = $state(studySide(line));
  let ply = $state(0);
  let drillKey = $state(0);
  let feedback = $state(null); // verdict above the board; stays until your next move
  let drillResult = $state(null);
  let drillLine = $state(null); // the variation the drill switched into, if any
  let walkLogged = false;
  let studyEl;

  // Positions, last moves and notes for each ply of the line.
  const steps = $derived.by(() => {
    const c = new Chess();
    const out = [{ fen: c.fen(), lastMove: undefined, note: null, san: null }];
    for (const san of line.san) {
      const before = c.fen();
      const m = c.move(san);
      out.push({ fen: c.fen(), lastMove: [m.from, m.to], note: moveNote(before, san), san });
    }
    return out;
  });
  const names = $derived(namesAlong(line, openings));
  const step = $derived(steps[ply]);
  const record = $derived(progress.save.openings.progress[line.id]);
  const others = $derived(ply > 0 ? otherBookMoves(openings, line, ply - 1) : []);
  // A running memory drill must not spell out the line; it shows once the drill ends,
  // under the board: more text above it would push the board down.
  const lineText = $derived(
    mode !== 'drill' ? movesText(line.san) : drillResult ? movesText((drillLine ?? line).san) : ''
  );

  function go(to) {
    ply = Math.max(0, Math.min(line.san.length, to));
    if (ply === line.san.length && !walkLogged) {
      walkLogged = true;
      progress.update((s) => {
        recordStudy(s.openings.progress, line.id, 'walkthrough');
      });
    }
  }

  function onkey(e) {
    if (mode !== 'walk' || e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowRight') go(ply + 1);
    if (e.key === 'ArrowLeft') go(ply - 1);
    if (e.key === 'Home') go(0);
    if (e.key === 'End') go(line.san.length);
  }

  function startDrill() {
    mode = 'drill';
    drillLine = null;
    feedback = null;
    drillResult = null;
    drillKey++;
    // Starting from the button under the walkthrough can leave the board scrolled out of view.
    const top = studyEl?.getBoundingClientRect().top ?? 0;
    if (top < 0) studyEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // 'your-move' and 'done' say nothing about a move, so the last verdict stays.
  function onstatus(s) {
    if (s.line) drillLine = s.line;
    if (s.status === 'wrong') feedback = { tone: 'bad', headline: 'Not quite.', detail: `The line continues ${s.expected}: play it to carry on.` };
    else if (s.status === 'also') feedback = { tone: 'ok', headline: s.note };
    else if (s.status === 'switched') feedback = { tone: 'good', headline: 'Book move.', detail: "You've switched variation.", switchedTo: s.line.name };
    else if (s.status === 'correct') feedback = { tone: 'good', headline: 'Correct.' };
    else if (s.status === 'corrected') feedback = null; // no praise for the move you were shown
  }

  function finishDrill({ mistakes }) {
    drillResult = mistakes;
    feedback = mistakes.length
      ? { tone: 'ok', headline: `Line finished with ${mistakes.length} ${mistakes.length === 1 ? 'mistake' : 'mistakes'}.` }
      : { tone: 'good', headline: 'Perfect.', detail: 'You played the whole line from memory.' };
    progress.update((s) => {
      recordStudy(s.openings.progress, line.id, 'drill', mistakes.length);
    });
  }

  let copyState = $state('idle'); // idle | copied | failed
  let copyTimer;
  async function copyPgn() {
    copyState = (await copyText(linePgn(line))) ? 'copied' : 'failed';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copyState = 'idle'), 2000);
  }

  const moveLabel = (p) => `${Math.floor(p / 2) + 1}.${p % 2 ? '..' : ''} ${line.san[p]}`;
</script>

<svelte:window onkeydown={onkey} />

<div class="study" bind:this={studyEl}>
  <div class="top">
    <button class="back" onclick={onclose}>&larr; {backLabel}</button>
    {#if onadd && !inList}
      <button class="add" onclick={() => { addedHere = true; onadd(); }}>Add to my list</button>
    {:else if addedHere}
      <span class="added" aria-live="polite">Added to my list</span>
    {/if}
  </div>

  {#snippet heading()}
  <div class="heading">
    <h2>{line.name}</h2>
    {#if line.eco || mode === 'walk'}<p class="muted">{[line.eco, mode === 'walk' ? lineText : ''].filter(Boolean).join(' · ')}</p>{/if}
    <div class="tabs segmented" role="tablist">
      <button role="tab" aria-selected={mode === 'walk'} onclick={() => (mode = 'walk')}>Walkthrough</button>
      <button role="tab" aria-selected={mode === 'drill'} onclick={startDrill}>Memory drill</button>
    </div>
  </div>
  {/snippet}

  {#if mode === 'walk'}
    <TrainLayout>
    {#snippet prompt()}{@render heading()}{/snippet}
    {#snippet stage()}
    <PositionBoard fen={step.fen} lastMove={step.lastMove} orientation={side} />
    {/snippet}
    {#snippet panel()}
    <div class="controls">
      <button onclick={() => go(0)} disabled={ply === 0} aria-label="Start">&laquo;</button>
      <button onclick={() => go(ply - 1)} disabled={ply === 0}>&lsaquo; Back</button>
      <span class="count">{ply} / {line.san.length}</span>
      <button class="primary" onclick={() => go(ply + 1)} disabled={ply === line.san.length}>Next &rsaquo;</button>
    </div>
    <div class="note" aria-live="polite">
      {#if ply === 0}
        <p>Step through the line one move at a time. Each move comes with a short note on its idea.</p>
      {:else}
        <p class="mv">{moveLabel(ply - 1)}{#if names[ply - 1]}<span class="named"> · {names[ply - 1]}</span>{/if}</p>
        <p>{(line.defend && trapNote(line, ply - 1)) || step.note}</p>
        {#if others.length}
          <p class="others">Other book moves here: {#each others as o, i (o.san)}{i ? ', ' : ''}<strong>{o.san}</strong> ({o.name}){/each}</p>
        {/if}
      {/if}
      {#if ply === line.san.length}
        <p class="done">That is the whole line. Ready to play it from memory?</p>
        <button class="primary" onclick={startDrill}>Start the memory drill</button>
      {/if}
    </div>
    <ol class="moves" aria-label="Moves in this line">
      {#each line.san as san, i (i)}
        <li class:black={i % 2 === 1}>
          {#if i % 2 === 0}<span class="num">{i / 2 + 1}.</span>{/if}
          <button class="move" class:current={ply === i + 1} aria-current={ply === i + 1 ? 'step' : undefined} onclick={() => go(i + 1)}>{san}</button>
        </li>
      {/each}
    </ol>
    <div class="links">
      <button class="copy" onclick={copyPgn} aria-live="polite">{copyState === 'copied' ? 'Copied' : copyState === 'failed' ? "Couldn't copy" : 'Copy PGN'}</button>
      <a class="analyse" href={lineUrl(line.san, side)} target="_blank" rel="noopener noreferrer">Open on Lichess &nearr;</a>
    </div>
    {/snippet}
    </TrainLayout>
  {:else}
    <TrainLayout>
    {#snippet prompt()}
    {@render heading()}
    {#if !line.defend}
    <div class="side-pick">
      Play as
      <button class:on={side === 'white'} onclick={() => { side = 'white'; startDrill(); }}>White</button>
      <button class:on={side === 'black'} onclick={() => { side = 'black'; startDrill(); }}>Black</button>
    </div>
    {/if}
    {/snippet}
    {#snippet verdict()}<BoardVerdict {feedback} />{/snippet}
    {#snippet stage()}
    {#key drillKey}
      <DrillBoard {line} {openings} color={side} onfinish={finishDrill} {onstatus} />
    {/key}
    {/snippet}
    {#snippet panel()}
    {#if drillResult}
      <div class="glass complete-card">
        <LineComplete name={line.name} ondrill={startDrill} onnext={nextFor(line)} {onchoices} />
      </div>
    {/if}
    <div class="note" aria-live="polite">
      {#if drillResult}
        {#if drillLine}<p class="muted">You finished in {drillLine.name}.</p>{/if}
        <p class="muted small">{lineText}</p>
        {#if drillResult.length}
          <ul class="misses">
            {#each drillResult as m}
              <li>Move {Math.floor(m.ply / 2) + 1}.{m.ply % 2 ? '..' : ''} {m.expected}: you played {m.played}</li>
            {/each}
          </ul>
        {/if}
        {#if line.defend}<p>{line.defend.idea}</p>{/if}
      {:else}
        <p>Play your side of the line from memory. Your opponent's moves are played for you.</p>
        {#if feedback?.switchedTo}<p>You're now in {feedback.switchedTo}; the drill follows it from here.</p>{/if}
      {/if}
    </div>
    {/snippet}
    </TrainLayout>
  {/if}

  {#if record}
    <p class="muted small">
      Walkthroughs {record.walkthroughs} · Drills {record.drills} · Perfect drills {record.perfectDrills ?? 0}
    </p>
  {/if}
</div>

<style>
  .links { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
  .links :global(a.analyse) { margin-top: 0; }
  .copy { min-height: 32px; padding: 0 10px; font-size: var(--fs-sm); font-weight: 550; }
  .others { color: var(--muted); font-size: var(--fs-sm); }
  .others strong { color: var(--text); }
  .study { max-width: var(--content); margin: 0 auto; display: grid; gap: 10px; }
  .heading { display: grid; gap: 10px; margin-bottom: 10px; }
  h2 { margin: 4px 0 0; font-size: 1.2rem; }
  p { margin: 0; }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .added { color: var(--good); font-weight: 600; font-size: var(--fs-sm); }
  .muted { color: var(--muted); }
  .small { font-size: 0.85rem; }
  .controls, .side-pick { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .controls { justify-content: center; }
  .count { min-width: 60px; text-align: center; font-variant-numeric: tabular-nums; color: var(--muted); }
  .note { display: grid; gap: 6px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); min-height: 72px; }
  .mv { font-weight: 700; }
  .moves { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px 0; font-variant-numeric: tabular-nums; }
  .moves li { display: inline-flex; align-items: center; }
  .moves li.black { margin-right: 6px; }
  .num { color: var(--muted); font-size: var(--fs-sm); margin: 0 2px 0 4px; }
  .move { min-height: 30px; padding: 0 6px; border-color: transparent; background: transparent; font-weight: 550; }
  .move:hover { border-color: var(--border); }
  .move.current { background: var(--accent); border-color: var(--accent); color: var(--on-accent, #fff); }
  .named { font-weight: 400; color: var(--accent); }
  .done { font-weight: 600; }
  .misses { margin: 0; padding-left: 18px; }
  .complete-card { padding: 12px; }
</style>
