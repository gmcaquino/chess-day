import { describe, expect, it } from 'vitest';
import { mateSetFor } from './pool.js';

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
