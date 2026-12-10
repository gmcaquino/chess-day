import { loadPuzzleBucket } from './data/puzzles.js';
import { bucketsNear, pickPuzzle } from './rating.js';

const cache = new Map();

/**
 * Load (and cache) one bucket. A bucket that fails to load (missing, or the
 * device is offline) gives an empty list and is retried next time.
 */
async function bucket(set, b) {
  const key = `${set}/${b}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      loadPuzzleBucket(set, b).catch(() => {
        cache.delete(key);
        return [];
      }),
    );
  }
  return cache.get(key);
}

/** All puzzles of a set in the buckets around a rating. */
export async function poolNear(set, rating) {
  const lists = await Promise.all(bucketsNear(rating).map((b) => bucket(set, b)));
  return lists.flat();
}

/**
 * Load puzzles near the rating and pick one the player has not seen.
 * `sets` is one set name or a list to try in order, so a set that cannot be
 * loaded (for example offline, before it was ever cached) falls back to the next.
 */
export async function nextPuzzle(sets, rating, seen) {
  for (const set of [sets].flat()) {
    const pool = await poolNear(set, rating);
    const puzzle = pickPuzzle(pool, rating, { seen });
    if (puzzle) return puzzle;
  }
  return null;
}

export const MATE_SETS = ['mate1', 'mate2', 'mate3', 'mate4'];

/**
 * Mate sets to draw from, best first: the chosen length (1-4) or, when
 * `length` is 0, mateSetFor's pick; then the other sets nearest in length.
 */
export function mateSetsFor(rating, rng = Math.random, length = 0) {
  const first = MATE_SETS[length - 1] ?? mateSetFor(rating, rng);
  const i = MATE_SETS.indexOf(first);
  return [first, ...MATE_SETS.filter((s) => s !== first).sort((a, b) => Math.abs(MATE_SETS.indexOf(a) - i) - Math.abs(MATE_SETS.indexOf(b) - i))];
}

/**
 * Which mate-length set to draw from for a Checkmate rating: short mates for
 * lower ratings, longer ones as the rating rises, with some mixing so the
 * step up is gradual.
 */
export function mateSetFor(rating, rng = Math.random) {
  const r = rng();
  if (rating < 1000) return 'mate1';
  if (rating < 1300) return r < 0.6 ? 'mate1' : 'mate2';
  if (rating < 1600) return r < 0.7 ? 'mate2' : 'mate3';
  if (rating < 1900) return r < 0.5 ? 'mate2' : 'mate3';
  if (rating < 2200) return r < 0.6 ? 'mate3' : 'mate4';
  return r < 0.3 ? 'mate3' : 'mate4';
}

/**
 * Tactic sets to draw from: the chosen theme's set only, or for 'mixed' every
 * theme in random order (so one that fails to load falls back to the next).
 */
export function tacticSetsFor(theme, themes, rng = Math.random) {
  if (theme !== 'mixed') return [`tactic-${theme}`];
  const sets = themes.map((t) => `tactic-${t.theme}`);
  for (let i = sets.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [sets[i], sets[j]] = [sets[j], sets[i]];
  }
  return sets;
}
