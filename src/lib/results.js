import { applyResult } from './rating.js';
import { logActivity } from './streak.js';

/**
 * Record a finished puzzle on a save draft: moves that area's rating and
 * remembers the puzzle as seen. score is 0..1 (partial credit allowed).
 * Returns { before, after, delta } for showing the change to the player.
 */
export function recordResult(save, area, puzzle, score, now = Date.now()) {
  const before = save.ratings[area].rating;
  const { entry, delta } = applyResult(save.ratings[area], puzzle.rating, score, now);
  save.ratings[area] = entry;
  save.solved[puzzle.id] = now;
  pruneSeen(save.solved);
  logActivity(save, now);
  return { before, after: entry.rating, delta };
}

/** Keep the seen-puzzle list bounded (newest 2,000) so the save stays small. */
export function pruneSeen(seen, max = 2000) {
  const ids = Object.keys(seen);
  if (ids.length <= max) return;
  ids.sort((a, b) => seen[a] - seen[b]);
  for (const id of ids.slice(0, ids.length - max)) delete seen[id];
}
