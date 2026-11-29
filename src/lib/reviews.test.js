import { describe, expect, it } from 'vitest';
import { DAY, addMiss, dueReviews, review, reviewPuzzle } from './reviews.js';

const puzzle = { id: 'p1', fen: '8/8/8/8/8/8/8/K6k w - - 0 1', moves: ['a1a2', 'h1h2'], rating: 1500, themes: ['middlegame', 'fork'] };

describe('review queue', () => {
  it('adds a missed position due tomorrow and keeps the puzzle', () => {
    const q = addMiss([], puzzle, 0);
    expect(q).toHaveLength(1);
    expect(q[0].due).toBe(DAY);
    expect(reviewPuzzle(q[0])).toEqual(puzzle);
  });

  it('resets an existing item instead of duplicating', () => {
    const q = addMiss([], puzzle, 0);
    review(q, 'p1', true, DAY);
    addMiss(q, puzzle, 2 * DAY);
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ step: 0, due: 3 * DAY, misses: 2 });
  });

  it('grows the interval on correct answers and retires after the last step', () => {
    const q = addMiss([], puzzle, 0);
    review(q, 'p1', true, DAY);
    expect(q[0]).toMatchObject({ step: 1, due: 4 * DAY });
    review(q, 'p1', true, 4 * DAY);
    expect(q[0]).toMatchObject({ step: 2, due: 11 * DAY });
    review(q, 'p1', true, 11 * DAY);
    expect(q).toHaveLength(0);
  });

  it('sends a miss back to one day', () => {
    const q = addMiss([], puzzle, 0);
    review(q, 'p1', true, DAY);
    review(q, 'p1', false, 4 * DAY);
    expect(q[0]).toMatchObject({ step: 0, due: 5 * DAY, misses: 2 });
  });

  it('lists due items oldest first', () => {
    const q = addMiss(addMiss([], puzzle, 0), { ...puzzle, id: 'p2' }, -DAY);
    expect(dueReviews(q, 0).map((r) => r.id)).toEqual(['p2']);
    expect(dueReviews(q, DAY).map((r) => r.id)).toEqual(['p2', 'p1']);
  });
});
