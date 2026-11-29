// Shared by the build script (Node) and the app: shapes of the puzzle data.
//
// Lichess puzzle CSV columns:
//   PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
// FEN is the position BEFORE the opponent's last move; Moves[0] is that move,
// the rest is the solution the player must find.

export const BUCKET_SIZE = 100;
export const MIN_BUCKET = 400;
export const MAX_BUCKET = 2900;

/** Parse one CSV line (the puzzle CSV has no quoted commas). */
export function parseCsvLine(line) {
  const c = line.split(',');
  if (c.length < 8 || c[0] === 'PuzzleId') return null;
  return {
    id: c[0],
    fen: c[1],
    moves: c[2],
    rating: +c[3],
    deviation: +c[4],
    popularity: +c[5],
    plays: +c[6],
    themes: c[7] ? c[7].split(' ') : [],
  };
}

/** Puzzles reliable enough to rate players against. */
export function isGoodQuality(p) {
  return p.deviation <= 90 && p.popularity >= 85 && p.plays >= 300;
}

/** Rating bucket (lower bound) for a rating, clamped to the supported range. */
export function bucketOf(rating) {
  const b = Math.floor(rating / BUCKET_SIZE) * BUCKET_SIZE;
  return Math.min(MAX_BUCKET, Math.max(MIN_BUCKET, b));
}

/** Compact on-disk row: [id, fen, moves, rating, themes]. */
export function toRow(p) {
  return [p.id, p.fen, p.moves, p.rating, p.themes.join(' ')];
}

/** Expand a compact row back into an object. */
export function fromRow([id, fen, moves, rating, themes]) {
  return { id, fen, moves: moves.split(' '), rating, themes: themes ? themes.split(' ') : [] };
}

/**
 * Collect puzzles into sets and rating buckets, keeping at most `cap` per bucket.
 * `sets` is a list of { name, test(puzzle), cap? } (a set's own cap wins). A puzzle can land in several sets.
 * Returns a collector with add(puzzle) and result() -> { [set]: { [bucket]: rows[] } }.
 */
export function createCollector(sets, cap) {
  const out = Object.fromEntries(sets.map((s) => [s.name, {}]));
  return {
    add(p) {
      for (const s of sets) {
        if (!s.test(p)) continue;
        const b = bucketOf(p.rating);
        const arr = (out[s.name][b] ||= []);
        if (arr.length < (s.cap ?? cap)) arr.push(toRow(p));
      }
    },
    result: () => out,
  };
}

/** Load one bucket in the browser. */
export async function loadPuzzleBucket(set, bucket, fetchImpl = fetch) {
  const res = await fetchImpl(`/data/puzzles/${set}/${bucket}.json`);
  if (!res.ok) throw new Error(`puzzles ${set}/${bucket}: HTTP ${res.status}`);
  return (await res.json()).map(fromRow);
}

/** Load the puzzle index (sets, buckets and counts) in the browser. */
export async function loadPuzzleIndex(fetchImpl = fetch) {
  const res = await fetchImpl('/data/puzzles/index.json');
  if (!res.ok) throw new Error(`puzzle index: HTTP ${res.status}`);
  return res.json();
}
