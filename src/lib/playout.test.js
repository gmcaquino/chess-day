import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { STRENGTHS, gameEnd, outcomeFor, pgnFrom, resignResult, strengthFor, summary } from './playout.js';

describe('engine strength', () => {
  it('maps ids to growing skill and time, with a default', () => {
    for (let i = 1; i < STRENGTHS.length; i++) {
      expect(STRENGTHS[i].skill).toBeGreaterThan(STRENGTHS[i - 1].skill);
      expect(STRENGTHS[i].movetime).toBeGreaterThanOrEqual(STRENGTHS[i - 1].movetime);
    }
    expect(strengthFor('max').skill).toBe(20);
    expect(strengthFor('nope').id).toBe('1400');
    expect(STRENGTHS.every((s) => s.movetime <= 1000)).toBe(true);
  });
});

describe('game end', () => {
  it('detects mate, stalemate and material draws', () => {
    expect(gameEnd(new Chess())).toBeNull();
    const mate = new Chess();
    for (const m of ['f3', 'e5', 'g4', 'Qh4#']) mate.move(m);
    expect(gameEnd(mate)).toEqual({ result: '0-1', reason: 'checkmate' });
    expect(gameEnd(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ result: '1/2-1/2', reason: 'stalemate' });
    expect(gameEnd(new Chess('8/8/8/4k3/8/8/4K3/8 w - - 0 1'))).toEqual({ result: '1/2-1/2', reason: 'insufficient material' });
  });

  it('scores results and resignations for either side', () => {
    expect(resignResult('white')).toBe('0-1');
    expect(outcomeFor('0-1', 'black')).toBe('win');
    expect(outcomeFor('0-1', 'white')).toBe('loss');
    expect(outcomeFor('1/2-1/2', 'white')).toBe('draw');
  });

  it('says whether the advantage was converted', () => {
    expect(summary({ result: '1-0', color: 'white', startCp: 350 })).toBe('You converted the advantage and won.');
    expect(summary({ result: '1/2-1/2', reason: 'stalemate', color: 'white', startCp: 350 })).toMatch(/slipped/);
    expect(summary({ result: '*', color: 'white', startCp: 350, endCp: 400, stopped: true })).toBe('Stopped with the advantage kept.');
    expect(summary({ result: '0-1', color: 'white', startCp: 0, resigned: true })).toBe('You resigned.');
  });

  it('writes a PGN from a custom start', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
    const pgn = pgnFrom(fen, ['Ra8#'], '1-0', new Date('2026-12-10T12:00:00Z'));
    expect(pgn).toContain('[FEN "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1"]');
    expect(pgn).toContain('1. Ra8#');
    expect(pgn.trim().endsWith('1-0')).toBe(true);
  });
});
