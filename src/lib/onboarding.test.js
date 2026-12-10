import { describe, expect, it } from 'vitest';
import { completeOnboarding } from './onboarding.js';
import { defaultSave } from './storage.js';

describe('onboarding', () => {
  it('seeds every area from the official rating', () => {
    const s = completeOnboarding(defaultSave(), 1500, 'fide');
    expect(s.onboarded).toBe(true);
    expect(s.seedElo).toBe(1500);
    expect(s.seedSource).toBe('fide');
    expect(Object.values(s.ratings).map((r) => r.rating)).toEqual([1750, 1750, 1750, 1750]);
  });

  it('uses the default when skipped', () => {
    const s = completeOnboarding(defaultSave(), null, 'lichess');
    expect(s.seedElo).toBeNull();
    expect(s.ratings.midgame.rating).toBe(1200);
  });

  it('never overwrites an area already played', () => {
    const s = defaultSave();
    s.ratings.checkmate = { rating: 1900, games: 12, history: [] };
    completeOnboarding(s, 1000, 'lichess');
    expect(s.ratings.checkmate.rating).toBe(1900);
    expect(s.ratings.openings.rating).toBe(1000);
  });
});
