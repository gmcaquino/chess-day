import { describe, it, expect } from 'vitest';
import { areaStats, yRange } from './stats.js';

describe('areaStats', () => {
  it('handles an area with no results', () => {
    const s = areaStats({ rating: 1200, games: 0, history: [] });
    expect(s).toMatchObject({ rating: 1200, games: 0, successRate: null, best: 1200, streak: 0, points: [] });
  });

  it('summarises recent results', () => {
    const history = [
      { t: 1, r: 1210, d: 10 },
      { t: 2, r: 1195, d: -15 },
      { t: 3, r: 1205, d: 10 },
      { t: 4, r: 1214, d: 9 },
    ];
    const s = areaStats({ rating: 1214, games: 60, history });
    expect(s.games).toBe(60);
    expect(s.successRate).toBe(75);
    expect(s.best).toBe(1214);
    expect(s.streak).toBe(2);
    expect(s.points.map((p) => p.r)).toEqual([1200, 1210, 1195, 1205, 1214]);
  });
});

describe('yRange', () => {
  it('pads a flat line to a readable range', () => {
    const [lo, hi] = yRange([1200, 1200]);
    expect(hi - lo).toBeGreaterThanOrEqual(100);
    expect(lo).toBeLessThan(1200);
    expect(hi).toBeGreaterThan(1200);
  });
  it('covers all values', () => {
    const [lo, hi] = yRange([1130, 1310]);
    expect(lo).toBeLessThanOrEqual(1130);
    expect(hi).toBeGreaterThanOrEqual(1310);
    expect(((hi - lo) / 2) % 25).toBe(0);
  });
});
