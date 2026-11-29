import { describe, expect, it } from 'vitest';
import { Chess, legalDests, toColor } from './chess.js';

describe('legalDests', () => {
  it('lists the 20 opening moves', () => {
    const dests = legalDests(new Chess());
    const total = [...dests.values()].reduce((n, d) => n + d.length, 0);
    expect(total).toBe(20);
    expect(dests.get('g1').sort()).toEqual(['f3', 'h3']);
  });

  it('tracks the side to move', () => {
    const chess = new Chess();
    expect(toColor(chess)).toBe('white');
    chess.move('e4');
    expect(toColor(chess)).toBe('black');
  });
});
