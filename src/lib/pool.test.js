import { describe, expect, it } from 'vitest';
import { mateSetFor, tacticSetsFor } from './pool.js';

describe('mateSetFor', () => {
  it('gives short mates to lower ratings and longer ones higher up', () => {
    expect(mateSetFor(800, () => 0.9)).toBe('mate1');
    expect(mateSetFor(1200, () => 0.1)).toBe('mate1');
    expect(mateSetFor(1200, () => 0.9)).toBe('mate2');
    expect(mateSetFor(1500, () => 0.1)).toBe('mate2');
    expect(mateSetFor(2000, () => 0.9)).toBe('mate4');
    expect(mateSetFor(2500, () => 0.1)).toBe('mate3');
  });
});

import { mateSetsFor } from './pool.js';
describe('mateSetsFor', () => {
  it('puts the chosen set first, then the nearest lengths', () => {
    expect(mateSetsFor(800)).toEqual(['mate1', 'mate2', 'mate3', 'mate4']);
    expect(mateSetsFor(1400, () => 0.9)).toEqual(['mate3', 'mate2', 'mate4', 'mate1']);
  });
});

describe('mateSetsFor with a chosen length', () => {
  it('puts the chosen length first, then the nearest lengths', () => {
    expect(mateSetsFor(800, () => 0.5, 3)).toEqual(['mate3', 'mate2', 'mate4', 'mate1']);
    expect(mateSetsFor(2400, () => 0.9, 1)).toEqual(['mate1', 'mate2', 'mate3', 'mate4']);
  });
  it('falls back to the rating pick for 0 or an unknown length', () => {
    expect(mateSetsFor(800, () => 0.5, 0)[0]).toBe('mate1');
    expect(mateSetsFor(800, () => 0.5, 9)[0]).toBe('mate1');
  });
});

describe('tacticSetsFor', () => {
  const themes = [{ theme: 'fork' }, { theme: 'pin' }, { theme: 'skewer' }];
  it('draws only from the chosen theme', () => {
    expect(tacticSetsFor('pin', themes)).toEqual(['tactic-pin']);
  });
  it('mixes every theme for Mixed, in random order', () => {
    const sets = tacticSetsFor('mixed', themes, () => 0);
    expect(sets).toHaveLength(3);
    expect([...sets].sort()).toEqual(['tactic-fork', 'tactic-pin', 'tactic-skewer']);
    expect(sets).not.toEqual(['tactic-fork', 'tactic-pin', 'tactic-skewer']);
  });
});
