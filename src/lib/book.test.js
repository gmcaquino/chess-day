import { describe, expect, it } from 'vitest';
import { bookIndex, bookOptions, isBookMove, lineAt, mainContinuation } from './book.js';
import { branchPositions, moveShare, shareText } from './data/popularity.js';

const o = (id, name, uci) => ({ id, name, eco: 'B20', family: name.split(':')[0], uci, san: [] });
const OPENINGS = [
  o(1, 'Sicilian Defense', ['e2e4', 'c7c5']),
  o(2, 'Sicilian Defense: Alapin Variation', ['e2e4', 'c7c5', 'c2c3']),
  o(3, 'Sicilian Defense: Closed', ['e2e4', 'c7c5', 'b1c3']),
  o(4, 'Sicilian Defense: Closed, Traditional', ['e2e4', 'c7c5', 'b1c3', 'b8c6']),
  o(5, 'Sicilian Defense: Open', ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4']),
  o(6, 'Sicilian Defense: Najdorf', ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6']),
  o(7, 'Sicilian Defense: Kramnik Variation', ['e2e4', 'c7c5', 'g1f3', 'e7e6', 'c2c4']),
  o(8, "King's Pawn Game", ['e2e4', 'e7e5']),
];
const index = bookIndex(OPENINGS);
const POP = { 'e2e4 c7c5': { total: 1000, moves: { g1f3: 830, b1c3: 75, c2c3: 63 } } };

describe('book options', () => {
  it('lists every book move after a position, most played first, with names and labels', () => {
    const opts = bookOptions(index, ['e2e4', 'c7c5'], POP);
    expect(opts.map((x) => x.label)).toEqual(['2.Nf3', '2.Nc3', '2.c3']);
    expect(opts.map((x) => x.name)).toEqual(['Sicilian Defense: Open', 'Sicilian Defense: Closed', 'Sicilian Defense: Alapin Variation']);
    expect(opts[0]).toMatchObject({ share: 83, main: true });
    expect(opts[1].main).toBe(false);
  });

  it('falls back to the number of book lines without popularity data', () => {
    const opts = bookOptions(index, ['e2e4', 'c7c5']);
    expect(opts[0]).toMatchObject({ uci: 'g1f3', lines: 3, share: null, main: true });
    expect(bookOptions(index, ['e2e4', 'c7c5', 'g1f3']).map((x) => x.label)).toEqual(['2...d6', '2...e6']);
  });

  it('knows book moves from everything else', () => {
    expect(isBookMove(index, ['e2e4', 'c7c5'], 'b1c3')).toBe(true);
    expect(isBookMove(index, ['e2e4', 'c7c5'], 'h2h3')).toBe(false);
    expect(bookOptions(index, ['e2e4', 'c7c5', 'c2c3'])).toEqual([]);
  });
});

describe('lines from a path', () => {
  it('uses the dataset line ending at the position', () => {
    expect(lineAt(index, ['e2e4', 'c7c5', 'b1c3']).id).toBe(3);
  });

  it('names a path that ends between dataset lines after the line it belongs to', () => {
    const l = lineAt(index, ['e2e4', 'c7c5', 'g1f3', 'd7d6']);
    expect(l.name).toBe('Sicilian Defense: Open');
    expect(l.san).toEqual(['e4', 'c5', 'Nf3', 'd6']);
  });

  it('follows the most-travelled moves to the end of the book', () => {
    expect(mainContinuation(index, ['e2e4', 'c7c5', 'g1f3']).id).toBe(6);
    expect(mainContinuation(index, ['e2e4', 'c7c5', 'b1c3']).id).toBe(4);
  });
});

describe('popularity data', () => {
  it('finds the branch points of the book', () => {
    const b = branchPositions(OPENINGS);
    expect([...b.keys()].sort()).toEqual(['e2e4', 'e2e4 c7c5', 'e2e4 c7c5 g1f3']);
    expect([...b.get('e2e4')].sort()).toEqual(['c7c5', 'e7e5']);
  });

  it('turns counts into shares and short labels', () => {
    expect(moveShare(POP, 'e2e4 c7c5', 'g1f3')).toBe(83);
    expect(moveShare(POP, 'e2e4 c7c5', 'd1g4')).toBe(0);
    expect(moveShare(POP, 'd2d4', 'g8f6')).toBe(null);
    expect(shareText(83)).toBe('83%');
    expect(shareText(0.64)).toBe('0.6%');
    expect(shareText(0.2)).toBe('rare');
    expect(shareText(null)).toBe('');
  });
});
