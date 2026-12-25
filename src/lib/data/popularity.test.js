import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { linesOfFamily, splitFamily } from '../openings.js';
import { branchLineGames, explorerPosition, unfetchedLines } from './popularity.js';

const line = (id, moves) => ({ id, uci: moves.split(' ') });
// Branches: '' (e2e4, d2d4) and 'e2e4' (e7e5, c7c5). Lines 2, 3, 4 end past the last branch.
const openings = [line(0, 'e2e4 e7e5'), line(1, 'e2e4 c7c5'), line(2, 'd2d4 d7d5'), line(3, 'd2d4 d7d5 c2c4'), line(4, 'e2e4 e7e5 g1f3')];
const positions = { '': { total: 30, moves: { e2e4: 20, d2d4: 10 } }, e2e4: { total: 20, moves: { c7c5: 9 } } };

describe('popularity helpers', () => {
  it('reads an explorer position, taking castling as written first, then as king-takes-rook', () => {
    const m = (uci, n) => ({ uci, white: n, draws: 1, black: 1 });
    const json = { white: 5, draws: 3, black: 2, moves: [m('e1h1', 4), m('a2a3', 1), m('e8g8', 2), m('h2h4', 1)] };
    expect(explorerPosition(json, new Set(['e1g1', 'e8g8']))).toEqual({ total: 10, moves: { e1g1: 6, e8g8: 4 } });
    expect(explorerPosition(json, new Set(['e1h1', 'e1g1'])).moves).toEqual({ e1h1: 6 });
  });

  it('reads lines ending at a branch position from it, 0 when unplayed', () => {
    expect(branchLineGames(openings, positions)).toEqual({ 0: 0, 1: 9 });
  });

  it('lists only the other lines without a count, 0 being a count', () => {
    const todo = unfetchedLines(openings, { 2: 0 });
    expect([...todo.keys()]).toEqual(['d2d4 d7d5', 'e2e4 e7e5']);
    expect([...todo.get('d2d4 d7d5').book]).toEqual(['c2c4']);
    expect(todo.get('e2e4 e7e5').lines.map((o) => o.id)).toEqual([4]);
  });
});

describe('build-popularity script', () => {
  let dir;
  const file = () => JSON.parse(readFileSync(join(dir, 'public/data/popularity.json'), 'utf8'));
  const write = (name, value) => writeFileSync(join(dir, 'public/data', name), JSON.stringify(value));
  // Every move asked about has 3 games; each request is logged; no real waiting.
  const stub = `
    import { appendFileSync } from 'node:fs';
    globalThis.setTimeout = (f) => queueMicrotask(f);
    globalThis.fetch = async (url) => {
      appendFileSync('requests.log', url + '\\n');
      const moves = ['e2e4','d2d4','e7e5','c7c5','d7d5','c2c4','g1f3'].map((uci) => ({ uci, white: 1, draws: 1, black: 1 }));
      return { ok: true, status: 200, json: async () => ({ white: 3, draws: 3, black: 3, moves }) };
    };`;
  function run(...args) {
    writeFileSync(join(dir, 'requests.log'), '');
    execFileSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(stub)}`, resolve('scripts/build-popularity.mjs'), ...args], { cwd: dir });
    return readFileSync(join(dir, 'requests.log'), 'utf8').split('\n').filter(Boolean).length;
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'pop-'));
    mkdirSync(join(dir, 'public/data'), { recursive: true });
    write('openings.json', { openings });
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('fills a file without `lines`, without refetching or adding positions', () => {
    write('popularity.json', { positions });
    expect(run()).toBe(3);
    expect(file().positions).toEqual(positions);
    expect(file().lines).toEqual({ 0: 0, 1: 9, 2: 3, 3: 3, 4: 3 });
  });

  it('resumes lines by id (0 counts), rereads branch lines, and --refresh fetches it all', () => {
    write('popularity.json', { positions, lines: { 0: 99, 2: 0, 4: 7 } });
    // Only line 3 has no count yet.
    expect(run()).toBe(1);
    expect(file().lines).toEqual({ 0: 0, 1: 9, 2: 0, 3: 3, 4: 7 });
    expect(run('--refresh')).toBe(5);
    expect(file().lines).toEqual({ 0: 3, 1: 3, 2: 3, 3: 3, 4: 3 });
  });
});

describe('loading popularity.json', () => {
  let load;
  beforeEach(async () => {
    vi.resetModules();
    load = await import('./popularity.js');
  });
  afterEach(() => vi.useRealTimers());

  const file = { positions: { '': { total: 1, moves: {} } }, lines: { 1: 5 } };
  const reply = (body = file, ok = true) => vi.fn(async () => ({ ok, json: async () => body }));

  it('fetches the file once for both parts, by an address the old file is not cached under', async () => {
    const fetch = reply();
    expect(await load.loadPopularity(fetch)).toEqual(file.positions);
    expect(await load.loadLineGames(fetch)).toEqual(file.lines);
    expect(fetch.mock.calls).toEqual([['/data/popularity.json?v=2']]);
  });

  it.each([
    ['a missing file', reply(file, false)],
    ['bad JSON', vi.fn(async () => ({ ok: true, json: async () => JSON.parse('<') }))],
    ['a network error', vi.fn(async () => Promise.reject(new TypeError('offline')))],
    ['a file without lines', reply({ positions: {} })],
  ])('gives no counts for %s', async (_, fetch) => {
    expect(await load.loadLineGames(fetch)).toEqual({});
  });

  it('gives up after 5 s and asks again next time', async () => {
    vi.useFakeTimers();
    let got;
    load.loadLineGames(() => new Promise(() => {})).then((g) => (got = g));
    await vi.advanceTimersByTimeAsync(4999);
    expect(got).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(got).toEqual({});
    expect(await load.loadLineGames(reply())).toEqual(file.lines);
  });
});

describe('popularity.json lines', () => {
  const read = (f) => JSON.parse(readFileSync(resolve('public/data', f), 'utf8'));
  const { openings } = read('openings.json');
  const data = read('popularity.json');

  it('has a whole count for every opening, matching positions where the line ends at a branch', () => {
    expect(Object.keys(data.lines)).toHaveLength(openings.length);
    expect(openings.filter((o) => !Number.isInteger(data.lines[o.id]) || data.lines[o.id] < 0)).toEqual([]);
    expect(data.lines).toMatchObject(branchLineGames(openings, data.positions));
  });

  it.each([
    ['French Defense', [1604, 1629, 1701, 1675, 1763]],
    ['Sicilian Defense', [1195, 1451, 1466, 1358, 1569]],
  ])('puts the most played %s lines on top', (family, ids) => {
    expect(splitFamily(linesOfFamily(openings, family), data.lines).top.map((o) => o.id)).toEqual(ids);
  });
});
