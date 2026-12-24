import { describe, expect, it } from 'vitest';
import { LineDrill, daysAgo, lineLearned, listSummary, nextToPractise, recordStudy, studySummary } from './drill.js';
import { moveNote, studySide } from './moveNotes.js';

const italian = { san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], family: 'Italian Game' };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('LineDrill', () => {
  it('plays White: player moves, opponent replies automatically', () => {
    const d = new LineDrill(italian, 'white');
    expect(d.autoPlay()).toEqual([]);
    expect(d.tryMove('e2', 'e4').result).toBe('correct');
    expect(d.autoPlay().map((m) => m.san)).toEqual(['e5']);
    expect(d.tryMove('d2', 'd4')).toEqual({ result: 'wrong', expected: 'Nf3' });
    expect(d.expectedSquares()).toEqual(['g1', 'f3']);
    expect(d.tryMove('g1', 'f3').result).toBe('correct');
    d.autoPlay();
    expect(d.tryMove('f1', 'c4').result).toBe('correct');
    expect(d.done).toBe(true);
    expect(d.mistakes).toEqual([{ ply: 2, expected: 'Nf3', played: 'd4' }]);
  });

  it('plays Black: White moves first automatically', () => {
    const d = new LineDrill(italian, 'black');
    expect(d.autoPlay().map((m) => m.san)).toEqual(['e4']);
    expect(d.playerTurn).toBe(true);
    expect(d.tryMove('a2', 'a5').result).toBe('illegal');
  });
});

describe('recordStudy', () => {
  it('counts Learn visits, drills and perfect drills', () => {
    const map = {};
    recordStudy(map, 7, 'learn', 0, 1);
    recordStudy(map, 7, 'drill', 0, 2);
    recordStudy(map, 7, 'drill', 2, 3);
    expect(map[7]).toEqual({ walkthroughs: 1, drills: 2, perfectDrills: 1, lastPracticed: 3 });
  });
});

