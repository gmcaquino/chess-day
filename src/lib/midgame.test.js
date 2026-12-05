import { describe, expect, it } from 'vitest';
import { brushFor, hintToRuleOut, hintedCredit, midgamePosition, tacticLabels } from './midgame.js';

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

describe('hintToRuleOut', () => {
  it('rules out the candidate that loses the most, never the best', () => {
    const cands = [
      { uci: 'a', best: false, loss: 80 },
      { uci: 'b', best: true, loss: 0 },
      { uci: 'c', best: false, loss: 300 },
    ];
    expect(hintToRuleOut(cands).uci).toBe('c');
    expect(hintToRuleOut([{ uci: 'b', best: true, loss: 0 }])).toBe(null);
  });
});

describe('hintedCredit', () => {
  it('caps credit at half after a hint', () => {
    expect(hintedCredit(1, true)).toBe(0.5);
    expect(hintedCredit(0.3, true)).toBe(0.3);
    expect(hintedCredit(1, false)).toBe(1);
  });
});

describe('tacticLabels', () => {
  it('keeps tactical themes in a fixed order and drops the rest', () => {
    expect(tacticLabels(['middlegame', 'short', 'pin', 'advantage', 'fork'])).toEqual(['Fork', 'Pin']);
  });
  it('is empty with no tactical theme', () => {
    expect(tacticLabels(['middlegame', 'long', 'crushing'])).toEqual([]);
    expect(tacticLabels()).toEqual([]);
  });
});
