// Builds public/data/puzzles/ from the Lichess puzzle database (CC0).
// Source: https://database.lichess.org/#puzzles
// Run: npm run data:puzzles            (downloads ~300 MB, streams it, keeps a small sample)
//      npm run data:puzzles -- --input lichess_db_puzzle.csv.zst
import { createReadStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { Decompress } from 'fzstd';
import { createCollector, isGoodQuality, parseCsvLine } from '../src/lib/data/puzzles.js';
import { CAP, SETS } from './puzzle-sets.mjs';

const URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst';
const OUT = 'public/data/puzzles';

const i = process.argv.indexOf('--input');
const input = i > 0
  ? createReadStream(process.argv[i + 1])
  : Readable.fromWeb((await fetch(URL)).body);

const collector = createCollector(SETS, CAP);
const decoder = new TextDecoder();
let rest = '';
let total = 0;
let kept = 0;

const zstd = new Decompress((chunk) => {
  const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
  rest = lines.pop();
  for (const line of lines) {
    const p = parseCsvLine(line);
    if (!p) continue;
    total++;
    if (!isGoodQuality(p)) continue;
    kept++;
    collector.add(p);
  }
});

for await (const chunk of input) zstd.push(chunk);
zstd.push(new Uint8Array(0), true);

const result = collector.result();
await rm(OUT, { recursive: true, force: true });
const index = { source: 'Lichess puzzle database (CC0)', bucketSize: 100, sets: {} };
for (const [set, buckets] of Object.entries(result)) {
  await mkdir(`${OUT}/${set}`, { recursive: true });
  index.sets[set] = {};
  for (const [bucket, rows] of Object.entries(buckets)) {
    await writeFile(`${OUT}/${set}/${bucket}.json`, JSON.stringify(rows));
    index.sets[set][bucket] = rows.length;
  }
}
await writeFile(`${OUT}/index.json`, JSON.stringify(index, null, 1));
console.log(`read ${total} puzzles, ${kept} passed quality filter`);
for (const [set, b] of Object.entries(index.sets)) {
  const n = Object.values(b).reduce((a, x) => a + x, 0);
  console.log(`  ${set}: ${n} puzzles in ${Object.keys(b).length} buckets`);
}
