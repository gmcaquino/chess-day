import { describe, expect, it } from 'vitest';
import { MODES, answerRun, bestText, clockText, isOver, newRun, personalBests, recordRun, runRating, skipPuzzle, timeLeft } from './rush.js';

const P = (id) => ({ id });

describe('difficulty steps', () => {
  it('Streak rises with each puzzle solved', () => {
    const run = newRun('streak', 0);
    expect(runRating(run)).toBe(MODES.streak.start);
    answerRun(run, P('a'), true, 0);
    answerRun(run, P('b'), true, 0);
    expect(runRating(run)).toBe(MODES.streak.start + 2 * MODES.streak.step);
  });

  it('Rush rises with each puzzle played, misses included', () => {
    const run = newRun('rush', 0);
    answerRun(run, P('a'), true, 1);
    answerRun(run, P('b'), false, 2);
    expect(runRating(run)).toBe(MODES.rush.start + 2 * MODES.rush.step);
  });

  it('never goes past the top of the puzzle range', () => {
    const run = newRun('streak', 0);
    run.solved = 1000;
    expect(runRating(run)).toBe(2900);
  });
});

describe('strikes and scoring', () => {
  it('Streak ends on the first wrong move and scores the puzzles solved', () => {
    const run = newRun('streak', 0);
    answerRun(run, P('a'), true, 0);
    answerRun(run, P('b'), false, 0);
    expect(run.over).toBe(true);
    expect(run.solved).toBe(1);
    expect(run.missed.map((p) => p.id)).toEqual(['b']);
    answerRun(run, P('c'), true, 0);
    expect(run.solved).toBe(1);
  });

  it('Streak has one skip per run, Rush none', () => {
    const streak = newRun('streak', 0);
    expect(skipPuzzle(streak)).toBe(true);
    expect(skipPuzzle(streak)).toBe(false);
    expect(skipPuzzle(newRun('rush', 0))).toBe(false);
  });

  it('Rush allows two strikes and ends on the third', () => {
    const run = newRun('rush', 0);
    answerRun(run, P('a'), false, 1);
    answerRun(run, P('b'), false, 2);
    expect(run.over).toBe(false);
    answerRun(run, P('c'), true, 3);
    answerRun(run, P('d'), false, 4);
    expect(run.over).toBe(true);
    expect(run.strikes).toBe(3);
    expect(run.solved).toBe(1);
  });

  it('Rush ends when the 3-minute clock runs out, and a late answer does not count', () => {
    const run = newRun('rush', 1000);
    expect(timeLeft(run, 1000)).toBe(180000);
    expect(isOver(run, 180999)).toBe(false);
    expect(isOver(run, 181000)).toBe(true);
    answerRun(run, P('a'), true, 200000);
    expect(run.solved).toBe(0);
    expect(run.over).toBe(true);
    expect(timeLeft(newRun('streak', 0), 1e12)).toBe(Infinity);
  });

  it('formats the clock', () => {
    expect(clockText(180000)).toBe('3:00');
    expect(clockText(65000)).toBe('1:05');
    expect(clockText(400)).toBe('0:01');
    expect(clockText(0)).toBe('0:00');
  });
});

describe('personal bests', () => {
  const now = new Date(2026, 11, 10, 12).getTime();
  const DAY = 86400000;

  it('splits bests into today, this week and all time', () => {
    const state = { runs: { rush: [{ score: 30, t: now - 20 * DAY }, { score: 12, t: now - 3 * DAY }, { score: 8, t: now - 1000 }] }, best: { rush: 30 } };
    expect(personalBests(state, 'rush', now)).toEqual({ today: 8, week: 12, allTime: 30 });
    expect(personalBests({}, 'streak', now)).toEqual({ today: 0, week: 0, allTime: 0 });
  });

  it('records a run and says which bests it beat', () => {
    const state = {};
    expect(recordRun(state, 'streak', 5, now - 3 * DAY)).toEqual({ allTime: true, week: true, today: true });
    expect(recordRun(state, 'streak', 3, now)).toEqual({ allTime: false, week: false, today: true });
    expect(recordRun(state, 'streak', 0, now)).toEqual({ allTime: false, week: false, today: false });
    expect(state.best.streak).toBe(5);
    expect(state.runs.streak).toHaveLength(3);
    expect(bestText({ allTime: true, week: true, today: true })).toBe('New personal best!');
    expect(bestText({ allTime: false, week: false, today: true })).toBe('Best today!');
    expect(bestText({ allTime: false, week: false, today: false })).toBe('');
  });

  it('keeps the all-time best when old runs are trimmed', () => {
    const state = {};
    recordRun(state, 'rush', 40, now - 10 * DAY);
    for (let i = 0; i < 210; i++) recordRun(state, 'rush', 1, now);
    expect(state.runs.rush).toHaveLength(200);
    expect(personalBests(state, 'rush', now).allTime).toBe(40);
  });
});
