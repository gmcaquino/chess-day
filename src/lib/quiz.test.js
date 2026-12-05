import { describe, expect, it } from 'vitest';
import { bookAlternatives, otherBookMoves, gradeAnswer, nextQuestion, questionPosition, questionsOf, quizLines, quizRating, withHint } from './quiz.js';

const italian = { id: 1, family: 'Italian Game', name: 'Italian Game', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] };
const sicilian = { id: 2, family: 'Sicilian Defense', name: 'Sicilian Defense: Najdorf', san: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] };
const openings = [
  { id: 3, name: 'Ruy Lopez', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { id: 4, name: 'Scotch Game', san: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'] },
  italian,
];

describe('questions', () => {
  it('asks the studying side, skipping the first move', () => {
    expect(questionsOf(italian).map((q) => q.ply)).toEqual([2, 4]);
    expect(questionsOf(sicilian).map((q) => q.ply)).toEqual([3, 5, 7, 9]);
    expect(questionsOf(sicilian)[0]).toMatchObject({ id: 'op:2:3', side: 'black', rating: quizRating(3) });
  });

  it('prefers unseen questions', () => {
    const q = nextQuestion([italian], { 'op:1:2': 1 }, () => 0);
    expect(q.id).toBe('op:1:4');
    expect(nextQuestion([], {})).toBeNull();
  });

  it('sets up the position before the asked move', () => {
    const p = questionPosition(italian, 4);
    expect(p.answer).toMatchObject({ san: 'Bc4', uci: 'f1c4' });
    expect(p.lastMove).toEqual(['b8', 'c6']);
    expect(p.fen.split(' ')[1]).toBe('w');
  });
});

describe('grading', () => {
  const alternatives = bookAlternatives(openings, ['e4', 'e5', 'Nf3', 'Nc6']);
  it('finds other book moves', () => {
    expect([...alternatives.keys()].sort()).toEqual(['Bb5', 'Bc4', 'd4']);
  });
  it('scores book, alternative, sound and mistaken answers', () => {
    expect(gradeAnswer({ playedSan: 'Bc4', answerSan: 'Bc4', alternatives }).score).toBe(1);
    expect(gradeAnswer({ playedSan: 'Bb5', answerSan: 'Bc4', alternatives })).toMatchObject({ score: 0.6, kind: 'alternative' });
    expect(gradeAnswer({ playedSan: 'Nc3', answerSan: 'Bc4', alternatives, engineLoss: 20 })).toMatchObject({ score: 0.4, kind: 'sound' });
    const bad = gradeAnswer({ playedSan: 'Ng5', answerSan: 'Bc4', alternatives, engineLoss: 150 });
    expect(bad).toMatchObject({ score: 0, kind: 'mistake' });
    expect(bad.verdict).toMatch(/1\.5 pawns/);
  });
});

describe('withHint', () => {
  it('caps the score at half and notes the hint', () => {
    const g = withHint({ score: 1, kind: 'book', verdict: 'Correct: that is the line.' });
    expect(g).toMatchObject({ score: 0.5, kind: 'book', hinted: true, verdict: 'With a hint. Correct: that is the line.' });
    expect(withHint({ score: 0.4, kind: 'sound', verdict: 'x' }).score).toBe(0.4);
    expect(withHint({ score: 0, kind: 'mistake', verdict: 'x' }).score).toBe(0);
  });
});

describe('quizLines', () => {
  const lines = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('uses every line with no focus', () => {
    expect(quizLines(lines)).toEqual(lines);
    expect(quizLines(lines, null)).toEqual(lines);
  });
  it('narrows to the focused line', () => {
    expect(quizLines(lines, 'b')).toEqual([{ id: 'b' }]);
  });
  it('matches numeric ids from a select value', () => {
    expect(quizLines([{ id: 7 }, { id: 9 }], '9')).toEqual([{ id: 9 }]);
  });
  it('falls back to every line when the focused one was removed', () => {
    expect(quizLines(lines, 'gone')).toEqual(lines);
  });
});

describe('otherBookMoves', () => {
  const book = [
    { name: 'King Pawn', san: ['e4'] },
    { name: 'Queen Pawn', san: ['d4'] },
    { name: 'English', san: ['c4'] },
    { name: 'Reti', san: ['Nf3'] },
    { name: 'Sicilian', san: ['e4', 'c5'] },
    { name: 'French', san: ['e4', 'e6'] },
    { name: 'Open Game', san: ['e4', 'e5'] },
    { name: 'Sicilian: Najdorf', san: ['e4', 'c5', 'Nf3', 'd6'] },
    { name: 'Sicilian: Alapin', san: ['e4', 'c5', 'c3'] },
    { name: 'Queen Pawn: London', san: ['d4', 'd5', 'Bf4'] },
  ];
  const line = { san: ['e4', 'e5', 'Nf3'] };
  it('lists other replies from the same position, not the line move', () => {
    expect(otherBookMoves(book, line, 1)).toEqual([{ san: 'c5', name: 'Sicilian' }, { san: 'e6', name: 'French' }]);
  });
  it('puts moves with more book lines first, named after the shortest line', () => {
    expect(otherBookMoves(book, line, 1)[0]).toEqual({ san: 'c5', name: 'Sicilian' });
    expect(otherBookMoves(book, line, 0, 2).map((m) => m.san)).toEqual(['d4', 'c4']);
  });
  it('is empty when nothing branches or the ply is out of range', () => {
    expect(otherBookMoves(book, line, 2)).toEqual([]);
    expect(otherBookMoves(book, line, 9)).toEqual([]);
  });
});
