// Builds public/data/openings.json from the Lichess openings dataset (CC0).
// Source: https://github.com/lichess-org/chess-openings
// Run: npm run data:openings
import { writeFile, mkdir } from 'node:fs/promises';
import { Chess } from 'chess.js';
import { parseOpeningsTsv, buildOpenings } from '../src/lib/data/openings.js';

const BASE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master';
const FILES = ['a', 'b', 'c', 'd', 'e'];

const rows = [];
for (const f of FILES) {
  const res = await fetch(`${BASE}/${f}.tsv`);
  if (!res.ok) throw new Error(`${f}.tsv: HTTP ${res.status}`);
  rows.push(...parseOpeningsTsv(await res.text()));
}

const data = buildOpenings(rows, Chess);
await mkdir('public/data', { recursive: true });
await writeFile('public/data/openings.json', JSON.stringify(data));
console.log(`openings: ${data.openings.length} lines in ${data.families.length} families`);
