// Rating maths for the three training areas.
//
// Each puzzle is treated as an opponent with the puzzle's own rating (the
// Lichess puzzle ratings, so player ratings live on that scale too).
// Update: classic Elo, with a K-factor that starts high so new players
// settle quickly, and a score between 0 and 1 so partial credit works
// (Midgame gives e.g. 0.5 for a decent but not best move).
import { bucketOf, BUCKET_SIZE, MIN_BUCKET, MAX_BUCKET } from './data/puzzles.js';

export const MIN_RATING = 400;
export const MAX_RATING = 3000;

/** Offsets from common official ratings to the Lichess puzzle scale (rough, mid-range). */
export const SEED_SOURCES = {
  lichess: { label: 'Lichess', offset: 0 },
  chesscom: { label: 'Chess.com', offset: 150 },
  fide: { label: 'FIDE', offset: 250 },
  uscf: { label: 'USCF', offset: 200 },
  other: { label: 'Other / not sure', offset: 100 },
};

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Starting area rating from an official rating. Skipped -> default 1200. */
export function seedRating(elo, source = 'other') {
  if (!Number.isFinite(elo) || elo <= 0) return 1200;
  const offset = SEED_SOURCES[source]?.offset ?? SEED_SOURCES.other.offset;
  return Math.round(clamp(elo + offset, MIN_RATING, MAX_RATING));
}

/** Probability the player solves a puzzle of `puzzleRating`. */
export function expectedScore(rating, puzzleRating) {
  return 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
}

/** K-factor by experience: fast at first, steadier later. */
export function kFactor(games) {
  if (games < 10) return 40;
  if (games < 30) return 24;
  return 16;
}

/**
 * New rating after one puzzle.
 * score: 1 = solved/best move, 0 = failed, anything between = partial credit.
 * Returns { rating, delta }.
 */
export function updateRating(rating, games, puzzleRating, score) {
  const s = clamp(score, 0, 1);
  const delta = Math.round(kFactor(games) * (s - expectedScore(rating, puzzleRating)));
  const next = clamp(rating + delta, MIN_RATING, MAX_RATING);
  return { rating: next, delta: next - rating };
}

/**
 * Apply a result to an area entry from the save ({ rating, games, history }).
 * Keeps the last 50 results for charts. Returns a new entry and the delta.
 */
export function applyResult(entry, puzzleRating, score, now = Date.now()) {
  const { rating, delta } = updateRating(entry.rating, entry.games, puzzleRating, score);
  const history = [...(entry.history || []), { t: now, r: rating, d: delta }].slice(-50);
  return { entry: { ...entry, rating, games: entry.games + 1, history }, delta };
}

/**
 * Rating buckets worth loading for a player: their own and one either side,
 * so there is always a spread of puzzles near their rating.
 */
export function bucketsNear(rating) {
  const b = bucketOf(rating);
  return [b - BUCKET_SIZE, b, b + BUCKET_SIZE].filter((x) => x >= MIN_BUCKET && x <= MAX_BUCKET);
}

/**
 * Choose the next puzzle near the player's rating.
 * - aims slightly above the rating on average (target = rating + 25, jittered by up to +-100)
 *   so the expected success rate is a little under 50-60%, which keeps it challenging
 * - skips puzzles in `seen` (a Set or object of ids) unless nothing else is left
 * - picks randomly among the 5 closest to the target so sessions do not repeat
 * pool: [{ id, rating, ... }]
 */
export function pickPuzzle(pool, rating, { seen = new Set(), rng = Math.random } = {}) {
  if (!pool.length) return null;
  const has = (id) => (seen instanceof Set ? seen.has(id) : Boolean(seen[id]));
  const fresh = pool.filter((p) => !has(p.id));
  const candidates = fresh.length ? fresh : pool;
  const target = rating + 25 + (rng() * 200 - 100);
  const closest = [...candidates].sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, 5);
  return closest[Math.floor(rng() * closest.length)];
}
