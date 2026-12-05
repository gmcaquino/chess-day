import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { describeMaterial, explainCandidate, linePositions, material, numberLine, playLine } from './explain.js';

describe('material', () => {
  it('counts from one side', () => {
    expect(material(new Chess(), 'w')).toBe(0);
    expect(material(new Chess('4k3/8/8/8/8/8/8/3QK3 w - - 0 1'), 'b')).toBe(-9);
  });
});

describe('describeMaterial', () => {
  it('names swings', () => {
    expect(describeMaterial(3, ['n'])).toBe('a knight');
    expect(describeMaterial(2, ['r', 'b'])).toBe('the exchange');
    expect(describeMaterial(1)).toBe('a pawn');
    expect(describeMaterial(-5)).toBe('a rook');
  });
});

describe('numberLine', () => {
  it('numbers from either side', () => {
    expect(numberLine('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ['e4', 'e5', 'Nf3'])).toBe('1. e4 e5 2. Nf3');
    expect(numberLine('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', ['e5', 'Nf3'])).toBe('1... e5 2. Nf3');
  });
});

describe('explainCandidate', () => {
  // White queen takes an undefended knight.
  const fen = '4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1';

  it('spots won material', () => {
    const e = explainCandidate(fen, { uci: 'd1d5', san: 'Qxd5', score: { cp: 1200 }, pv: ['d1d5', 'e8e7'], loss: 0, best: true });
    expect(e.summary).toBe('Wins a knight.');
    expect(e.evaluation).toBe('+12.00');
    expect(e.line).toBe('1. Qxd5 Ke7');
  });

  it('compares weaker moves with the best', () => {
    const e = explainCandidate(fen, { uci: 'e1e2', san: 'Ke2', score: { cp: 0 }, pv: ['e1e2', 'd5c3', 'e2d3', 'c3d1'], loss: 1200, best: false });
    expect(e.summary).toContain('Loses the queen.');
    expect(e.summary).toContain('Far worse than the best move.');
  });

  it('reports mates', () => {
    expect(explainCandidate(fen, { uci: 'd1d5', score: { mate: 3 }, pv: ['d1d5'], loss: 0, best: true }).summary).toBe('Forces mate in 3.');
    expect(explainCandidate(fen, { uci: 'e1f1', score: { mate: -2 }, pv: ['e1f1'], loss: 500, best: false }).summary).toBe('Allows mate in 2.');
  });

  it('replays lines safely', () => {
    expect(playLine(fen, ['d1d5', 'zzzz']).san).toEqual(['Qxd5']);
  });
});

describe('linePositions', () => {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  it('lists the start and each position along the line', () => {
    const steps = linePositions(start, ['e2e4', 'e7e5', 'g1f3']);
    expect(steps).toHaveLength(4);
    expect(steps[0]).toEqual({ fen: start, lastMove: undefined, san: null });
    expect(steps.map((s) => s.san)).toEqual([null, 'e4', 'e5', 'Nf3']);
    expect(steps[3].lastMove).toEqual(['g1', 'f3']);
  });
  it('stops at the limit or at an illegal move', () => {
    expect(linePositions(start, ['e2e4', 'e7e5', 'g1f3'], 2)).toHaveLength(3);
    expect(linePositions(start, ['e2e4', 'e2e4'])).toHaveLength(2);
  });
});
