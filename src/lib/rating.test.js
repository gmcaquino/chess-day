import { describe, expect, it } from 'vitest';
import { applyResult, bucketsNear, expectedScore, kFactor, pickPuzzle, seedRating, updateRating } from './rating.js';

describe('rating', () => {
  it('seeds from official ratings', () => {
    expect(seedRating(1500, 'lichess')).toBe(1500);
    expect(seedRating(1500, 'fide')).toBe(1750);
    expect(seedRating(undefined)).toBe(1200);
    expect(seedRating(100, 'lichess')).toBe(400);
    expect(seedRating(3200, 'fide')).toBe(3000);
  });

  it('computes expected score', () => {
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5);
    expect(expectedScore(1500, 1900)).toBeCloseTo(1 / 11);
  });

  it('lowers K with experience', () => {
    expect([kFactor(0), kFactor(10), kFactor(30)]).toEqual([40, 24, 16]);
  });

  it('moves up on success and down on failure', () => {
    expect(updateRating(1500, 0, 1500, 1)).toEqual({ rating: 1520, delta: 20 });
    expect(updateRating(1500, 0, 1500, 0)).toEqual({ rating: 1480, delta: -20 });
  });

  it('gives partial credit', () => {
    expect(updateRating(1500, 0, 1500, 0.5).delta).toBe(0);
    expect(updateRating(1500, 0, 1500, 0.75).delta).toBe(10);
  });

  it('rewards beating harder puzzles more', () => {
    expect(updateRating(1500, 50, 1900, 1).delta).toBeGreaterThan(updateRating(1500, 50, 1100, 1).delta);
  });

  it('clamps to the supported range', () => {
    expect(updateRating(405, 0, 400, 0).rating).toBe(400);
  });

  it('applies results to a save entry', () => {
    const { entry, delta } = applyResult({ rating: 1200, games: 0, history: [] }, 1200, 1, 123);
    expect(delta).toBe(20);
    expect(entry).toEqual({ rating: 1220, games: 1, history: [{ t: 123, r: 1220, d: 20 }] });
  });

  it('lists buckets around a rating', () => {
    expect(bucketsNear(1250)).toEqual([1100, 1200, 1300]);
    expect(bucketsNear(300)).toEqual([400, 500]);
  });
});

describe('pickPuzzle', () => {
  const pool = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, rating: 1000 + i * 25 }));

  it('picks close to the rating', () => {
    const rng = () => 0.5; // no jitter: target = rating + 25
    const p = pickPuzzle(pool, 1400, { rng });
    expect(Math.abs(p.rating - 1425)).toBeLessThanOrEqual(50);
  });

  it('skips seen puzzles', () => {
    const rng = () => 0.5;
    const near = pool.filter((p) => Math.abs(p.rating - 1425) <= 50).map((p) => p.id);
    const p = pickPuzzle(pool, 1400, { rng, seen: new Set(near) });
    expect(near).not.toContain(p.id);
    expect(pickPuzzle(pool, 1400, { rng, seen: Object.fromEntries(near.map((id) => [id, 1])) }).id).not.toBe(undefined);
  });

  it('falls back to seen puzzles when all are seen', () => {
    const all = new Set(pool.map((p) => p.id));
    expect(pickPuzzle(pool, 1400, { seen: all })).toBeTruthy();
    expect(pickPuzzle([], 1400)).toBeNull();
  });
});
