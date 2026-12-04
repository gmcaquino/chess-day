// Spaced-repetition queue for missed Midgame positions and Checkmate puzzles.
//
// A position enters the queue when the player picks anything but the best
// move, and comes back after 1 day. Each correct review pushes it further
// out (1 -> 3 -> 7 days); after a correct answer at the 7-day step it is
// retired. A miss sends it back to 1 day.
import { toRow, fromRow } from './data/puzzles.js';

export const DAY = 24 * 60 * 60 * 1000;
export const INTERVALS = [1, 3, 7]; // days

/** Add (or reset) a missed position. queue: [{ id, row, step, due, misses }] */
export function addMiss(queue, puzzle, now = Date.now()) {
  const existing = queue.find((r) => r.id === puzzle.id);
  if (existing) {
    existing.step = 0;
    existing.due = now + INTERVALS[0] * DAY;
    existing.misses++;
    return queue;
  }
  queue.push({ id: puzzle.id, row: toRow({ ...puzzle, moves: puzzle.moves.join(' ') }), step: 0, due: now + INTERVALS[0] * DAY, misses: 1 });
  return queue;
}

/** Record a review answer. Returns the queue (item removed once retired). */
export function review(queue, id, correct, now = Date.now()) {
  const i = queue.findIndex((r) => r.id === id);
  if (i < 0) return queue;
  const item = queue[i];
  if (!correct) {
    item.step = 0;
    item.misses++;
    item.due = now + INTERVALS[0] * DAY;
    return queue;
  }
  if (item.step >= INTERVALS.length - 1) {
    queue.splice(i, 1);
    return queue;
  }
  item.step++;
  item.due = now + INTERVALS[item.step] * DAY;
  return queue;
}

/** Items due now, oldest first. */
export function dueReviews(queue, now = Date.now()) {
  return queue.filter((r) => r.due <= now).sort((a, b) => a.due - b.due);
}

/** The puzzle object for a queue item. */
export function reviewPuzzle(item) {
  return fromRow(item.row);
}
