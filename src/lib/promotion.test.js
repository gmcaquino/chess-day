import { describe, expect, it } from 'vitest';
import { needsPromotion } from './promotion.js';

describe('needsPromotion', () => {
  const fen = '8/P6k/8/8/8/8/6Kp/8 w - - 0 1';
  it('detects a white pawn reaching the last rank', () => {
    expect(needsPromotion(fen, 'a7', 'a8')).toBe(true);
  });
  it('ignores ordinary moves and other pieces', () => {
    expect(needsPromotion(fen, 'g2', 'g3')).toBe(false);
    expect(needsPromotion('8/8/8/8/8/8/P6k/6K1 w - - 0 1', 'a2', 'a3')).toBe(false);
  });
  it('detects a black promotion and rejects illegal ones', () => {
    const b = '8/8/8/8/8/7k/1p6/6K1 b - - 0 1';
    expect(needsPromotion(b, 'b2', 'b1')).toBe(true);
    expect(needsPromotion(b, 'b2', 'c1')).toBe(false);
  });
});
