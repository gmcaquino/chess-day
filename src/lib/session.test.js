import { describe, expect, it } from 'vitest';
import { EMPTY_TALLY, addAnswer, tallyText } from './session.js';

describe('session tally', () => {
  it('is empty before the first answer', () => {
    expect(tallyText(EMPTY_TALLY)).toBe('');
  });
  it('counts right answers and the current streak', () => {
    let t = EMPTY_TALLY;
    for (const ok of [true, false, true, true]) t = addAnswer(t, ok);
    expect(t).toEqual({ right: 3, total: 4, streak: 2 });
    expect(tallyText(t)).toBe('3 of 4 this session · 2 in a row');
  });
  it('hides a streak under 2 and resets it on a miss', () => {
    expect(tallyText(addAnswer(EMPTY_TALLY, true))).toBe('1 of 1 this session');
    expect(addAnswer({ right: 5, total: 5, streak: 5 }, false).streak).toBe(0);
  });
});