describe('move notes', () => {
  it('describes common opening ideas', () => {
    expect(moveNote(START, 'e4')).toMatch(/centre on e4/);
    expect(moveNote(START, 'Nf3')).toMatch(/Develops the knight and eyes the centre \(d4, e5\)/);
    expect(moveNote(START, 'c4')).toMatch(/from the side/);
    expect(moveNote(START, 'g3')).toMatch(/fianchetto/);
    expect(moveNote('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'O-O')).toMatch(/Castles kingside/);
    expect(moveNote('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'exd5')).toMatch(/Captures the pawn on d5, which can be taken back/);
  });

  it('picks a side to study from', () => {
    expect(studySide({ family: 'Sicilian Defense' })).toBe('black');
    expect(studySide({ family: 'Italian Game' })).toBe('white');
  });
});

describe('studySummary', () => {
  const now = new Date(2026, 11, 4, 9, 0).getTime();
  const daysBefore = (n) => new Date(2026, 11, 4 - n, 20, 0).getTime();

  it('is New for an untouched line', () => {
    expect(studySummary(undefined, now)).toEqual({ text: 'New', known: false });
    expect(studySummary({ walkthroughs: 0, drills: 0, perfectDrills: 0, lastPracticed: null }, now).text).toBe('New');
  });
  it('counts Learn visits until the first drill', () => {
    expect(studySummary({ walkthroughs: 2, drills: 0, perfectDrills: 0, lastPracticed: daysBefore(0) }, now)).toEqual({
      text: 'Studied 2× · today',
      known: false,
    });
  });
  it('shows drills, perfect drills and when, and marks the line known', () => {
    expect(studySummary({ walkthroughs: 1, drills: 3, perfectDrills: 1, lastPracticed: daysBefore(2) }, now)).toEqual({
      text: 'Drilled 3× · 1 perfect · 2 days ago',
      known: true,
    });
  });
});

describe('daysAgo', () => {
  const now = new Date(2026, 11, 4, 0, 30).getTime();
  it('uses calendar days, not 24-hour spans', () => {
    expect(daysAgo(new Date(2026, 11, 3, 23, 50).getTime(), now)).toBe('yesterday');
    expect(daysAgo(new Date(2026, 11, 4, 0, 5).getTime(), now)).toBe('today');
    expect(daysAgo(new Date(2026, 10, 30, 12, 0).getTime(), now)).toBe('4 days ago');
  });
});

describe('nextToPractise', () => {
  const now = new Date(2026, 11, 4, 10, 0).getTime();
  const ago = (n) => now - n * 86400000;
  const rec = (drills, perfect, n) => ({ walkthroughs: 1, drills, perfectDrills: perfect, lastPracticed: ago(n) });

  it('needs at least two lines', () => {
    expect(nextToPractise([], {}, now)).toBeNull();
    expect(nextToPractise(['a'], {}, now)).toBeNull();
  });
  it('suggests the first new line', () => {
    expect(nextToPractise(['a', 'b', 'c'], { a: rec(1, 0, 1) }, now)).toEqual({ id: 'b', reason: 'New to you' });
  });
  it('then the unknown line studied longest ago', () => {
    const p = { a: rec(2, 1, 9), b: rec(1, 0, 1), c: rec(1, 0, 3) };
    expect(nextToPractise(['a', 'b', 'c'], p, now)).toEqual({ id: 'c', reason: 'Not known yet' });
  });
  it('then the known line studied longest ago', () => {
    const p = { a: rec(2, 1, 1), b: rec(3, 2, 5) };
    expect(nextToPractise(['a', 'b'], p, now)).toEqual({ id: 'b', reason: 'Last studied 5 days ago' });
  });
});

describe('listSummary', () => {
  const map = {
    1: { walkthroughs: 2, drills: 3, perfectDrills: 1 },
    2: { walkthroughs: 1, drills: 0 },
    4: { drills: 2, perfectDrills: 2 },
  };
  it('counts known and new lines', () => {
    expect(listSummary([1, 2, 3, 4, 5], map)).toBe('2 of 5 known · 2 new');
  });
  it('leaves out new when every line has been studied', () => {
    expect(listSummary([1, 2], map)).toBe('1 of 2 known');
  });
  it('says All known when every line is known', () => {
    expect(listSummary([1, 4], map)).toBe('All 2 known');
  });
  it('is empty for an empty list', () => {
    expect(listSummary([], map)).toBe('');
  });
});

describe('LineDrill variation switching', () => {
  const najdorf = { name: 'Najdorf', san: ['e4', 'c5', 'Nf3', 'd6', 'd4'] };
  const closed = { name: 'Closed Sicilian', san: ['e4', 'c5', 'Nc3', 'Nc6', 'g3'] };
  const switchLine = (uci) => (uci.join(' ') === 'e2e4 c7c5 b1c3' ? closed : null);

  it('follows another book move instead of counting a mistake', () => {
    const d = new LineDrill(najdorf, 'white', switchLine);
    d.tryMove('e2', 'e4');
    d.advance();
    const r = d.tryMove('b1', 'c3');
    expect(r.result).toBe('switched');
    expect(r.line).toBe(closed);
    expect(d.mistakes).toEqual([]);
    expect(d.autoPlay().map((m) => m.san)).toEqual(['Nc6']);
  });

  it('counts one mistake and never switches while the right move is still owed', () => {
    const d = new LineDrill(najdorf, 'white', switchLine);
    d.tryMove('e2', 'e4');
    d.advance();
    d.tryMove('h2', 'h3');
    expect(d.tryMove('b1', 'c3')).toEqual({ result: 'wrong', expected: 'Nf3' });
    expect(d.line).toBe(najdorf);
    expect(d.tryMove('g1', 'f3').result).toBe('correct');
    expect(d.correcting).toBe(false);
    expect(d.mistakes).toEqual([{ ply: 2, expected: 'Nf3', played: 'h3' }]);
  });

  it('still counts a non-book move as a mistake', () => {
    const d = new LineDrill(najdorf, 'white', switchLine);
    d.tryMove('e2', 'e4');
    d.advance();
    expect(d.tryMove('h2', 'h3').result).toBe('wrong');
    expect(d.mistakes).toHaveLength(1);
  });
});

describe('lineLearned', () => {
  const line = { uci: ['e2e4', 'e7e5', 'g1f3'] };
  const learned = {
    e2e4: 1, // on the way
    'e2e4 e7e5': 1, // the other side's move
    'e2e4 e7e5 g1f3': 1, // the last move
    'e2e4 e7e5 g1f3 b8c6 f1c4': 1, // beyond the end
    'e2e4 c7c5 g1f3': 1, // another line
    'g1f3 e7e5 e2e4': 1, // same position, other move order
    d2d4: 1,
  };
  const keys = (l, side) => Object.keys(lineLearned(learned, l, side));

  it("takes the side's moves along the line and beyond it", () => {
    expect(keys(line, 'white')).toEqual(['e2e4', 'e2e4 e7e5 g1f3', 'e2e4 e7e5 g1f3 b8c6 f1c4']);
    expect(keys(line, 'black')).toEqual(['e2e4 e7e5']);
  });
  it('stops at the end of a trap or Defend it line', () => {
    expect(keys({ ...line, trap: {} }, 'white')).toEqual(['e2e4', 'e2e4 e7e5 g1f3']);
    expect(keys({ ...line, defend: {} }, 'white')).toEqual(['e2e4', 'e2e4 e7e5 g1f3']);
  });
});
