import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { familyOrder, splitFamily, linesOfFamily, linePgn, movesText, nextInList, popularFamilies, searchOpenings, toggleStudy } from './openings.js';
import { cheeseLines } from './data/cheese.js';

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

describe('splitFamily', () => {
  const row = (id, name, plies = 2) => ({ id, name, family: 'F', san: Array(plies).fill('e4') });
  const ids = (rows) => rows.map((o) => o.id);
  const names = ['A', 'B', 'C', 'D', 'E', 'F'];
  const six = names.map((n, i) => row(i, n));

  it('takes the five most played, most played first', () => {
    const { top, rest } = splitFamily(six, { 0: 1, 1: 6, 2: 5, 3: 4, 4: 3, 5: 2 });
    expect(ids(top)).toEqual([1, 2, 3, 4, 5]);
    expect(ids(rest)).toEqual([0]);
  });

  it('breaks ties by fewer moves, then name, then id, and counts a missing line as 0', () => {
    const lines = [row(9, 'Z'), row(8, 'B'), row(7, 'B2', 4), row(3, 'A', 4), row(2, 'C', 6), row(1, 'D', 8)];
    expect(ids(splitFamily(lines, {}).top)).toEqual([8, 9, 3, 7, 2]);
    expect(ids(splitFamily([row(5, 'A'), row(4, 'A')], {}).top)).toEqual([4, 5]);
    expect(ids(splitFamily([row(4, 'B'), row(5, 'A')], {}).top)).toEqual([5, 4]); // name beats id
    expect(ids(splitFamily(lines, { 1: 1 }).top)[0]).toBe(1);
  });

  it('shows one row per name, its most played', () => {
    const lines = [row(0, 'A'), row(1, 'A', 4), row(2, 'B'), row(3, 'C'), row(4, 'D'), row(5, 'E')];
    const { top, rest } = splitFamily(lines, { 0: 50, 1: 90, 2: 40, 3: 30, 4: 20, 5: 10 });
    expect(ids(top)).toEqual([1, 2, 3, 4, 5]);
    expect(ids(rest)).toEqual([0]);
  });

  it('fills up to five with the next most played rows when names run out, still in order', () => {
    const lines = [row(0, 'A'), row(1, 'A', 4), row(2, 'A', 6), row(3, 'A', 8), row(4, 'B'), row(5, 'B', 4), row(6, 'B', 6)];
    const { top, rest } = splitFamily(lines, { 0: 70, 1: 60, 2: 50, 3: 5, 4: 10, 5: 40, 6: 1 });
    // 5 stands for B; 0 for A; then 1, 2 and the other B (4) fill in.
    expect(ids(top)).toEqual([0, 1, 2, 5, 4]);
    expect(ids(rest)).toEqual([3, 6]);
  });

  it('shows everything when there are five rows or fewer', () => {
    const lines = names.slice(0, 5).map((n, i) => row(i, 'A', 2 + i));
    expect(splitFamily(lines, {}).rest).toEqual([]);
    expect(splitFamily(lines, {}).top).toHaveLength(5);
  });

  it('keeps the rest in the order it was given', () => {
    const lines = [...six, row(6, 'G'), row(7, 'H')];
    expect(ids(splitFamily(lines, { 6: 9, 7: 8, 5: 7, 4: 6, 3: 5 }).rest)).toEqual([0, 1, 2]);
  });

  it('orders the list, and so Next line, as the five then the rest, wrapping', () => {
    const order = familyOrder(six, { 5: 9 });
    expect(ids(order)).toEqual([5, 0, 1, 2, 3, 4]);
    expect(nextInList(order, 5).id).toBe(0);
    expect(nextInList(order, 4).id).toBe(5);
  });

  it('keeps every row of every real family exactly once, five on top', () => {
    const { openings, families } = JSON.parse(readFileSync('public/data/openings.json', 'utf8'));
    const games = Object.fromEntries(openings.map((o) => [o.id, (o.id * 7919) % 101]));
    for (const { name } of families) {
      const lines = linesOfFamily(openings, name);
      const { top, rest } = splitFamily(lines, games);
      expect(top).toHaveLength(Math.min(5, lines.length));
      expect(new Set([...top, ...rest]).size).toBe(lines.length);
      expect(rest).toEqual(lines.filter((o) => !top.includes(o)));
      expect(new Set(top.map((o) => o.name)).size).toBe(Math.min(5, new Set(lines.map((o) => o.name)).size));
    }
  });
});

describe('family search', () => {
  it('finds a line of every real family by typing its name, alongside the cheese lines', () => {
    const { openings, families } = JSON.parse(readFileSync('public/data/openings.json', 'utf8'));
    const all = [...cheeseLines(), ...openings]; // what the Browse search box searches
    const missed = families.filter(({ name }) => !searchOpenings(all, name).some((o) => o.family === name));
    expect(missed).toEqual([]);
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
