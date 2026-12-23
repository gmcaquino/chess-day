import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { CHEESE_FAMILY, cheeseLines, defendLines, mistakeLabel, trapNote } from './cheese.js';
import { LineDrill } from '../drill.js';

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

// Can the side to move force mate within `n` of its own moves?
function mateWithin(chess, n) {
  if (n <= 0) return false;
  return chess.moves().some((m) => {
    chess.move(m);
    const mates =
      chess.isCheckmate() ||
      (n > 1 &&
        !chess.isDraw() &&
        chess.moves().every((r) => {
          chess.move(r);
          const still = mateWithin(chess, n - 1);
          chess.undo();
          return still;
        }));
    chess.undo();
    return mates;
  });
}

const after = (sans) => {
  const c = new Chess();
  for (const s of sans) c.move(s);
  return c;
};

describe('defend it', () => {
  const springs = cheeseLines();
  const lines = defendLines();
  const springOf = (d) => springs.find((s) => s.id === d.id - 10000);

  it('gives every trap a line for the trapped side that ends on the safe move, not the blunder', () => {
    expect(lines.length).toBe(springs.length);
    for (const d of lines) {
      const s = springOf(d);
      expect(d.name).toBe(s.name);
      expect(d.side).not.toBe(s.side);
      expect(d.san).toHaveLength(s.trap.mistake + 1);
      expect(d.san.slice(0, -1)).toEqual(s.san.slice(0, s.trap.mistake));
      expect(d.defend.blunder).toBe(s.san[s.trap.mistake]);
      expect(d.san.at(-1)).not.toBe(d.defend.blunder);
      expect(d.defend.accept).not.toContain(d.defend.blunder);
      expect(d.uci).toHaveLength(d.san.length);
      expect(trapNote(d, d.san.length - 1)).toBe(d.defend.idea);
      expect(trapNote(d, 0)).toBeNull();
    }
  });

  it('allows no mate in 2 after the safe move or an accepted one', () => {
    for (const d of lines) {
      for (const move of [d.san.at(-1), ...d.defend.accept]) {
        const c = after([...d.san.slice(0, -1), move]);
        expect(mateWithin(c, Math.min(2, springOf(d).mateIn)), `${d.name} ${move}`).toBe(false);
      }
    }
  }, 60000);

  it('the blunder does allow a forced mate where the trap is one', () => {
    for (const name of ["Fool's", "Scholar's", "Legal's", 'Kieninger']) {
      const d = lines.find((l) => l.name.startsWith(name));
      expect(mateWithin(after([...d.san.slice(0, -1), d.defend.blunder]), 2), name).toBe(true);
    }
  });

  it('drills the safe move: the blunder is a mistake, an accepted move is taken back without one', () => {
    const scholar = lines.find((l) => l.name === "Scholar's Mate");
    const drill = new LineDrill(scholar, scholar.side);
    drill.autoPlay();
    drill.tryMove('e7', 'e5');
    drill.autoPlay();
    drill.tryMove('b8', 'c6');
    drill.autoPlay();
    const also = drill.tryMove('d8', 'e7');
    expect(also.result).toBe('also');
    expect(also.note).toBe('3...Qe7 is also safe; the move to learn is 3...g6.');
    expect(drill.mistakes).toEqual([]);
    expect(drill.tryMove('g8', 'f6')).toMatchObject({ result: 'wrong', expected: 'g6' });
    expect(drill.tryMove('g7', 'g6').result).toBe('correct');
    expect(drill.done).toBe(true);
  });
});
