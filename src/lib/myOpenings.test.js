import { describe, expect, it } from 'vitest';
import { myOpenings, ownCount, savedTotals } from './myOpenings.js';
import { bookIndex } from './book.js';
import { addLine, asOpenings, editHash, emptyRepertoire, parseEditHash, repertoires } from './repertoire.js';

const line = (id, name, uci, extra = {}) => ({ id, eco: `C${id}`, name, family: name.split(':')[0], variation: '', uci: uci.split(' '), ...extra });
const data = [
  line(1, "King's Pawn Game", 'e2e4 e7e5'),
  line(2, 'Ruy Lopez', 'e2e4 e7e5 g1f3 b8c6 f1b5'),
  line(3, 'Sicilian Defense', 'e2e4 c7c5'),
];
const byId = new Map(data.map((o) => [o.id, o]));
const index = bookIndex(data);
const save = (white = [], black = []) => {
  const rep = { white: emptyRepertoire('white'), black: emptyRepertoire('black') };
  for (const l of white) addLine(rep.white, l.split(' '));
  for (const l of black) addLine(rep.black, l.split(' '));
  return rep;
};

describe('myOpenings', () => {
  it('lists saved book lines in list order, then White and Black lines, skipping unknown ids', () => {
    const rows = myOpenings([3, 999, 1], byId, save(['d2d4 d7d5', 'd2d4 g8f6'], ['c2c4 e7e5']), index);
    expect(rows.map((o) => o.id)).toEqual([3, 1, 'own:white:d2d4 d7d5', 'own:white:d2d4 g8f6', 'own:black:c2c4 e7e5']);
  });

  it('gives an own line a move-built id that another branch does not change', () => {
    const [before] = myOpenings([], byId, save(['e2e4 e7e5']), index);
    const after = myOpenings([], byId, save(['e2e4 c7c5', 'e2e4 e7e5']), index);
    expect(after.map((o) => o.id)).toContain(before.id);
    expect(before).toMatchObject({ id: 'own:white:e2e4 e7e5', side: 'white', own: true, san: ['e4', 'e5'], family: '' });
    expect(asOpenings(save(['e2e4 e7e5']).white)[0].id).toBe(before.id);
  });

  it('names an own line by the deepest dataset line along it, else "Your line"', () => {
    const rows = myOpenings([], byId, save(['e2e4 e7e5 g1f3 b8c6', 'e2e4 c7c5', 'e2e4 e7e6']), index);
    expect(rows.map((o) => [o.name, o.eco])).toEqual([["King's Pawn Game", 'C1'], ['Sicilian Defense', 'C3'], ['Your line', '']]);
  });

  it('shows one row for the same moves and side, two otherwise', () => {
    const rows = myOpenings([1, 3], byId, save(['e2e4 e7e5'], ['e2e4 e7e5']), index);
    // 1 is studied as White; 3 (a Defense) as Black, and no own line repeats it.
    expect(rows.map((o) => [o.id, o.also])).toEqual([[1, 'white'], [3, undefined], ['own:black:e2e4 e7e5', undefined]]);
    expect(myOpenings([1], byId, save(['e2e4 e7e5 g1f3']), index)).toHaveLength(2);
  });

  it('keeps a line without a move of yours, marked as such', () => {
    const rows = myOpenings([], byId, save(['e2e4'], ['e2e4']), index);
    expect(rows.map((o) => o.noMove)).toEqual([false, true]);
  });

  it('changes neither save', () => {
    const list = [1];
    const rep = save(['e2e4 e7e5']);
    const before = JSON.stringify([list, rep]);
    myOpenings(list, byId, rep, index);
    expect(JSON.stringify([list, rep])).toBe(before);
  });
});

describe('savedTotals', () => {
  const openings = { studyList: [1, 3], progress: { 1: { perfectDrills: 1 }, 'own:white:e2e4 c7c5': { perfectDrills: 1 } } };

  it('counts one kind without the openings data', () => {
    expect(savedTotals({ openings })).toEqual({ count: 2, known: 1 });
    expect(savedTotals({ openings: { studyList: [] }, repertoire: save(['d2d4'], ['e2e4']) })).toEqual({ count: 2, known: 0 });
    expect(ownCount(undefined)).toBe(0);
  });

  it('needs the data when both are saved, and counts duplicates once', () => {
    const s = { openings, repertoire: save(['e2e4 e7e5', 'e2e4 c7c5']) };
    expect(savedTotals(s)).toBe(null);
    expect(savedTotals(s, byId)).toEqual({ count: 3, known: 2 });
  });
});

describe('default names', () => {
  it('reads each side\'s old default as the new one and keeps typed names', () => {
    const r = repertoires({ white: { name: 'My White repertoire', moves: {} }, black: { name: 'My White repertoire', moves: {} } });
    expect([r.white.name, r.black.name]).toEqual(['My White lines', 'My White repertoire']);
    expect(repertoires({ black: { name: 'My Black repertoire', moves: {} } }).black.name).toBe('My Black lines');
  });
});

describe('editor address', () => {
  const reps = repertoires(save(['e2e4 e7e5'], ['d2d4 d7d5']));

  it('opens a side at a position', () => {
    expect(parseEditHash(editHash('black', ['d2d4', 'd7d5']), reps)).toEqual({ side: 'black', path: ['d2d4', 'd7d5'] });
  });

  it('falls back to the start of the side', () => {
    for (const bad of ['#/repertoire/black/d2d4_a7a6', '#/repertoire/black/junk', '#/repertoire/black']) {
      expect(parseEditHash(bad, reps)).toEqual({ side: 'black', path: [] });
    }
    for (const bad of ['#/repertoire', '#/repertoire/red/e2e4', '', '#/repertoire/%/%']) {
      expect(parseEditHash(bad, reps)).toEqual({ side: 'white', path: [] });
    }
  });
});
