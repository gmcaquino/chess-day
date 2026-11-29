import { loadPuzzleBucket } from './data/puzzles.js';
import { bucketsNear, pickPuzzle } from './rating.js';

const cache = new Map();

/** Load (and cache) one bucket; missing buckets give an empty list. */
async function bucket(set, b) {
  const key = `${set}/${b}`;
  if (!cache.has(key)) cache.set(key, loadPuzzleBucket(set, b).catch(() => []));
  return cache.get(key);
}

/** All puzzles of a set in the buckets around a rating. */
export async function poolNear(set, rating) {
  const lists = await Promise.all(bucketsNear(rating).map((b) => bucket(set, b)));
  return lists.flat();
}

/** Load puzzles near the rating from `set` and pick one the player has not seen. */
export async function nextPuzzle(set, rating, seen) {
  const pool = await poolNear(set, rating);
  return pickPuzzle(pool, rating, { seen });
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
