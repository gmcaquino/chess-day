<script>
  import { untrack } from 'svelte';
  import PositionBoard from './PositionBoard.svelte';
  import TrainLayout from './TrainLayout.svelte';
  import BoardVerdict from './BoardVerdict.svelte';
  import { progress } from './progress.svelte.js';
  import { movableDests } from './midgame.js';
  import { playMove, playResult } from './sound.js';
  import { logActivity } from './streak.js';
  import { pathPositions, pathSan, plyLabel } from './learn.js';
  import { answerMove, dueMoves, nextDue, dueIn, reviewItem } from './moveReviews.js';

  /**
   * Review the opening moves that are due, one position after another.
   * Props: onclose, only (optional Set of move keys, e.g. one repertoire's moves),
   *        heading (snippet: shown as part of a screen that has its own title and
   *        Back button), emptyText (what to say when nothing is due)
   */
  let { onclose = () => {}, only = null, heading = null, emptyText = 'Nothing is due right now. Learn some moves first, or come back later.' } = $props();

  const scoped = (keys) => keys.filter((k) => !only || only.has(k));

  // The due list is fixed when the session starts, so a miss isn't asked again at once.
  const queue = untrack(() => scoped(dueMoves(progress.save.openings.learned ?? {}, progress.save.openings.reviews ?? {})));
  let index = $state(0);
  let right = $state(0);
  let missed = $state(0);
  let slipped = $state(false); // the current move was missed: show the arrow and ask for it again
  let feedback = $state(null); // verdict above the board; stays until the next answer
  let after = $state(null); // position after a correct move, shown briefly

  const item = $derived(index < queue.length ? reviewItem(queue[index]) : null);
  const full = $derived(item ? [...item.path, item.move] : []);
  const positions = $derived(item ? pathPositions(full) : []);
  const sans = $derived(item ? pathSan(full) : []);
  const ply = $derived(item ? item.path.length : 0);
  const pos = $derived(after ?? positions[ply]);
  const movable = $derived(item && !after ? { color: item.side, dests: movableDests(positions[ply].fen) } : null);
  const shapes = $derived(item && slipped && !after ? [{ orig: item.move.slice(0, 2), dest: item.move.slice(2, 4), brush: 'green' }] : []);
  const context = $derived(item && ply ? `After ${sans.slice(0, ply).map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}.${s}` : s)).join(' ')}` : 'From the starting position');

  function played(from, to) {
    if (!item || after) return;
    const ok = from === item.move.slice(0, 2) && to === item.move.slice(2, 4);
    const key = queue[index];
    if (!ok) {
      if (!slipped) {
        missed++;
        progress.update((s) => {
          s.openings.reviews ??= {};
          answerMove(s.openings.reviews, key, false, Date.now(), s.openings.learned);
          logActivity(s);
        });
        playResult(false);
      }
      slipped = true;
      feedback = { tone: 'bad', headline: 'Not quite.', detail: `The move is ${plyLabel(ply, sans[ply])}: play it to carry on. It comes back in 4 hours.` };
      return;
    }
    if (!slipped) {
      right++;
      let next;
      progress.update((s) => {
        s.openings.reviews ??= {};
        next = answerMove(s.openings.reviews, key, true, Date.now(), s.openings.learned);
        logActivity(s);
      });
      playResult(true);
      feedback = { tone: 'good', headline: 'Right.', detail: `${plyLabel(ply, sans[ply])} is next due ${dueIn(next.due)}.` };
    } else {
      playMove(positions[ply].fen, positions[ply + 1].fen);
      feedback = null;
    }
    after = positions[ply + 1];
    setTimeout(() => {
      after = null;
      slipped = false;
      index++;
    }, 700);
  }

  const upcoming = $derived.by(() => {
    if (index < queue.length) return null;
    const learned = progress.save.openings.learned ?? {};
    return nextDue(Object.fromEntries(scoped(Object.keys(learned)).map((k) => [k, learned[k]])), progress.save.openings.reviews ?? {});
  });
</script>

<div class="review" class:no-board={!item}>
  {#if !heading}
    <div class="top">
      <button class="back" onclick={onclose}>&larr; Openings</button>
    </div>
  {/if}

  {#if !queue.length && !heading}
    <p class="muted center">{emptyText}</p>
  {:else}
    <TrainLayout>
    {#snippet prompt()}
    {@render heading?.()}
    <div class="heading">
      {#if !heading}<h2>Review opening moves</h2>{/if}
      {#if queue.length}<p class="muted">{Math.min(index + 1, queue.length)} of {queue.length} · {right} right · {missed} missed</p>{/if}
    </div>
    {/snippet}
    {#snippet verdict()}{#if item}<BoardVerdict {feedback} />{/if}{/snippet}
    {#snippet stage()}
    {#if pos}
      <PositionBoard fen={pos.fen} orientation={item?.side ?? 'white'} lastMove={pos.lastMove} {shapes} {movable} onmove={played} />
    {/if}
    {/snippet}
    {#snippet panel()}
    {#if !queue.length}
      <p class="muted">{emptyText}</p>
    {:else if item}
      <p class="task"><strong>{item.side === 'white' ? 'White' : 'Black'} to play.</strong> {context}. What's your move?</p>
    {:else}
      <div class="summary" role="status">
        <h3>Reviews done</h3>
        <p>{right} right and {missed} missed out of {queue.length}.</p>
        {#if upcoming}<p class="muted">Next move due {dueIn(upcoming)}.</p>{/if}
        <button class="primary" onclick={onclose}>Done</button>
      </div>
    {/if}
    {/snippet}
    </TrainLayout>
  {/if}
</div>

<style>
  .review { display: grid; gap: 8px; }
  .top, .heading { max-width: var(--content); width: 100%; margin: 0 auto; }
  h2 { margin: 0; }
  .muted { color: var(--muted); margin: 2px 0 0; font-size: var(--fs-sm); }
  /* Flip board means nothing without a board. */
  .no-board :global(.tools) { display: none; }
  .center { text-align: center; }
  .task { margin: 0; overflow-wrap: anywhere; }
  .summary { display: grid; gap: 8px; padding: 14px 16px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
  .summary h3, .summary p { margin: 0; }
  .summary button { justify-self: start; }
</style>
