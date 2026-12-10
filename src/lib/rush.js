// Puzzle Streak and Puzzle Rush: unrated runs of rising puzzles, independent of the UI.
//
// Streak: no clock, one wrong move ends the run, one skip per run.
// Rush: a 3-minute clock, three wrong moves end the run.
// Score is the number of puzzles solved. Personal bests live in save.rush.

export const MODES = {
  streak: { label: 'Streak', start: 600, step: 75, strikes: 1, skips: 1, ms: null },
  rush: { label: 'Rush', start: 600, step: 60, strikes: 3, skips: 0, ms: 3 * 60 * 1000 },
};
export const MAX_RUN_RATING = 2900;
const DAY = 24 * 60 * 60 * 1000;
const KEEP_RUNS = 200;

/** A fresh run. */
export function newRun(mode, now = Date.now()) {
  const m = MODES[mode];
  return { mode, solved: 0, strikes: 0, skipsLeft: m.skips, played: 0, missed: [], startedAt: now, endsAt: m.ms ? now + m.ms : null, over: false };
}

/**
 * Rating to pick the next puzzle near. Streak rises with each puzzle solved,
 * Rush with each puzzle played (so misses still move it on).
 */
export function runRating(run) {
  const m = MODES[run.mode];
  const level = run.mode === 'streak' ? run.solved : run.played;
  return Math.min(MAX_RUN_RATING, m.start + level * m.step);
}

/** Milliseconds left on the clock (Infinity without one). It keeps running in the background. */
export function timeLeft(run, now = Date.now()) {
  return run.endsAt === null ? Infinity : Math.max(0, run.endsAt - now);
}

/** Whether the run has ended (out of strikes, or out of time). */
export function isOver(run, now = Date.now()) {
  return run.over || timeLeft(run, now) === 0;
}

/** Record a finished puzzle. Returns the run (changed in place). */
export function answerRun(run, puzzle, solved, now = Date.now()) {
  if (isOver(run, now)) {
    run.over = true;
    return run;
  }
  run.played++;
  if (solved) run.solved++;
  else {
    run.strikes++;
    run.missed.push(puzzle);
    if (run.strikes >= MODES[run.mode].strikes) run.over = true;
  }
  if (timeLeft(run, now) === 0) run.over = true;
  return run;
}

/** Use the run's skip, if it has one left. Returns true when the skip was used. */
export function skipPuzzle(run) {
  if (run.over || run.skipsLeft <= 0) return false;
  run.skipsLeft--;
  return true;
}

/** "2:05" for a clock. */
export function clockText(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Start of the local day and of the last 7 days, for bests. */
function startOfDay(now) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Personal bests for a mode from the saved runs: { today, week, allTime }
 * (0 when there is none). `state` is save.rush: { runs: { [mode]: [{ score, t }] }, best: { [mode]: n } }.
 */
export function personalBests(state, mode, now = Date.now()) {
  const runs = state?.runs?.[mode] ?? [];
  const today = startOfDay(now);
  const week = today - 6 * DAY;
  const max = (list) => list.reduce((a, r) => Math.max(a, r.score), 0);
  return {
    today: max(runs.filter((r) => r.t >= today)),
    week: max(runs.filter((r) => r.t >= week)),
    allTime: Math.max(state?.best?.[mode] ?? 0, max(runs)),
  };
}

/**
 * Save a finished run's score. Returns which bests it beat:
 * { allTime, week, today } as booleans (a score of 0 beats nothing).
 */
export function recordRun(state, mode, score, now = Date.now()) {
  const before = personalBests(state, mode, now);
  state.runs ??= {};
  state.best ??= {};
  const runs = (state.runs[mode] ??= []);
  runs.push({ score, t: now });
  if (runs.length > KEEP_RUNS) runs.splice(0, runs.length - KEEP_RUNS);
  state.best[mode] = Math.max(state.best[mode] ?? 0, score);
  return { allTime: score > before.allTime, week: score > before.week, today: score > before.today };
}

/** The headline for a new best, or '' when the run beat nothing. */
export function bestText(beat) {
  if (beat.allTime) return 'New personal best!';
  if (beat.week) return 'Best this week!';
  if (beat.today) return 'Best today!';
  return '';
}
