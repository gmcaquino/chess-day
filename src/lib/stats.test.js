import { describe, it, expect } from 'vitest';
import { areaStats, lastTrainedArea, trainingSummary, weekChange, weekChangeText, yRange, nearestIndex } from './stats.js';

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

describe('nearestIndex', () => {
  it('picks the nearest point and clamps at both ends', () => {
    expect(nearestIndex(0, 100, 5)).toBe(0);
    expect(nearestIndex(37, 100, 5)).toBe(1);
    expect(nearestIndex(38, 100, 5)).toBe(2);
    expect(nearestIndex(-40, 100, 5)).toBe(0);
    expect(nearestIndex(140, 100, 5)).toBe(4);
    expect(nearestIndex(50, 100, 1)).toBe(0);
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

describe('trainingSummary', () => {
  const patterns = [{ theme: 'backRankMate' }, { theme: 'smotheredMate' }, { theme: 'anastasiaMate' }];
  const now = 1_000_000;

  it('describes an empty save', () => {
    expect(trainingSummary({}, patterns, now)).toEqual({
      openings: 'No saved openings yet',
      midgame: 'Review queue empty',
      checkmate: '0 of 3 mating patterns practised',
      tactics: '0 of 0 themes practised',
    });
  });

  it('counts saved openings, known lines, reviews due and patterns practised', () => {
    const save = {
      openings: { studyList: [1, 2, 3], progress: { 1: { perfectDrills: 2 }, 2: { perfectDrills: 0 }, 9: { perfectDrills: 1 } } },
      midgame: { reviews: [{ due: now - 1 }, { due: now + 1000 }] },
      checkmate: {
        patternsSeen: { backRankMate: { solved: 1, failed: 0 }, smotheredMate: { solved: 0, failed: 0 }, other: { solved: 4, failed: 0 } },
        reviews: [{ due: now - 5 }],
      },
    };
    expect(trainingSummary(save, patterns, now)).toEqual({
      openings: '3 saved openings · 1 known',
      midgame: '2 positions to review · 1 due today',
      checkmate: '1 of 3 mating patterns practised · 1 puzzle to review · 1 due today',
      tactics: '0 of 0 themes practised',
    });
  });

  it('counts tactic themes practised and tactic reviews', () => {
    const save = { tactics: { themesSeen: { fork: { solved: 2, failed: 1 }, pin: { solved: 0, failed: 0 } }, reviews: [{ due: now - 1 }, { due: now + 1 }] } };
    const s = trainingSummary(save, patterns, now, [{ theme: 'fork' }, { theme: 'pin' }, { theme: 'skewer' }]);
    expect(s.tactics).toBe('1 of 3 themes practised · 2 puzzles to review · 1 due today');
  });

  it('uses the singular for one', () => {
    const save = { openings: { studyList: [1] }, midgame: { reviews: [{ due: now }] } };
    const s = trainingSummary(save, [{ theme: 'x' }], now);
    expect(s.openings).toBe('1 saved opening · 0 known');
    expect(s.midgame).toBe('1 position to review · 1 due today');
    expect(s.checkmate).toBe('0 of 1 mating pattern practised');
  });
});

describe('lastTrainedArea', () => {
  it('is null before any result', () => {
    expect(lastTrainedArea({ openings: { history: [] }, midgame: {} })).toBe(null);
    expect(lastTrainedArea()).toBe(null);
  });
  it('picks the area with the latest result', () => {
    const ratings = {
      openings: { history: [{ t: 5 }] },
      midgame: { history: [{ t: 2 }, { t: 9 }] },
      checkmate: { history: [{ t: 7 }] },
    };
    expect(lastTrainedArea(ratings)).toBe('midgame');
  });
});

describe('weekChange', () => {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.UTC(2026, 11, 10);
  it('adds up rating changes from the last 7 days only', () => {
    const entry = { rating: 1530, history: [
      { t: now - 10 * day, r: 1500, d: 20 },
      { t: now - 6 * day, r: 1520, d: 20 },
      { t: now - 2 * day, r: 1508, d: -12 },
      { t: now - 1000, r: 1530, d: 22 },
    ] };
    expect(weekChange(entry, now)).toBe(30);
  });
  it('is null with no recent results', () => {
    expect(weekChange({ rating: 1200, history: [] }, now)).toBeNull();
    expect(weekChange({ rating: 1200 }, now)).toBeNull();
    expect(weekChange({ rating: 1200, history: [{ t: now - 8 * day, r: 1210, d: 10 }] }, now)).toBeNull();
  });
  it('formats gains, losses and no change', () => {
    expect(weekChangeText(34)).toBe('+34 this week');
    expect(weekChangeText(-12)).toBe('\u221212 this week');
    expect(weekChangeText(0)).toBe('\u00b10 this week');
    expect(weekChangeText(null)).toBe('');
  });
});

describe('trainingSummary with book and own lines', () => {
  const save = {
    openings: { studyList: [1], progress: { 'own:white:e2e4': { perfectDrills: 1 } } },
    repertoire: { white: { moves: { '': ['e2e4'] } } },
  };
  const byId = new Map([[1, { id: 1, family: 'Test', uci: ['d2d4'] }]]);

  it('says no number until the openings data is there, then the merged count', () => {
    expect(trainingSummary(save, [], 0).openings).toBe('Your saved openings');
    expect(trainingSummary(save, [], 0, [], byId).openings).toBe('2 saved openings · 1 known');
  });
});
