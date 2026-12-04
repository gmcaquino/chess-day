import { describe, expect, it } from 'vitest';
import { PuzzleSession, solutionText } from './puzzle.js';

// Real Lichess puzzle 00sHx (mate in 2).
const mateIn2 = {
  id: '00sHx',
  fen: 'q3k1nr/1pp1nQpp/3p4/1P2p3/4P3/B1PP1b2/B5PP/5K2 b k - 0 17',
  moves: ['e8d7', 'a2e6', 'd7d8', 'f7f8'],
  rating: 1760,
};

describe('PuzzleSession', () => {
  it('plays the setup move and gives the player the other side', () => {
    const s = new PuzzleSession(mateIn2);
    expect(s.color).toBe('white');
    expect(s.lastMove).toEqual(['e8', 'd7']);
    expect(s.playerMoves).toBe(2);
  });

  it('accepts the solution and plays replies', () => {
    const s = new PuzzleSession(mateIn2);
    const a = s.tryMove('a2', 'e6');
    expect(a.result).toBe('correct');
    expect(a.reply.from + a.reply.to).toBe('d7d8');
    expect(s.tryMove('f7', 'f8').result).toBe('solved');
    expect(s.done).toBe(true);
  });

  it('rejects wrong moves and counts mistakes', () => {
    const s = new PuzzleSession(mateIn2);
    expect(s.tryMove('f7', 'g8').result).toBe('wrong');
    expect(s.mistakes).toBe(1);
    expect(s.tryMove('a2', 'e6').result).toBe('correct'); // board was restored
  });

  it('reports illegal moves without penalty', () => {
    const s = new PuzzleSession(mateIn2);
    expect(s.tryMove('a3', 'a8').result).toBe('illegal');
    expect(s.mistakes).toBe(0);
  });

  it('accepts an alternative checkmate', () => {
    // After Kd8-e8, the listed mate is Ra8#, but Rh8# mates too.
    const puzzle = { fen: '3k4/8/4K3/8/8/8/8/R6R b - - 0 1', moves: ['d8e8', 'a1a8'] };
    expect(new PuzzleSession(puzzle).tryMove('h1', 'h8').result).toBe('solved');
    expect(new PuzzleSession(puzzle).tryMove('a1', 'a7').result).toBe('wrong');
  });

  it('gives hints and reveals the rest', () => {
    const s = new PuzzleSession(mateIn2);
    expect(s.hint()).toEqual(['a2', 'e6']);
    expect(s.revealAll()).toHaveLength(3);
    expect(s.done).toBe(true);
  });
});

describe('PuzzleSession promotion', () => {
  const under = { id: 'u', fen: '8/P6k/8/8/8/8/8/K7 b - - 0 1', moves: ['h7h6', 'a7a8n'], rating: 1500, themes: [] };
  it('accepts the chosen underpromotion', () => {
    expect(new PuzzleSession(under).tryMove('a7', 'a8', 'n').result).toBe('solved');
  });
  it('marks a different promotion piece as wrong', () => {
    expect(new PuzzleSession(under).tryMove('a7', 'a8', 'q').result).toBe('wrong');
  });
});

describe('solutionText', () => {
  it('numbers a White solution after the setup move', () => {
    // Black plays ...a6, then White mates on the back rank.
    const puzzle = { fen: '6k1/p4ppp/8/8/8/8/5PPP/3R2K1 b - - 0 30', moves: ['a7a6', 'd1d8'] };
    expect(solutionText(puzzle)).toBe('31. Rd8#');
  });
  it('uses "..." when Black moves first and continues the numbering', () => {
    const puzzle = { fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 30', moves: ['g1f1', 'd8d1', 'f1e2', 'd1d2', 'e2e3'] };
    expect(solutionText(puzzle)).toBe('30... Rd1+ 31. Ke2 Rd2+ 32. Ke3');
  });
});
