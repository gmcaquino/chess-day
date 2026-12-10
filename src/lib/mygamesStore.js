// My games data lives in its own localStorage key, apart from the main save:
// it can be large and can always be downloaded and analysed again, so it is
// not part of Back up / Restore.
import { INTERVALS, DAY } from './reviews.js';

export const GAMES_KEY = 'chess-day-games';

export function emptyGames() {
  return { site: 'lichess', username: '', games: {}, puzzles: {} };
}

export function loadGames(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(GAMES_KEY);
    if (!raw) return emptyGames();
    return { ...emptyGames(), ...JSON.parse(raw) };
  } catch {
    return emptyGames();
  }
}

export function writeGames(data, storage = globalThis.localStorage) {
  try {
    storage?.setItem(GAMES_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Store a game's analysis: its meta and one puzzle per mistake. */
export function addAnalysis(data, game, mistakes) {
  const { uci, san, ...meta } = game;
  data.games[game.id] = { ...meta, mistakes: mistakes.length, analysed: true };
  for (const m of mistakes) {
    const id = `${game.id}#${m.ply}`;
    data.puzzles[id] ??= { id, game: game.id, ...m, step: -1, due: 0, misses: 0 };
  }
  return data;
}

/**
 * Record an answer. A miss comes back in 1 day; each correct answer pushes it
 * out (1 -> 3 -> 7 days) and a correct answer at 7 days retires it.
 */
export function answer(data, id, correct, now = Date.now()) {
  const p = data.puzzles[id];
  if (!p) return data;
  if (!correct) {
    p.misses++;
    p.step = 0;
    p.due = now + INTERVALS[0] * DAY;
  } else if (p.step < 0 || p.step >= INTERVALS.length - 1) {
    p.step = INTERVALS.length;
    p.due = Infinity;
    p.done = true;
  } else {
    p.step++;
    p.due = now + INTERVALS[p.step] * DAY;
  }
  return data;
}

/** Puzzles to play now: due reviews first (oldest due first), then new ones, newest game first. */
export function queue(data, now = Date.now()) {
  const all = Object.values(data.puzzles).filter((p) => !p.done);
  const due = all.filter((p) => p.step >= 0 && p.due <= now).sort((a, b) => a.due - b.due);
  const fresh = all
    .filter((p) => p.step < 0)
    .sort((a, b) => (data.games[b.game]?.date ?? '').localeCompare(data.games[a.game]?.date ?? '') || a.ply - b.ply);
  return [...due, ...fresh];
}
