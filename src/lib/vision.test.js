import { describe, expect, it } from 'vitest';
import { SQUARES, choices, isLight, nextSquare, recordRun, scoreRun, squareAt } from './vision.js';

const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

describe('board vision', () => {
  it('maps drawn rows and columns to squares for both orientations', () => {
    expect(squareAt(0, 0, 'white')).toBe('a8');
    expect(squareAt(7, 7, 'white')).toBe('h1');
    expect(squareAt(0, 0, 'black')).toBe('h1');
    expect(squareAt(7, 0, 'black')).toBe('h8');
    expect(SQUARES).toHaveLength(64);
    expect(isLight('a1')).toBe(false);
    expect(isLight('h1')).toBe(true);
  });

  it('never repeats the previous square', () => {
    expect(nextSquare(seq(0, 0, 0.5), 'a1')).not.toBe('a1');
  });

  it('offers four distinct choices including the answer, near it', () => {
    for (const sq of ['a1', 'e4', 'h8']) {
      const c = choices(sq);
      expect(c).toHaveLength(4);
      expect(new Set(c).size).toBe(4);
      expect(c).toContain(sq);
      expect(c.every((s) => s[0] === sq[0] || s[1] === sq[1])).toBe(true);
    }
  });

  it('scores runs and keeps personal bests per mode and orientation', () => {
    expect(scoreRun([{ ok: true }, { ok: false }, { ok: true }, { ok: true }])).toEqual({ correct: 3, wrong: 1, accuracy: 75 });
    expect(scoreRun([])).toEqual({ correct: 0, wrong: 0, accuracy: 0 });
    const save = {};
    expect(recordRun(save, 'find', 'white', 12)).toEqual({ best: 12, isNew: true });
    expect(recordRun(save, 'find', 'white', 9)).toEqual({ best: 12, isNew: false });
    expect(recordRun(save, 'find', 'black', 5).isNew).toBe(true);
    expect(save.vision).toEqual({ best: { 'find:white': 12, 'find:black': 5 }, runs: 3 });
  });
});
