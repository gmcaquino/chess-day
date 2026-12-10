import { describe, expect, it } from 'vitest';
import { MOVE_INTERVALS_H, answerMove, dueIn, dueMoves, nextDue, reviewItem, reviewLine, scheduleOf } from './moveReviews.js';

const H = 3600000;
const t0 = Date.UTC(2026, 11, 10, 12);

describe('opening move reviews', () => {
  const learned = { 'e2e4': t0, 'e2e4 e7e5 g1f3': t0 + H, 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6': t0 - 10 * H };

  it('starts each learned move one interval after it was learned', () => {
    expect(scheduleOf('e2e4', learned, {})).toEqual({ step: 0, due: t0 + 4 * H });
    expect(scheduleOf('nope', learned, {})).toBeNull();
  });

  it('lists due moves earliest first and the next due time', () => {
    expect(dueMoves(learned, {}, t0)).toEqual(['d2d4 d7d5 c2c4 e7e6 b1c3 g8f6']);
    expect(dueMoves(learned, {}, t0 + 6 * H)).toEqual(['d2d4 d7d5 c2c4 e7e6 b1c3 g8f6', 'e2e4', 'e2e4 e7e5 g1f3']);
    expect(nextDue(learned, {})).toBe(t0 - 6 * H);
    expect(nextDue({}, {})).toBeNull();
  });

  it('moves a right answer up an interval and starts a miss over', () => {
    const reviews = {};
    expect(answerMove(reviews, 'e2e4', true, t0, learned)).toEqual({ step: 1, due: t0 + 24 * H });
    expect(answerMove(reviews, 'e2e4', true, t0, learned)).toEqual({ step: 2, due: t0 + 72 * H });
    expect(answerMove(reviews, 'e2e4', false, t0, learned)).toEqual({ step: 0, due: t0 + 4 * H });
    for (let i = 0; i < 20; i++) answerMove(reviews, 'e2e4', true, t0, learned);
    expect(reviews['e2e4'].step).toBe(MOVE_INTERVALS_H.length - 1);
    expect(dueMoves(learned, reviews, t0 + 5 * H)).not.toContain('e2e4');
  });

  it('turns a key into the position and the move to play', () => {
    expect(reviewItem('e2e4')).toEqual({ path: [], move: 'e2e4', side: 'white' });
    expect(reviewItem('e2e4 e7e5 g1f3 b8c6')).toEqual({ path: ['e2e4', 'e7e5', 'g1f3'], move: 'b8c6', side: 'black' });
  });

  it('describes what is due', () => {
    expect(reviewLine({}, {}, t0)).toBe('');
    expect(reviewLine(learned, {}, t0)).toBe('1 move due');
    expect(reviewLine({ 'e2e4': t0 }, {}, t0)).toBe('All caught up · next in 4 hours');
    expect(dueIn(t0 + 3 * 24 * H, t0)).toBe('in 3 days');
    expect(dueIn(t0 - 1, t0)).toBe('now');
  });
});
