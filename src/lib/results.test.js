import { describe, expect, it } from 'vitest';
import { pruneSeen, recordResult } from './results.js';
import { defaultSave } from './storage.js';

describe('recordResult', () => {
  it('moves only that area and marks the puzzle seen', () => {
    const s = defaultSave();
    const r = recordResult(s, 'checkmate', { id: 'abc', rating: 1200 }, 1, 5);
    expect(r).toEqual({ before: 1200, after: 1220, delta: 20 });
    expect(s.ratings.checkmate.games).toBe(1);
    expect(s.ratings.midgame.games).toBe(0);
    expect(s.solved.abc).toBe(5);
  });

  it('handles misses and partial credit', () => {
    const s = defaultSave();
    expect(recordResult(s, 'midgame', { id: 'a', rating: 1200 }, 0).delta).toBe(-20);
    expect(recordResult(s, 'midgame', { id: 'b', rating: 1180 }, 0.5).delta).toBe(0);
  });
});

describe('pruneSeen', () => {
  it('keeps the newest entries', () => {
    const seen = { a: 1, b: 3, c: 2 };
    pruneSeen(seen, 2);
    expect(Object.keys(seen).sort()).toEqual(['b', 'c']);
  });
});
