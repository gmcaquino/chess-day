// Spaced-repetition reviews of the opening moves learned in Learn mode.
// Each learned move (keyed by its UCI path, see learn.js) has a schedule in
// save.openings.reviews: { [key]: { step, due } }. A move learned before it
// had a schedule starts at step 0, due one interval after it was learned.

const HOUR = 60 * 60 * 1000;

/** Review intervals in hours: 4 hours, 1 day, 3 days, 1 week, 2 weeks, 1 month, 3 months. */
export const MOVE_INTERVALS_H = [4, 24, 72, 168, 336, 720, 2160];

/** A move's schedule, filling in the first one for a move that has none yet. */
export function scheduleOf(key, learned = {}, reviews = {}) {
  if (reviews[key]) return reviews[key];
  if (!learned[key]) return null;
  return { step: 0, due: learned[key] + MOVE_INTERVALS_H[0] * HOUR };
}

/** Learned move keys that are due at `now`, earliest first. */
export function dueMoves(learned = {}, reviews = {}, now = Date.now()) {
  return Object.keys(learned)
    .map((k) => [k, scheduleOf(k, learned, reviews)])
    .filter(([, s]) => s && s.due <= now)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([k]) => k);
}

/** The next time a move falls due, or null with nothing learned. */
export function nextDue(learned = {}, reviews = {}) {
  let min = null;
  for (const k of Object.keys(learned)) {
    const s = scheduleOf(k, learned, reviews);
    if (s && (min === null || s.due < min)) min = s.due;
  }
  return min;
}

/** Update one move after a review: a right answer moves it up an interval, a miss starts it over. */
export function answerMove(reviews, key, correct, now = Date.now(), learned = {}) {
  const cur = scheduleOf(key, learned, reviews) ?? { step: 0, due: now };
  const step = correct ? Math.min(cur.step + 1, MOVE_INTERVALS_H.length - 1) : 0;
  reviews[key] = { step, due: now + MOVE_INTERVALS_H[step] * HOUR };
  return reviews[key];
}

/** The position to review for a key: { path (moves before it, UCI), move (UCI), side ('white' | 'black') }. */
export function reviewItem(key) {
  const moves = key.split(' ');
  const move = moves.pop();
  return { path: moves, move, side: moves.length % 2 === 0 ? 'white' : 'black' };
}

/** "in 3 hours", "in 2 days" or "now" until `t`. */
export function dueIn(t, now = Date.now()) {
  const h = (t - now) / HOUR;
  if (h <= 0) return 'now';
  if (h < 1) return 'in under an hour';
  if (h < 36) return `in ${Math.round(h)} hour${Math.round(h) === 1 ? '' : 's'}`;
  const d = Math.round(h / 24);
  return `in ${d} days`;
}

/** Home and Openings line: "3 moves due" or "All caught up · next in 4 hours" ('' with nothing learned). */
export function reviewLine(learned = {}, reviews = {}, now = Date.now()) {
  const due = dueMoves(learned, reviews, now).length;
  if (due) return `${due} move${due === 1 ? '' : 's'} due`;
  const next = nextDue(learned, reviews);
  return next === null ? '' : `All caught up · next ${dueIn(next, now)}`;
}
