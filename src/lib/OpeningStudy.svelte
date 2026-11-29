<script>
  import { Chess } from 'chess.js';
  import PositionBoard from './PositionBoard.svelte';
  import DrillBoard from './DrillBoard.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import { progress } from './progress.svelte.js';
  import { recordStudy } from './drill.js';
  import { moveNote, namesAlong, studySide } from './moveNotes.js';
  import { movesText } from './openings.js';

  /** Walkthrough and memory drill for one opening line. Props: line, openings (all lines), onclose */
  let { line, openings, onclose = () => {} } = $props();

  let mode = $state('walk'); // 'walk' | 'drill'
  let side = $state(studySide(line));
  let ply = $state(0);
  let drillKey = $state(0);
  let drillStatus = $state(null);
  let drillResult = $state(null);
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
  }

  function startDrill() {
    mode = 'drill';
    drillStatus = null;
    drillResult = null;
    drillKey++;
    // Starting from the button under the walkthrough can leave the board scrolled out of view.
    const top = studyEl?.getBoundingClientRect().top ?? 0;
    if (top < 0) studyEl.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function finishDrill({ mistakes }) {
    drillResult = mistakes;
    progress.update((s) => {
      recordStudy(s.openings.progress, line.id, 'drill', mistakes.length);
    });
  }

  const moveLabel = (p) => `${Math.floor(p / 2) + 1}.${p % 2 ? '..' : ''} ${line.san[p]}`;
</script>

<svelte:window onkeydown={onkey} />

<div class="study" bind:this={studyEl}>
  <button class="back" onclick={onclose}>&larr; My list</button>

  {#snippet heading()}
  <div class="heading">
    <h2>{line.name}</h2>
    <p class="muted">{line.eco} · {movesText(line.san)}</p>
    <div class="tabs" role="tablist">
      <button role="tab" aria-selected={mode === 'walk'} class:on={mode === 'walk'} onclick={() => (mode = 'walk')}>Walkthrough</button>
      <button role="tab" aria-selected={mode === 'drill'} class:on={mode === 'drill'} onclick={startDrill}>Memory drill</button>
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
        <p>{step.note}</p>
      {/if}
      {#if ply === line.san.length}
        <p class="done">That is the whole line. Ready to play it from memory?</p>
        <button class="primary" onclick={startDrill}>Start the memory drill</button>
      {/if}
    </div>
    {/snippet}
    </TrainLayout>
  {:else}
    <TrainLayout>
    {#snippet prompt()}
    {@render heading()}
    <div class="side-pick">
      Play as
      <button class:on={side === 'white'} onclick={() => { side = 'white'; startDrill(); }}>White</button>
      <button class:on={side === 'black'} onclick={() => { side = 'black'; startDrill(); }}>Black</button>
    </div>
    {/snippet}
    {#snippet stage()}
    {#key drillKey}
      <DrillBoard {line} color={side} onfinish={finishDrill} onstatus={(s) => (drillStatus = s)} />
    {/key}
    {/snippet}
    {#snippet panel()}
    <div class="note" aria-live="polite">
      {#if drillResult}
        {#if drillResult.length === 0}
          <p class="done">Perfect: you played the whole line from memory.</p>
        {:else}
          <p class="done">Line finished with {drillResult.length} {drillResult.length === 1 ? 'mistake' : 'mistakes'}:</p>
          <ul class="misses">
            {#each drillResult as m}
              <li>Move {moveLabel(m.ply)}: you played {m.played}</li>
            {/each}
          </ul>
        {/if}
        <div class="row">
          <button class="primary" onclick={startDrill}>Drill again</button>
          <button onclick={() => { mode = 'walk'; go(0); }}>Back to walkthrough</button>
        </div>
      {:else if drillStatus?.status === 'wrong'}
        <p class="bad">Not quite. The line continues {drillStatus.expected} (shown by the arrow).</p>
      {:else if drillStatus?.status === 'correct'}
        <p class="good">Correct.</p>
      {:else}
        <p>Play your side of the line from memory. Your opponent's moves are played for you.</p>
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
  .study { max-width: var(--content); margin: 0 auto; display: grid; gap: 10px; }
  .heading { display: grid; gap: 10px; margin-bottom: 10px; }
  h2 { margin: 4px 0 0; font-size: 1.2rem; }
  p { margin: 0; }
  .back { justify-self: start; }
  .muted { color: var(--muted); }
  .small { font-size: 0.85rem; }
  .tabs, .controls, .row, .side-pick { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .tabs button { flex: 1; }
  .on { border-color: var(--accent); color: var(--accent); font-weight: 600; }
  .controls { justify-content: center; }
  .count { min-width: 60px; text-align: center; font-variant-numeric: tabular-nums; color: var(--muted); }
  .primary { background: var(--accent); border-color: var(--accent); color: #fff; }
  .note { display: grid; gap: 6px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); min-height: 72px; }
  .mv { font-weight: 700; }
  .named { font-weight: 400; color: var(--accent); }
  .done { font-weight: 600; }
  .good { color: #2e8b57; font-weight: 600; }
  .bad { color: #c0392b; font-weight: 600; }
  .misses { margin: 0; padding-left: 18px; }
</style>
