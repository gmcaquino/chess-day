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
    const e = explainCandidate(fen, { uci: 'e1e2', san: 'Ke2', score: { cp: -900 }, pv: ['e1e2', 'd5c3', 'e2d3', 'c3d1'], loss: 1200, best: false });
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

describe('explainCandidate material phrase', () => {
  // Quiet moves, then queens come off at ply 6 and the rook recaptures at ply 7.
  const trade = '3q2k1/5ppp/8/8/8/8/5PPP/R2Q2K1 w - - 0 1';
  const cut = ['h2h3', 'h7h6', 'g2g3', 'g7g6', 'g1g2', 'd8d1'];
  const explain = (fen, pv, cp, more = {}) =>
    explainCandidate(fen, { uci: pv[0], score: { cp }, pv, loss: 0, best: true, ...more }).summary;

  it('plays on past ply 6 until a queen exchange is complete', () => {
    const e = explainCandidate(trade, { uci: 'h2h3', score: { cp: -131 }, pv: [...cut, 'a1d1'], loss: 150, best: false });
    expect(e.summary).not.toContain('Loses the queen.');
    expect(e.summary).toBe('Leaves you slightly worse. About 1.5 pawns worse than the best move.');
    expect(e.line).toBe('1. h3 h6 2. g3 g6 3. Kg2 Qxd1');
  });

  it('counts no material when the line stops before the recapture', () => {
    expect(explain(trade, cut, -131)).toBe('Leaves you slightly worse.');
  });

  // The white queen is left to be taken by the knight.
  const fen = '4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1';
  const hang = ['e1e2', 'd5c3', 'e2d3', 'c3d1'];

  it('does not say a winning best move loses material', () => {
    expect(explain(fen, hang, 645)).toBe('Keeps a clear advantage.');
  });

  it('says a real loss on a bad move', () => {
    expect(explain(fen, hang, -900, { loss: 1500, best: false })).toBe('Loses the queen. Far worse than the best move.');
  });

  it('says a real win on a best or decent move', () => {
    expect(explain(fen, ['d1d5', 'e8e7'], 300)).toBe('Wins a knight.');
    expect(explain(fen, ['d1d5', 'e8e7'], 300, { loss: 80, best: false })).toContain('Wins a knight.');
  });

  it('does not praise a mistake that grabs material', () => {
    const pawn = '4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1';
    expect(explain(pawn, ['d1d5', 'e8e7'], 0, { loss: 470, best: false })).toBe('Roughly level. About 4.7 pawns worse than the best move.');
  });

  it('treats a loss above 200 as a mistake', () => {
    expect(explain(fen, ['d1d5', 'e8e7'], 0, { loss: 200, best: false })).toContain('Wins a knight.');
    expect(explain(fen, ['d1d5', 'e8e7'], 0, { loss: 201, best: false })).not.toContain('Wins');
  });

  it('switches between win and loss phrases at -50', () => {
    expect(explain(fen, ['d1d5', 'e8e7'], -49)).toBe('Wins a knight.');
    expect(explain(fen, ['d1d5', 'e8e7'], -50)).toBe('Leaves you slightly worse.');
    expect(explain(fen, hang, -50)).toBe('Loses the queen.');
    expect(explain(fen, hang, -49)).toBe('Roughly level.');
  });

  // Two quiet moves each, so the fifth and sixth plies decide where the line is cut.
  const quiet = ['h2h3', 'h7h6', 'g2g3', 'g7g6'];

  it('counts a recapture at ply 7', () => {
    const rookTrade = '3r2k1/5ppp/8/8/8/8/5PPP/R2Q2K1 w - - 0 1';
    const pv = [...quiet, 'g1g2', 'd8d1', 'a1d1'];
    expect(explain(rookTrade, pv, -400, { loss: 450, best: false })).toBe(
      'Loses 4 points of material. About 4.5 pawns worse than the best move.',
    );
  });

  it('plays on past a check at ply 6', () => {
    const check = '3r2k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1';
    expect(explain(check, [...quiet, 'f2f3', 'd8d1', 'b1d1'], 500)).toBe('Wins a rook.');
  });

  // Black's a-pawn promotes at ply 6 and the white rook can take the new queen.
  const promotion = '6k1/5ppp/8/8/8/8/p4PPP/1R4K1 w - - 0 1';
  const promote = [...quiet, 'f2f3', 'a2a1q'];

  it('plays on past a promotion at ply 6', () => {
    expect(explain(promotion, [...promote, 'b1a1'], 500)).toBe('Wins a pawn.');
  });

  it('counts no material when the line ends on a promotion that can be taken back', () => {
    expect(explain(promotion, promote, -100)).toBe('Leaves you slightly worse.');
  });

  it('copes with a missing score', () => {
    const c = { uci: 'd1d5', score: null, pv: ['d1d5', 'e8e7'], loss: 470, best: false };
    expect(explainCandidate(fen, c).summary).toBe('About 4.7 pawns worse than the best move.');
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
