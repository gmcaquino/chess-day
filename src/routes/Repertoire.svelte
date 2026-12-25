<script>
  import TrainLayout from '../lib/TrainLayout.svelte';
  import PositionBoard from '../lib/PositionBoard.svelte';
  import OpeningLearn from '../lib/OpeningLearn.svelte';
  import OpeningStudy from '../lib/OpeningStudy.svelte';
  import OpeningReview from '../lib/OpeningReview.svelte';
  import { href } from '../lib/router.js';
  import { progress } from '../lib/progress.svelte.js';
  import { getOpenings } from '../lib/openings.js';
  import { movableDests } from '../lib/midgame.js';
  import { pathPositions, pathSan } from '../lib/learn.js';
  import { bookIndex, bookOptions } from '../lib/book.js';
  import { loadPopularity, shareText } from '../lib/data/popularity.js';
  import { dueMoves } from '../lib/moveReviews.js';
  import { copyText } from '../lib/clipboard.js';
  import { topOnNewScreen } from '../lib/screen.svelte.js';
  import { needsPromotion } from '../lib/promotion.js';
  import { addMove, asOpenings, deleteBranch, importPgn, isMine, movesAt, myMoveKeys, ownId, parseEditHash, repertoires, size, toPgn, treeRows } from '../lib/repertoire.js';

  const start = parseEditHash(location.hash, repertoires(progress.save.repertoire)); // Edit opens a line
  let side = $state(start.side);
  let path = $state(start.path);
  let index = $state(null);
  let popularity = $state({});
  let note = $state('');
  let importOpen = $state(false);
  let pasted = $state('');
  let mode = $state('build'); // build | learn | study | review
  let studyLine = $state(null);
  let learnFrom = $state(null);
  topOnNewScreen(() => mode);

  getOpenings().then((d) => (index = bookIndex(d.openings))).catch(() => (index = new Map()));
  loadPopularity().then((p) => (popularity = p));

  const reps = $derived(repertoires(progress.save.repertoire));
  const rep = $derived(reps[side]);
  const positions = $derived(pathPositions(path));
  const pos = $derived(positions.at(-1));
  const sans = $derived(pathSan(path));
  const mine = $derived(isMine(rep, path));
  const here = $derived(movesAt(rep, path));
  const book = $derived(index ? bookOptions(index, path, popularity) : []);
  const rows = $derived(treeRows(rep));
  const keys = $derived(new Set(myMoveKeys(rep)));
  const due = $derived(dueMoves(progress.save.openings.learned ?? {}, progress.save.openings.reviews ?? {}).filter((k) => keys.has(k)).length);
  const shapes = $derived(here.map((m) => ({ orig: m.slice(0, 2), dest: m.slice(2, 4), brush: mine ? 'green' : 'blue' })));
  const learnLine = $derived({ id: `rep:${side}`, eco: '', name: rep.name, family: rep.name, variation: '', side, uci: [], san: [] });

  function save(fn) {
    progress.update((s) => {
      const r = repertoires(s.repertoire);
      fn(r[side]);
      s.repertoire = r;
    });
  }

  function sanOf(uci) {
    const i = book.find((o) => o.uci === uci);
    if (i) return i.label;
    const ply = path.length;
    return `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${pathSan([...path, uci]).at(-1) ?? uci}`;
  }

  function add(uci, go = true) {
    let res;
    save((r) => (res = addMove(r, path, uci)));
    if (res.conflict) {
      if (!confirm(`You already play ${sanOf(res.conflict)} here. Replace it with ${sanOf(uci)}? Everything after ${sanOf(res.conflict)} is removed.`)) return;
      save((r) => addMove(r, path, uci, { replace: true }));
    }
    note = '';
    if (go) path = [...path, uci];
  }

  function remove(uci) {
    const label = sanOf(uci);
    if (!confirm(`Remove ${label} and everything after it from ${rep.name}?`)) return;
    save((r) => deleteBranch(r, path, uci));
  }

  function onmove(from, to, said) {
    if (!movableDests(pos.fen).get(from)?.includes(to)) return;
    add(from + to + (needsPromotion(pos.fen, from, to) ? said ?? 'q' : ''));
  }

  function rename(e) {
    const name = e.currentTarget.value.trim();
    if (name && name !== rep.name) save((r) => (r.name = name));
  }

  async function copyPgn() {
    note = (await copyText(toPgn(rep))) ? 'PGN copied.' : "Couldn't copy. Your browser blocked the clipboard.";
  }

  function doImport() {
    let st;
    save((r) => (st = importPgn(r, pasted)));
    const parts = [`Added ${st.added} move${st.added === 1 ? '' : 's'}.`];
    if (st.conflicts) parts.push(`${st.conflicts} of your moves clashed with ones you already play and were skipped.`);
    if (st.errors) parts.push(`${st.errors} move${st.errors === 1 ? '' : 's'} could not be read.`);
    note = parts.join(' ');
    pasted = '';
    importOpen = false;
  }

  function switchSide(s) {
    side = s;
    path = [];
    note = '';
  }
