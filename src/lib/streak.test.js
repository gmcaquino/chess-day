import { describe, it, expect } from 'vitest';
import { dayKey, goalProgress, logActivity, trainingStreak } from './streak.js';
import { defaultSave } from './storage.js';
import { recordResult } from './results.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

describe('training streak', () => {
  it('is zero for a new player', () => {
    expect(trainingStreak(defaultSave(), at(2026, 12, 3))).toEqual({ streak: 0, today: 0 });
  });

  it('counts consecutive days and results today', () => {
    const s = defaultSave();
    logActivity(s, at(2026, 12, 1));
    logActivity(s, at(2026, 12, 2));
    logActivity(s, at(2026, 12, 3, 8));
    logActivity(s, at(2026, 12, 3, 9));
    expect(trainingStreak(s, at(2026, 12, 3, 22))).toEqual({ streak: 3, today: 2 });
  });

  it('keeps yesterday’s streak until today ends, then breaks on a gap', () => {
    const s = defaultSave();
    logActivity(s, at(2026, 12, 1));
    logActivity(s, at(2026, 12, 2));
    expect(trainingStreak(s, at(2026, 12, 3, 7))).toEqual({ streak: 2, today: 0 });
    expect(trainingStreak(s, at(2026, 12, 4, 7)).streak).toBe(0);
  });

  it('uses rating history from saves made before the log existed', () => {
    const s = defaultSave();
    delete s.activity;
    s.ratings.midgame.history = [{ t: at(2026, 12, 2), r: 1210, d: 10 }, { t: at(2026, 12, 3), r: 1220, d: 10 }];
    expect(trainingStreak(s, at(2026, 12, 3, 20))).toEqual({ streak: 2, today: 1 });
  });

  it('is logged by every recorded result', () => {
    const s = defaultSave();
    recordResult(s, 'checkmate', { id: 'p1', rating: 1200 }, 1, at(2026, 12, 3));
    expect(s.activity[dayKey(at(2026, 12, 3))]).toBe(1);
  });
});

describe('goalProgress', () => {
  it('is null when the goal is off', () => {
    expect(goalProgress(3, 0)).toBe(null);
    expect(goalProgress(3, undefined)).toBe(null);
  });
  it('reports progress towards the goal', () => {
    expect(goalProgress(4, 10)).toEqual({ goal: 10, done: 4, pct: 40, reached: false });
    expect(goalProgress(0, 5)).toEqual({ goal: 5, done: 0, pct: 0, reached: false });
  });
  it('caps the bar at 100% once reached', () => {
    expect(goalProgress(10, 10)).toEqual({ goal: 10, done: 10, pct: 100, reached: true });
    expect(goalProgress(25, 20).pct).toBe(100);
  });
});
