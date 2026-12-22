import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { CHEESE_FAMILY, cheeseLines, mistakeLabel, trapNote } from './cheese.js';

describe('cheese openings', () => {
  const lines = cheeseLines();

  it('every line is legal and ends in checkmate by the trapping side', () => {
    expect(lines.length).toBe(7);
    for (const l of lines) {
      const c = new Chess();
      for (const m of l.san) c.move(m);
      expect(c.isCheckmate(), l.name).toBe(true);
      // The side to move is the one mated, so the trapper is the other one.
      expect(c.turn() === 'w' ? 'black' : 'white').toBe(l.side);
      expect(l.family).toBe(CHEESE_FAMILY);
      expect(l.uci).toHaveLength(l.san.length);
    }
  });

  it('marks a mistake made by the opponent, before the mate', () => {
    for (const l of lines) {
      const opponentPly = l.trap.mistake % 2 === (l.side === 'white' ? 1 : 0);
      expect(opponentPly, l.name).toBe(true);
      expect(l.trap.mistake).toBeLessThan(l.san.length - 1);
      expect(l.trap.ifNot.length).toBeGreaterThan(20);
    }
  });

  it('is sorted shortest first with unique ids', () => {
    const plies = lines.map((l) => l.san.length);
    expect(plies).toEqual([...plies].sort((a, b) => a - b));
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
    expect(lines[0].name).toBe("Fool's Mate");
    expect(lines[0].mateIn).toBe(2);
  });

  it('labels the mistake and notes it while learning', () => {
    const scholar = lines.find((l) => l.name === "Scholar's Mate");
    expect(mistakeLabel(scholar)).toBe('3...Nf6??');
    expect(mistakeLabel(lines[0])).toBe('2.g4??');
    expect(trapNote(scholar, 5)).toMatch(/mistake you're hoping for/);
    expect(trapNote(scholar, 6)).toBe('Checkmate!');
    expect(trapNote(scholar, 2)).toBeNull();
    expect(trapNote({ san: ['e4'] }, 0)).toBeNull();
  });
});
