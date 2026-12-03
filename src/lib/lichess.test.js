import { describe, it, expect } from 'vitest';
import { analysisUrl } from './lichess.js';

describe('analysisUrl', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  it('puts the FEN in the path with underscores for spaces', () => {
    expect(analysisUrl(fen, 'white')).toBe(
      'https://lichess.org/analysis/standard/r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R_w_KQkq_-_2_3?color=white',
    );
  });
  it('flips the board for black and defaults to white', () => {
    expect(analysisUrl(fen, 'black')).toMatch(/\?color=black$/);
    expect(analysisUrl(fen)).toMatch(/\?color=white$/);
    expect(analysisUrl(fen, 'nonsense')).toMatch(/\?color=white$/);
  });
});
