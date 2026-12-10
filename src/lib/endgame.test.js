import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { HOLD, checkGoal, endgameSummary, recordEndgame } from './endgame.js';
import { ENDGAMES, LEVELS } from './data/endgames.js';

const win = { goal: 'win' };
const convert = { goal: 'win', convert: true };
const draw = { goal: 'draw' };

describe('endgame data', () => {
  it('has legal positions with known levels and unique ids', () => {
    expect(ENDGAMES.length).toBeGreaterThanOrEqual(16);
    expect(new Set(ENDGAMES.map((e) => e.id)).size).toBe(ENDGAMES.length);
    for (const e of ENDGAMES) {
      const c = new Chess(e.fen);
      expect(c.isGameOver()).toBe(false);
      expect(LEVELS.some((l) => l.id === e.level)).toBe(true);
      expect(['win', 'draw']).toContain(e.goal);
      expect(e.text.length).toBeGreaterThan(40);
    }
  });
});

describe('goal detection', () => {
  it('a win goal succeeds on mate and fails on a draw or a lost edge', () => {
    expect(checkGoal(win, { chess: new Chess('R3k3/8/4K3/8/8/8/8/8 b - - 0 1'), color: 'white' }).status).toBe('success');
    expect(checkGoal(win, { chess: new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'), color: 'white' })).toEqual({ status: 'fail', reason: 'Only a draw (stalemate).' });
    expect(checkGoal(win, { chess: new Chess(), color: 'white', playerCp: 500 })).toBeNull();
    expect(checkGoal(win, { chess: new Chess(), color: 'white', playerCp: 10 }).status).toBe('fail');
  });

  it('a convert goal succeeds after promoting with a winning eval', () => {
    expect(checkGoal(convert, { chess: new Chess(), color: 'white', playerCp: 900, promoted: true }).status).toBe('success');
    expect(checkGoal(convert, { chess: new Chess(), color: 'white', playerCp: 900, promoted: false })).toBeNull();
    expect(checkGoal(convert, { chess: new Chess(), color: 'white', playerCp: 100, promoted: true })).toBeNull();
  });

  it('a draw goal succeeds on a draw or after holding, and fails when the engine wins', () => {
    expect(checkGoal(draw, { chess: new Chess('8/8/8/4k3/8/8/4K3/8 w - - 0 1'), color: 'black' }).status).toBe('success');
    expect(checkGoal(draw, { chess: new Chess(), color: 'black', playerCp: -50, playerMoves: HOLD }).status).toBe('success');
    expect(checkGoal(draw, { chess: new Chess(), color: 'black', playerCp: -50, playerMoves: 3 })).toBeNull();
    expect(checkGoal(draw, { chess: new Chess(), color: 'black', playerCp: -800, playerMoves: 3 }).status).toBe('fail');
    expect(checkGoal({ goal: 'draw', hold: 5 }, { chess: new Chess(), color: 'black', playerMoves: 5 }).status).toBe('success');
    // Being mated fails any goal.
    const mated = new Chess();
    for (const m of ['f3', 'e5', 'g4', 'Qh4#']) mated.move(m);
    expect(checkGoal(draw, { chess: mated, color: 'white' }).status).toBe('fail');
  });

  it('records attempts and sums up mastery', () => {
    const save = {};
    recordEndgame(save, 'kqk', false, 1);
    recordEndgame(save, 'kqk', true, 2);
    recordEndgame(save, 'krk', false, 3);
    expect(save.endgames.kqk).toEqual({ tries: 2, wins: 1, last: 2 });
    expect(endgameSummary(save, ENDGAMES)).toEqual({ mastered: 1, tried: 2, total: ENDGAMES.length });
  });
});
