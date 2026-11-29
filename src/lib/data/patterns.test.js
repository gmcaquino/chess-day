import { describe, expect, it } from 'vitest';
import { mateLength, patternsOf } from './patterns.js';
import { SETS, isMidgameCandidate } from '../../../scripts/puzzle-sets.mjs';

describe('mating patterns', () => {
  it('reads mate length', () => {
    expect(mateLength(['mate', 'mateIn2', 'short'])).toBe(2);
    expect(mateLength(['mate'])).toBe(5);
    expect(mateLength(['fork'])).toBeNull();
  });

  it('finds named patterns', () => {
    expect(patternsOf(['mate', 'mateIn1', 'backRankMate']).map((p) => p.name)).toEqual(['Back-rank mate']);
    expect(patternsOf(['fork'])).toEqual([]);
  });
});

describe('puzzle sets', () => {
  const p = (themes) => ({ themes, rating: 1500 });

  it('picks midgame candidates', () => {
    expect(isMidgameCandidate(p(['middlegame', 'advantage', 'fork']))).toBe(true);
    expect(isMidgameCandidate(p(['middlegame', 'mate', 'mateIn2']))).toBe(false);
    expect(isMidgameCandidate(p(['middlegame', 'equality']))).toBe(false);
    expect(isMidgameCandidate(p(['endgame', 'crushing']))).toBe(false);
  });

  it('routes mates by length and pattern', () => {
    const names = (themes) => SETS.filter((s) => s.test(p(themes))).map((s) => s.name);
    expect(names(['mate', 'mateIn1', 'smotheredMate'])).toEqual(['mate1', 'pattern-smotheredMate']);
    expect(names(['mate', 'mateIn5'])).toEqual(['mate4']);
  });
});
