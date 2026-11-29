import { describe, expect, it } from 'vitest';
import { brushFor, midgamePosition } from './midgame.js';

describe('midgamePosition', () => {
  it('applies the setup move and returns the best reply', () => {
    const p = midgamePosition({
      fen: 'q3k1nr/1pp1nQpp/3p4/1P2p3/4P3/B1PP1b2/B5PP/5K2 b k - 0 17',
      moves: ['e8d7', 'a2e6', 'd7d8', 'f7f8'],
    });
    expect(p.color).toBe('white');
    expect(p.lastMove).toEqual(['e8', 'd7']);
    expect(p.best).toBe('a2e6');
  });
});

describe('brushFor', () => {
  it('colours candidates by quality', () => {
    expect(brushFor({ best: true, credit: 1 })).toBe('green');
    expect(brushFor({ best: false, credit: 0.6 })).toBe('yellow');
    expect(brushFor({ best: false, credit: 0.1 })).toBe('red');
  });
});
