// Builds public/data/popularity.json from the free Lichess opening explorer
// (Masters database, no account needed): `positions`, how often each book move
// is played at every branch point of the openings data, and `lines`, the games
// in which each opening's last move was played.
// Run: npm run data:popularity   (about 1 request a second; ~50 minutes)
// Re-running resumes from the file, so an interrupted run loses nothing.
// Add --refresh to fetch everything again. It is needed after regenerating
// openings.json: counts for lines past the last branch resume by opening id.
import { readFile, writeFile } from 'node:fs/promises';
import { branchLineGames, branchPositions, explorerPosition, unfetchedLines } from '../src/lib/data/popularity.js';

const OUT = 'public/data/popularity.json';
const API = 'https://explorer.lichess.ovh/masters';
const refresh = process.argv.includes('--refresh');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const { openings } = JSON.parse(await readFile('public/data/openings.json', 'utf8'));
const branches = branchPositions(openings);
let data = { source: 'Lichess opening explorer, Masters database', updated: null, positions: {} };
if (!refresh) {
  try {
    data = JSON.parse(await readFile(OUT, 'utf8'));
  } catch {
    /* first run */
  }
}
data.lines ??= {};

async function save() {
  data.updated = new Date().toISOString().slice(0, 10);
  await writeFile(OUT, JSON.stringify(data));
}

/** The position after the moves in `key`, with the games of each move in `book`. */
async function explore(key, book) {
  const play = key ? `&play=${key.split(' ').join(',')}` : '';
  let res;
  for (;;) {
    res = await fetch(`${API}?moves=40&topGames=0${play}`, { headers: { Accept: 'application/json' } });
    if (res.status !== 429) break;
    console.log('rate limited, waiting a minute');
    await wait(60_000);
  }
  if (!res.ok) throw new Error(`${key || 'start'}: HTTP ${res.status}`);
  const position = explorerPosition(await res.json(), book);
  await wait(1100);
  return position;
}

/** Run `fetchOne` over `todo`, saving every 25 and at the end. */
async function fetchAll(todo, fetchOne) {
  let done = 0;
  for (const entry of todo) {
    await fetchOne(entry);
    if (++done % 25 === 0 || done === todo.length) {
      await save();
      console.log(`${done} / ${todo.length}`);
    }
  }
}

const todo = [...branches].filter(([key]) => refresh || !data.positions[key]);
console.log(`${branches.size} branch positions, ${todo.length} to fetch`);
await fetchAll(todo, async ([key, book]) => {
  data.positions[key] = await explore(key, book);
});

// Lines that end at a branch position are read from `positions`; the rest are fetched.
Object.assign(data.lines, branchLineGames(openings, data.positions));
const rest = [...unfetchedLines(openings, data.lines)];
console.log(`${openings.length} lines, ${rest.length} positions to fetch for them`);
await fetchAll(rest, async ([key, { book, lines }]) => {
  const { moves } = await explore(key, book);
  for (const o of lines) data.lines[o.id] = moves[o.uci.at(-1)] ?? 0;
});
await save();
