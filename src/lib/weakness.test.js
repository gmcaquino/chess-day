import { describe, it, expect } from 'vitest';
import { suggestPattern, successScore } from './weakness.js';

const P = [{ theme: 'a' }, { theme: 'b' }, { theme: 'c' }];

describe('suggestPattern', () => {
  it('starts with the first pattern for a new player', () => {
    expect(suggestPattern(P, {})).toEqual({ pattern: P[0], reason: 'new' });
  });
  it('picks the weakest missed pattern', () => {
    const seen = { a: { solved: 5, failed: 1 }, b: { solved: 1, failed: 3 }, c: { solved: 0, failed: 1 } };
    expect(suggestPattern(P, seen).pattern.theme).toBe('b');
  });
  it('suggests an unpractised pattern when nothing was missed', () => {
    expect(suggestPattern(P, { a: { solved: 2, failed: 0 } })).toEqual({ pattern: P[1], reason: 'new' });
  });
  it('returns null when every pattern is practised without misses', () => {
    expect(suggestPattern(P, { a: { solved: 1, failed: 0 }, b: { solved: 1, failed: 0 }, c: { solved: 3, failed: 0 } })).toBeNull();
  });
  it('smooths small samples', () => {
    expect(successScore({ solved: 0, failed: 1 })).toBeGreaterThan(successScore({ solved: 0, failed: 5 }));
  });
});