</script>

{#if mode === 'learn'}
  {#key side}
    <OpeningLearn
      line={learnLine}
      openings={asOpenings(rep)}
      startMoves={learnFrom}
      backLabel="Build your lines"
      onclose={() => { mode = 'build'; learnFrom = null; }}
      onstudy={(l) => { learnFrom = [...l.uci]; studyLine = { ...l, id: ownId(side, l.uci), side }; mode = 'study'; }}
    />
  {/key}
{:else if mode === 'study' && studyLine}
  <OpeningStudy line={studyLine} openings={asOpenings(rep)} choices={false} inList={false} backLabel="Learn" onclose={() => (mode = 'learn')} onchoices={() => { mode = 'build'; learnFrom = null; }} />
{:else if mode === 'review'}
  <OpeningReview only={keys} onclose={() => (mode = 'build')} />
{:else}
  <a class="back-link" href={href('openings')}>&larr; My openings</a>
  <h1>Build your lines</h1>
  <div class="tabs segmented" role="tablist">
    <button role="tab" aria-selected={side === 'white'} onclick={() => switchSide('white')}>White ({size(reps.white)})</button>
    <button role="tab" aria-selected={side === 'black'} onclick={() => switchSide('black')}>Black ({size(reps.black)})</button>
  </div>

  <TrainLayout>
    {#snippet prompt()}
      <label class="name"><span class="sr">Name of these lines</span><input value={rep.name} onchange={rename} aria-label="Name of these lines" /></label>
    {/snippet}
    {#snippet stage()}
      <PositionBoard fen={pos.fen} orientation={side} lastMove={pos.lastMove} movable={{ color: pos.fen.split(' ')[1] === 'w' ? 'white' : 'black', dests: movableDests(pos.fen) }} {onmove} {shapes} />
    {/snippet}
    {#snippet panel()}
      <p class="where">
        {#if path.length}<button class="link" onclick={() => (path = [])}>Start</button> ›
          {#each sans as s, i (i)}<button class="link" onclick={() => (path = path.slice(0, i + 1))}>{i % 2 === 0 ? `${i / 2 + 1}.` : ''}{s}</button>{' '}{/each}
        {:else}Starting position{/if}
      </p>
      <h2 class="ask">{mine ? (here.length ? 'Your move here' : 'Pick your move') : 'Replies you cover'}</h2>
      {#if here.length}
        <ul class="here">
          {#each here as m (m)}
            <li>
              <button class="go" onclick={() => (path = [...path, m])}>{sanOf(m)}</button>
              <button class="del" onclick={() => remove(m)} aria-label="Remove {sanOf(m)}">Remove</button>
            </li>
          {/each}
        </ul>
      {/if}
      {#if book.filter((o) => !here.includes(o.uci)).length && !(mine && here.length)}
        <p class="muted small">{mine ? 'Book moves (share of master games). Tap to add, or play any move on the board.' : 'Book replies to cover. Tap to add, or play one on the board.'}</p>
        <ul class="book">
          {#each book.filter((o) => !here.includes(o.uci)).slice(0, 8) as o (o.uci)}
            <li><button onclick={() => add(o.uci, mine)}><strong>{o.label}</strong> <span class="nm">{o.name.replace(/^[^:]+:\s*/, '')}</span> <span class="pct">{shareText(o.share)}</span></button></li>
          {/each}
        </ul>
      {:else if !book.length && !here.length}
        <p class="muted small">Out of book here. Play a move on the board to add it.</p>
      {/if}
      <div class="row moves">
        <button onclick={() => (path = path.slice(0, -1))} disabled={!path.length}>Back a move</button>
        <button class="primary" onclick={() => { learnFrom = null; mode = 'learn'; }} disabled={!size(rep)}>Learn</button>
        <button onclick={() => (mode = 'review')} disabled={!due}>Review{due ? ` (${due})` : ''}</button>
      </div>
      <div class="row">
        <button onclick={copyPgn} disabled={!size(rep)}>Copy PGN</button>
        <button onclick={() => (importOpen = !importOpen)}>Import PGN</button>
      </div>
      {#if importOpen}
        <div class="paste">
          <textarea bind:value={pasted} rows="5" placeholder="Paste PGN, variations included"></textarea>
          <button onclick={doImport} disabled={!pasted.trim()}>Add to {rep.name}</button>
        </div>
      {/if}
      {#if note}<p class="note" role="status">{note}</p>{/if}
    {/snippet}
  </TrainLayout>

  {#if rows.length}
    <h2 class="sub">{rep.name}</h2>
    <ol class="tree">
      {#each rows as r (r.path.join(' ') + ' ' + r.uci)}
        <li style:padding-left="{r.depth * 14}px" class:mine={r.mine}>
          <button class="link" onclick={() => (path = [...r.path, r.uci])}>{r.label}</button>
        </li>
      {/each}
    </ol>
  {:else}
    <p class="muted">Empty so far. Play your first move on the board, or import a PGN.</p>
  {/if}
{/if}

<style>
  .name input { font-size: 1.05rem; font-weight: 650; border: 1px solid transparent; background: transparent; padding: 4px 6px; border-radius: 6px; width: 100%; max-width: 360px; }
  .name input:hover, .name input:focus { border-color: var(--border); background: var(--surface); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .tabs { margin: 0 0 12px; }
  .where { margin: 0 0 6px; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
  .link { background: none; border: none; padding: 0 2px; min-height: 0; color: var(--accent); cursor: pointer; font: inherit; }
  .ask { font-size: 1rem; margin: 6px 0; }
  .here, .book { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 4px; }
  .here li { display: flex; gap: 6px; }
  .here .go { flex: 1; text-align: left; font-weight: 700; }
  .del { font-size: 0.8rem; color: var(--bad, #c0392b); }
  .book button { width: 100%; display: grid; grid-template-columns: auto 1fr auto; gap: 8px; text-align: left; align-items: center; }
  .nm { color: var(--muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pct { font-size: 0.8rem; font-variant-numeric: tabular-nums; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .paste { display: grid; gap: 6px; margin-top: 8px; }
  .paste textarea { width: 100%; font-family: ui-monospace, monospace; font-size: 0.8rem; }
  .paste button { justify-self: start; }
  .note { margin: 8px 0 0; font-size: 0.9rem; }
  .muted { color: var(--muted); }
  .small { font-size: 0.82rem; margin: 4px 0; }
  h2.sub { font-size: 1rem; margin: 20px 0 6px; }
  .tree { list-style: none; margin: 0; padding: 0; columns: 2 220px; font-variant-numeric: tabular-nums; }
  .tree li { break-inside: avoid; }
  .tree li.mine :global(button) { font-weight: 700; }
  /* With two columns the nav is under this one, so Back a move and Learn stay above it when the replies run long. */
  @media (min-width: 900px) and (min-height: 560px) {
    .moves { position: sticky; bottom: calc(max(16px, env(safe-area-inset-bottom)) + 66px); border-radius: var(--pill); background: var(--surface-solid); box-shadow: 0 0 0 6px var(--surface-solid); }
  }
</style>
