// Builds public/data/popularity.json: how often each book move is played at
// every branch point of the openings data, from the free Lichess opening
// explorer (Masters database, no account needed).
// Run: npm run data:popularity   (about 1 request a second; ~25 minutes)
// Re-running resumes from the file, so an interrupted run loses nothing.
// Add --refresh to fetch every position again.
import { readFile, writeFile } from 'node:fs/promises';
import { branchPositions } from '../src/lib/data/popularity.js';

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

const todo = [...branches.entries()].filter(([key]) => refresh || !data.positions[key]);
console.log(`${branches.size} branch positions, ${todo.length} to fetch`);
let done = 0;
for (const [key, book] of todo) {
  const play = key ? `&play=${key.split(' ').join(',')}` : '';
  let res;
  for (;;) {
    res = await fetch(`${API}?moves=40&topGames=0${play}`, { headers: { Accept: 'application/json' } });
    if (res.status !== 429) break;
    console.log('rate limited, waiting a minute');
    await wait(60_000);
  }
  if (!res.ok) throw new Error(`${key || 'start'}: HTTP ${res.status}`);
  const j = await res.json();
  const games = (m) => m.white + m.draws + m.black;
  const moves = {};
  for (const m of j.moves ?? []) if (book.has(m.uci) || book.has(castleAlias(m.uci))) moves[book.has(m.uci) ? m.uci : castleAlias(m.uci)] = games(m);
  data.positions[key] = { total: games(j), moves };
  if (++done % 25 === 0 || done === todo.length) {
    data.updated = new Date().toISOString().slice(0, 10);
    await writeFile(OUT, JSON.stringify(data));
    console.log(`${done} / ${todo.length}`);
  }
  await wait(1100);
}
data.updated = new Date().toISOString().slice(0, 10);
await writeFile(OUT, JSON.stringify(data));

// The explorer writes castling as king-takes-rook (e1h1); the openings data as e1g1.
function castleAlias(uci) {
  return { e1h1: 'e1g1', e1a1: 'e1c1', e8h8: 'e8g8', e8a8: 'e8c8' }[uci] ?? uci;
}
