import { describe, expect, it } from 'vitest';
import { href, parseHash } from './router.js';

describe('parseHash', () => {
  it('maps known routes', () => {
    expect(parseHash('#/openings')).toBe('openings');
    expect(parseHash('#/midgame')).toBe('midgame');
    expect(parseHash('#/Checkmate')).toBe('checkmate');
  });

  it('ignores sub-paths and queries', () => {
    expect(parseHash('#/openings/italian')).toBe('openings');
    expect(parseHash('#/midgame?id=1')).toBe('midgame');
  });

  it('falls back to home', () => {
    expect(parseHash('')).toBe('home');
    expect(parseHash('#/')).toBe('home');
    expect(parseHash('#/nope')).toBe('home');
  });
});

describe('href', () => {
  it('round-trips', () => {
    for (const r of ['home', 'openings', 'midgame', 'checkmate']) {
      expect(parseHash(href(r))).toBe(r);
    }
  });
});
