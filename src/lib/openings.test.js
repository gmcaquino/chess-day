import { describe, expect, it } from 'vitest';
import { linesOfFamily, linePgn, movesText, nextInList, popularFamilies, searchOpenings, toggleStudy } from './openings.js';

const data = [
  { id: 0, eco: 'B20', name: 'Sicilian Defense', family: 'Sicilian Defense', san: ['e4', 'c5'] },
  { id: 1, eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', family: 'Sicilian Defense', san: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { id: 2, eco: 'C50', name: 'Italian Game', family: 'Italian Game', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { id: 3, eco: 'D06', name: "Queen's Gambit", family: "Queen's Gambit", san: ['d4', 'd5', 'c4'] },
];

describe('openings browsing', () => {
  it('searches by name, ECO and moves', () => {
    expect(searchOpenings(data, 'najdorf').map((o) => o.id)).toEqual([1]);
    expect(searchOpenings(data, 'sicilian').map((o) => o.id)).toEqual([0, 1]);
    expect(searchOpenings(data, 'C50').map((o) => o.id)).toEqual([2]);
    expect(searchOpenings(data, 'queens gambit').map((o) => o.id)).toEqual([3]);
    expect(searchOpenings(data, '')).toEqual([]);
  });

  it('lists a family main line first', () => {
    expect(linesOfFamily(data, 'Sicilian Defense').map((o) => o.id)).toEqual([0, 1]);
  });

  it('toggles the study list', () => {
    expect(toggleStudy([1], 2)).toEqual([1, 2]);
    expect(toggleStudy([1, 2], 1)).toEqual([2]);
  });

  it('numbers moves', () => {
    expect(movesText(['e4', 'e5', 'Nf3'])).toBe('1. e4 e5 2. Nf3');
  });
});

describe('nextInList', () => {
  const lines = [{ id: 4 }, { id: 7 }, { id: 9 }];

  it('gives the following line', () => {
    expect(nextInList(lines, 4)).toEqual({ id: 7 });
  });
  it('wraps from the last line to the first', () => {
    expect(nextInList(lines, 9)).toEqual({ id: 4 });
  });
  it('gives nothing for an only line', () => {
    expect(nextInList([{ id: 4 }], 4)).toBeNull();
  });
  it('gives nothing for a line that is not in the list', () => {
    expect(nextInList(lines, 5)).toBeNull();
  });
});

describe('popularFamilies', () => {
  it('keeps the display order and drops families missing from the data', () => {
    const families = [{ name: 'Sicilian Defense' }, { name: 'Italian Game' }, { name: 'Bird Opening' }];
    expect(popularFamilies(families)).toEqual(['Italian Game', 'Sicilian Defense']);
  });
});

describe('linePgn', () => {
  it('writes tags and numbered moves', () => {
    const pgn = linePgn({ name: 'Ruy Lopez', eco: 'C60', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] });
    expect(pgn).toBe('[Event "Ruy Lopez"]\n[Opening "Ruy Lopez"]\n[ECO "C60"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 *\n');
  });
  it('escapes quotes in names', () => {
    expect(linePgn({ name: 'The "Whale"', eco: 'A00', san: ['c4'] })).toContain('[Opening "The \\"Whale\\""]');
  });
});
