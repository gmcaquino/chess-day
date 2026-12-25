<script>
  import { untrack } from 'svelte';
  import DrillBoard from './DrillBoard.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import BoardVerdict from './BoardVerdict.svelte';
  import OpeningQuiz from './OpeningQuiz.svelte';
  import OpeningReview from './OpeningReview.svelte';
  import LineComplete from './LineComplete.svelte';
  import { progress } from './progress.svelte.js';
  import { lineLearned, recordStudy } from './drill.js';
  import { studySide } from './moveNotes.js';
  import { movesText } from './openings.js';
  import { ownId } from './repertoire.js';
  import { dueIn, dueMoves, nextDue } from './moveReviews.js';
  import { resetFlip } from './flip.svelte.js';
  import { topOnNewScreen } from './screen.svelte.js';

  /**
   * Drill one opening line from memory: Memory drill, Quiz or Review.
   * Props: line (null only for a Review of all due moves with My openings empty),
   *        openings (the lines a memory drill may switch to), bank (all lines, for the quiz),
   *        mine (My openings lines), choices (false: memory drill only),
   *        startChoice ('memory' | 'review'), startScope ('line' | 'all', for Review),
   *        onclose, backLabel (where Back goes),
   *        inList (is the line saved in My openings), onadd (add it; shown when not in the list),
   *        onchoices (leave for the list after a drill), nextFor(line) (opens the line after it, or null if none)
   */
  let { line, openings = [], bank = openings, mine = [], choices = true, startChoice = 'memory', startScope = 'line', onclose = () => {}, backLabel = 'My openings', inList = true, onadd = null, onchoices = onclose, nextFor = () => null } = $props();
  let addedHere = $state(false); // added from this screen, so keep showing the confirmation

  let choice = $state(untrack(() => startChoice)); // 'memory' | 'quiz' | 'review'
  let quizScope = $state('line'); // 'line' | 'all' (My openings)
  let reviewScope = $state(untrack(() => (line ? startScope : 'all'))); // 'line' | 'all'
  let side = $state(untrack(() => line && studySide(line)));
  let drillKey = $state(0);
  let feedback = $state(null); // verdict above the board; stays until your next move
  let drillResult = $state(null);
  let drillLine = $state(null); // the variation the drill switched into, if any
  let studyEl;
  topOnNewScreen(() => choice);

  // Counted when Review is opened or its scope changes, not live: the select
  // mustn't come or go (and move the board) while you answer.
  function countDue() {
    const { learned = {}, reviews = {} } = progress.save.openings;
    const own = line ? lineLearned(learned, line, studySide(line)) : {};
    return { keys: new Set(Object.keys(own)), line: dueMoves(own, reviews).length, all: dueMoves(learned, reviews).length, next: nextDue(own, reviews) };
  }
  let due = $state.raw(untrack(countDue));

  const record = $derived(line && progress.save.openings.progress[line.id]);
  const moreInList = $derived(!!line && mine.some((o) => o.id !== line.id));
  const emptyText = $derived(
    reviewScope === 'all' ? undefined
      : due.next ? `No moves from this line are due. Next one due ${dueIn(due.next)}.`
      : 'No moves from this line to review yet. Learn it first.'
  );
  // A running memory drill must not spell out the line; it shows once the drill ends,
  // under the board: more text above it would push the board down.
  const lineText = $derived(drillResult ? movesText((drillLine ?? line).san) : '');

  /** Switch choice; each one starts afresh. */
  function choose(c) {
    if (c === choice) return;
    choice = c;
    resetFlip();
    quizScope = 'line';
    reviewScope = line ? 'line' : 'all';
    due = countDue();
    if (c === 'memory') {
      side = studySide(line);
      startDrill();
    }
  }

  function startDrill() {
    drillLine = null;
    feedback = null;
    drillResult = null;
    drillKey++;
  }

  function drillAgain() {
    startDrill();
    // Starting from a button under the board can leave the board scrolled out of view.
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
    // An own line's record follows the moves played, so a switch of variation counts for that one.
    const id = drillLine && String(line.id).startsWith('own:') ? ownId(studySide(line), drillLine.uci) : line.id;
    progress.update((s) => {
      recordStudy(s.openings.progress, id, 'drill', mistakes.length);
    });
  }
