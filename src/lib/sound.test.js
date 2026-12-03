import { describe, it, expect } from 'vitest';
import { moveKind, SOUNDS } from './sound.js';

const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const e4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
const beforeTake = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
const afterTake = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';

describe('moveKind', () => {
  it('is null when the pieces did not move', () => {
    expect(moveKind(start, start)).toBe(null);
    expect(moveKind(start, start.replace(' w ', ' b '))).toBe(null);
  });
  it('is a move when a piece moves', () => {
    expect(moveKind(start, e4)).toBe('move');
  });
  it('is a capture when a piece leaves the board', () => {
    expect(moveKind(beforeTake, afterTake)).toBe('capture');
  });
  it('is null without both positions', () => {
    expect(moveKind(undefined, start)).toBe(null);
  });
});

describe('SOUNDS', () => {
  it('has the four sounds', () => {
    expect(Object.keys(SOUNDS).sort()).toEqual(['bad', 'capture', 'good', 'move']);
  });
});
