import { describe, expect, it } from 'vitest';
import { STORAGE_KEY, SCHEMA_VERSION, clearSave, defaultSave, importSave, loadSave, migrate, writeSave, exportSave } from './storage.js';

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    raw: m,
  };
}

describe('storage', () => {
  it('starts fresh when empty', () => {
    const s = loadSave(memoryStorage());
    expect(s.version).toBe(SCHEMA_VERSION);
    expect(s.ratings.midgame.rating).toBe(1200);
    expect(s.onboarded).toBe(false);
  });

  it('round-trips through storage', () => {
    const store = memoryStorage();
    const s = defaultSave();
    s.seedElo = 1650;
    s.openings.studyList.push(12);
    expect(writeSave(s, store)).toBe(true);
    const back = loadSave(store);
    expect(back.seedElo).toBe(1650);
    expect(back.openings.studyList).toEqual([12]);
  });

  it('survives corrupt data and missing storage', () => {
    expect(loadSave(memoryStorage({ [STORAGE_KEY]: '{oops' })).version).toBe(SCHEMA_VERSION);
    expect(loadSave(undefined).version).toBe(SCHEMA_VERSION);
    const throwing = { setItem() { throw new Error('quota'); } };
    expect(writeSave(defaultSave(), throwing)).toBe(false);
  });

  it('migrates unversioned saves and keeps ratings', () => {
    const s = migrate({ ratings: { checkmate: { rating: 1800, games: 4, history: [] } } });
    expect(s.version).toBe(SCHEMA_VERSION);
    expect(s.ratings.checkmate.rating).toBe(1800);
    expect(s.ratings.openings.rating).toBe(1200);
  });

  it('fills fields added later without losing data', () => {
    const partial = { version: SCHEMA_VERSION, seedElo: 1400, ratings: { midgame: { rating: 1500, games: 2 } } };
    const s = migrate(partial);
    expect(s.seedElo).toBe(1400);
    expect(s.ratings.midgame).toEqual({ rating: 1500, games: 2, history: [] });
    expect(s.midgame.reviews).toEqual([]);
    expect(s.checkmate.reviews).toEqual([]);
  });

  it('leaves saves from a newer version alone', () => {
    const future = { version: SCHEMA_VERSION + 1, x: 1 };
    expect(migrate(future)).toBe(future);
  });

  it('exports and imports', () => {
    const s = defaultSave();
    s.seedElo = 2000;
    expect(importSave(exportSave(s)).seedElo).toBe(2000);
    expect(() => importSave('{"a":1}')).toThrow();
  });

  it('clears', () => {
    const store = memoryStorage();
    writeSave(defaultSave(), store);
    clearSave(store);
    expect(store.raw.size).toBe(0);
  });
});

describe('tactics area', () => {
  it('is part of a fresh save', () => {
    const s = defaultSave();
    expect(s.ratings.tactics).toEqual({ rating: 1200, games: 0, history: [] });
    expect(s.tactics).toEqual({ themesSeen: {}, reviews: [] });
  });

  it('is seeded from the onboarding rating for players who started before it existed', () => {
    const old = defaultSave();
    delete old.ratings.tactics;
    delete old.tactics;
    Object.assign(old, { onboarded: true, seedElo: 1500, seedSource: 'lichess' });
    old.ratings.checkmate = { rating: 1610, games: 40, history: [] };
    const s = migrate(old);
    expect(s.ratings.tactics.rating).toBe(1500);
    expect(s.ratings.checkmate.rating).toBe(1610);
    expect(s.tactics.reviews).toEqual([]);
  });

  it('leaves an existing tactics rating alone', () => {
    const save = { ...defaultSave(), onboarded: true, seedElo: 1500, seedSource: 'lichess' };
    save.ratings.tactics = { rating: 1333, games: 5, history: [] };
    expect(migrate(save).ratings.tactics.rating).toBe(1333);
  });
});