</script>

<div class="study" bind:this={studyEl}>
  <div class="top">
    <button class="back" onclick={onclose}>&larr; {backLabel}</button>
    {#if onadd && !inList}
      <button class="add" onclick={() => { addedHere = true; onadd(); }}>Add to my openings</button>
    {:else if addedHere}
      <span class="added" aria-live="polite">Added to my openings</span>
    {/if}
  </div>

  {#snippet heading()}
  <div class="heading">
    <h2>{line?.name ?? 'Drill'}</h2>
    {#if line?.eco}<p class="muted">{line.eco}</p>{/if}
    {#if choices}
      <div class="tabs segmented" role="tablist">
        <button role="tab" aria-selected={choice === 'memory'} disabled={!line} onclick={() => choose('memory')}>Memory drill</button>
        <button role="tab" aria-selected={choice === 'quiz'} disabled={!line} onclick={() => choose('quiz')}>Quiz</button>
        <button role="tab" aria-selected={choice === 'review'} onclick={() => choose('review')}>Review</button>
      </div>
    {/if}
    {#if !line}<p class="muted small">Add an opening to My openings to use Memory drill and Quiz.</p>{/if}
    {#if choice === 'quiz' && moreInList}
      <label class="scope">
        <span>Quiz on</span>
        <select bind:value={quizScope}>
          <option value="line">This line</option>
          <option value="all">All my openings ({mine.length})</option>
        </select>
      </label>
    {:else if choice === 'review' && line && due.all > due.line}
      <label class="scope">
        <span>Review</span>
        <select bind:value={reviewScope} onchange={() => (due = countDue())}>
          <option value="line">This line ({due.line})</option>
          <option value="all">All due moves ({due.all})</option>
        </select>
      </label>
    {/if}
  </div>
  {/snippet}

  {#if choice === 'quiz'}
    {#key quizScope}
      <OpeningQuiz lines={quizScope === 'all' ? mine : [line]} openings={bank} {heading} />
    {/key}
  {:else if choice === 'review'}
    {#key reviewScope}
      <OpeningReview only={reviewScope === 'line' ? due.keys : null} {emptyText} {heading} {onclose} />
    {/key}
  {:else}
    <TrainLayout>
    {#snippet prompt()}
    {@render heading()}
    {#if !line.defend && !line.own}
    <div class="side-pick">
      Play as
      <button class:on={side === 'white'} onclick={() => { side = 'white'; drillAgain(); }}>White</button>
      <button class:on={side === 'black'} onclick={() => { side = 'black'; drillAgain(); }}>Black</button>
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
        <LineComplete name={line.name} ondrill={drillAgain} onnext={nextFor(line)} {onchoices} />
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

  {#if record && choice === 'memory'}
    <p class="muted small">
      Studied {record.walkthroughs} · Drills {record.drills} · Perfect drills {record.perfectDrills ?? 0}
    </p>
  {/if}
</div>

<style>
  .study { max-width: var(--content); margin: 0 auto; display: grid; gap: 10px; }
  .heading { display: grid; gap: 10px; margin-bottom: 10px; }
  h2 { margin: 4px 0 0; font-size: 1.2rem; }
  p { margin: 0; }
  .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .added { color: var(--good); font-weight: 600; font-size: var(--fs-sm); }
  .muted { color: var(--muted); }
  .small { font-size: var(--fs-sm); }
  .side-pick { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .tabs button { white-space: nowrap; }
  .scope { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: var(--fs-sm); }
  .scope select { flex: 1; min-width: 0; max-width: 360px; }
  .note { display: grid; gap: 6px; padding: 12px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); min-height: 72px; }
  .misses { margin: 0; padding-left: 18px; }
  .complete-card { padding: 12px; }
</style>
