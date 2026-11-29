import { describe, expect, it } from 'vitest';
import { collectLines, formatScore, parseBestMove, parseInfo, scoreToCp } from './uci.js';

describe('uci', () => {
  it('parses info lines', () => {
    const i = parseInfo('info depth 12 seldepth 18 multipv 2 score cp -34 nodes 1000 nps 5 time 3 pv e7e5 g1f3');
    expect(i).toEqual({ depth: 12, multipv: 2, score: { cp: -34 }, pv: ['e7e5', 'g1f3'] });
    expect(parseInfo('info depth 5 score mate 3 pv h5f7').score).toEqual({ mate: 3 });
    expect(parseInfo('info depth 5 score cp 10 lowerbound pv e2e4').bound).toBe('lowerbound');
    expect(parseInfo('info string NNUE evaluation enabled')).toBeNull();
  });

  it('parses bestmove', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toBe('e2e4');
    expect(parseBestMove('bestmove (none)')).toBeNull();
    expect(parseBestMove('readyok')).toBeNull();
  });

  it('orders scores with mates on top', () => {
    const s = [{ cp: 900 }, { mate: 2 }, { mate: -1 }, { mate: 5 }, { cp: -50 }].map(scoreToCp);
    expect([...s].sort((a, b) => b - a)).toEqual([scoreToCp({ mate: 2 }), scoreToCp({ mate: 5 }), 900, -50, scoreToCp({ mate: -1 })]);
  });

  it('formats scores', () => {
    expect(formatScore({ cp: 34 })).toBe('+0.34');
    expect(formatScore({ cp: -120 })).toBe('-1.20');
    expect(formatScore({ mate: 3 })).toBe('M3');
    expect(formatScore({ mate: -2 })).toBe('-M2');
  });

  it('keeps the deepest line per multipv', () => {
    const lines = collectLines([
      { depth: 5, multipv: 1, score: { cp: 1 }, pv: ['a'] },
      { depth: 5, multipv: 2, score: { cp: 0 }, pv: ['b'] },
      { depth: 6, multipv: 1, score: { cp: 3 }, pv: ['c'] },
      { depth: 7, multipv: 1, score: { cp: 9 }, pv: ['d'], bound: 'upperbound' },
    ]);
    expect(lines.map((l) => l.pv[0])).toEqual(['c', 'b']);
  });
});
