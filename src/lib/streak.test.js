import { describe, it, expect } from 'vitest';
import { dayKey, goalProgress, logActivity, longestStreak, recentDays, recentSummary, streakText, trainingStreak } from './streak.js';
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

describe('recentDays', () => {
  const now = new Date(2026, 11, 4, 9, 0).getTime();
  const save = { activity: { '2026-12-04': 3, '2026-12-02': 5, '2026-11-20': 9 } };
  it('lists the last n days oldest first, ending today', () => {
    const list = recentDays(save, 14, now);
    expect(list).toHaveLength(14);
    expect(list[0].key).toBe('2026-11-21');
    expect(list.at(-1)).toMatchObject({ key: '2026-12-04', count: 3 });
    expect(list.at(-3).count).toBe(5);
    expect(list.at(-1).label).toBe('Fri 4 Dec');
  });
  it('summarises results and active days', () => {
    expect(recentSummary(recentDays(save, 14, now))).toBe('8 results · trained on 2 of 14 days');
    expect(recentSummary(recentDays({}, 14, now))).toBe('0 results · trained on 0 of 14 days');
  });
});

describe('longestStreak', () => {
  const save = (activity) => ({ ratings: {}, activity });
  it('is 0 with no activity', () => {
    expect(longestStreak(save({}))).toBe(0);
  });
  it('finds the longest run across gaps and month ends', () => {
    expect(longestStreak(save({ '2026-11-28': 2, '2026-11-29': 1, '2026-11-30': 4, '2026-12-01': 1, '2026-12-03': 5, '2026-12-04': 1 }))).toBe(4);
  });
  it('crosses a year end and ignores zero days', () => {
    expect(longestStreak(save({ '2025-12-31': 1, '2026-01-01': 1, '2026-01-02': 0, '2026-01-03': 1 }))).toBe(2);
  });
});

describe('streakText', () => {
  it('reads current and longest', () => {
    expect(streakText(3, 9)).toBe('Streak 3 days · longest 9 days');
    expect(streakText(0, 1)).toBe('Streak 0 days · longest 1 day');
    expect(streakText(2, 0)).toBe('');
  });
});
