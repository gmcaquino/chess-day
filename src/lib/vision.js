// Board vision trainer: find a named square, or name a highlighted one,
// as many as you can in 30 seconds. Pure helpers for tests.

export const DURATION = 30; // seconds
export const MODES = { find: 'Find the square', name: 'Name the square' };
export const ORIENTATIONS = { white: 'White', black: 'Black', random: 'Random' };

const FILES = 'abcdefgh';
export const SQUARES = [...FILES].flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}`));

/** A random square, never the same as `previous`. */
export function nextSquare(rng = Math.random, previous = null) {
  let sq;
  do sq = SQUARES[Math.floor(rng() * 64)];
  while (sq === previous);
  return sq;
}

/** Four answer choices including `square`, shuffled; distractors share a file or rank when possible. */
export function choices(square, rng = Math.random) {
  const near = SQUARES.filter((s) => s !== square && (s[0] === square[0] || s[1] === square[1]));
  const pool = [...near];
  const out = [square];
  while (out.length < 4 && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Square under row/column of the drawn board (0 = top-left) for an orientation. */
export function squareAt(row, col, orientation) {
  return orientation === 'black' ? `${FILES[7 - col]}${row + 1}` : `${FILES[col]}${8 - row}`;
}

/** Is a square light? */
export const isLight = (sq) => (FILES.indexOf(sq[0]) + +sq[1]) % 2 === 0;

/** Score a run: { correct, wrong, accuracy (0-100) }. */
export function scoreRun(answers) {
  const correct = answers.filter((a) => a.ok).length;
  const wrong = answers.length - correct;
  return { correct, wrong, accuracy: answers.length ? Math.round((100 * correct) / answers.length) : 0 };
}

/** Personal bests key: mode and orientation played ('random' counts as its own). */
export const bestKey = (mode, orientation) => `${mode}:${orientation}`;

/**
 * Store a finished run in save.vision.best; returns { best, isNew }.
 * Only correct answers count, so guessing fast does not pay.
 */
export function recordRun(save, mode, orientation, correct) {
  const v = (save.vision ??= { best: {}, runs: 0 });
  v.best ??= {};
  v.runs = (v.runs ?? 0) + 1;
  const k = bestKey(mode, orientation);
  const prev = v.best[k] ?? 0;
  const isNew = correct > prev;
  if (isNew) v.best[k] = correct;
  return { best: Math.max(prev, correct), isNew };
}
