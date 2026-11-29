import { describe, expect, it } from 'vitest';
import { creditFromLoss, gradeCandidates, pickDistractors, generateCandidates } from './candidates.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const line = (uci, cp, multipv = 1) => ({ pv: [uci, 'e7e5'], score: { cp }, depth: 10, multipv });
const fixed = () => 0;

describe('creditFromLoss', () => {
  it('scales partial credit with the loss', () => {
    expect(creditFromLoss(0)).toBe(1);
    expect(creditFromLoss(20)).toBe(1);
    expect(creditFromLoss(40)).toBe(0.8);
    expect(creditFromLoss(200)).toBe(0.5);
    expect(creditFromLoss(500)).toBe(0);
  });
});

describe('pickDistractors', () => {
  it('picks one close and one tempting move, skipping near-equal ones', () => {
    const lines = [line('e2e4', 40), line('d2d4', 35), line('g1f3', -20), line('b1c3', -50), line('f2f3', -200)];
    expect(pickDistractors(START, 'e2e4', lines, fixed)).toEqual(['g1f3', 'f2f3']);
  });

  it('falls back to legal moves when the engine gives too few lines', () => {
    const d = pickDistractors(START, 'e2e4', [line('e2e4', 40)], fixed);
    expect(d).toHaveLength(2);
    expect(d).not.toContain('e2e4');
  });
});

describe('gradeCandidates', () => {
  it('marks the best move and gives partial credit to the others', () => {
    const graded = gradeCandidates(START, ['e2e4', 'g1f3', 'f2f3'], [line('e2e4', 40), line('g1f3', 0, 2), line('f2f3', -160, 3)], fixed);
    const byUci = Object.fromEntries(graded.map((c) => [c.uci, c]));
    expect(byUci.e2e4).toMatchObject({ san: 'e4', best: true, credit: 1, loss: 0 });
    expect(byUci.g1f3).toMatchObject({ san: 'Nf3', loss: 40, credit: 0.8 });
    expect(byUci.f2f3).toMatchObject({ san: 'f3', loss: 200, credit: 0.5 });
  });
});

describe('generateCandidates', () => {
  it('runs a scan then a graded search with the three moves', async () => {
    const calls = [];
    const engine = {
      analyse: async (fen, opts) => {
        calls.push(opts);
        if (opts.multiPv) return { lines: [line('e2e4', 40), line('g1f3', -20), line('f2f3', -200)] };
        return { lines: opts.searchMoves.map((m, i) => line(m, 40 - i * 100, i + 1)) };
      },
    };
    const c = await generateCandidates(engine, START, 'e2e4', { rng: fixed });
    expect(calls[1].searchMoves).toEqual(['e2e4', 'g1f3', 'f2f3']);
    expect(c.filter((x) => x.best).map((x) => x.uci)).toEqual(['e2e4']);
  });
});
