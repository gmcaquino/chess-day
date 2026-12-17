// Versioned save data in browser localStorage. Everything a player has done
// lives in one JSON document, so it can later be uploaded to an account
// (KAN-63) without loss. Pure functions take a Storage-like object so they
// are testable in Node.

import { seedRating } from './rating.js';

export const STORAGE_KEY = 'chess-day';
export const SCHEMA_VERSION = 1;
export const AREAS = ['openings', 'midgame', 'checkmate', 'tactics'];
export const DEFAULT_RATING = 1200;

/** A fresh save for a new player. */
export function defaultSave() {
  return {
    version: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    onboarded: false,
    seedElo: null, // the official rating the player entered, if any
    seedSource: null, // 'lichess' | 'chesscom' | 'fide' | 'uscf' | 'other'
    ratings: Object.fromEntries(AREAS.map((a) => [a, { rating: DEFAULT_RATING, games: 0, history: [] }])),
    openings: { studyList: [], progress: {}, learned: {}, reviews: {} }, // progress: { [openingId]: { walkthroughs, drills, lastPracticed, bestStreak } }; learned: { [uci path key]: timestamp } (Learn mode); reviews: { [key]: { step, due } }
    midgame: { reviews: [] }, // spaced-repetition queue: [{ id, due, interval, ease, reps }]
    checkmate: { patternsSeen: {}, reviews: [] }, // patternsSeen: { [theme]: { solved, failed } }; reviews: missed puzzles, as in midgame
    tactics: { themesSeen: {}, reviews: [] }, // as checkmate, keyed by tactic theme; difficulty: 'easier' | 'normal' | 'harder' once chosen
    repertoire: {}, // My repertoire: { white: { name, side, moves: { [pathKey]: uci[] } }, black: ... }
    endgames: {}, // Endgame practice: { [id]: { tries, wins, last } }
    vision: { best: {}, runs: 0 }, // Board vision: best: { 'mode:orientation': most correct in one run }
    rush: { runs: {}, best: {} }, // Puzzle Streak / Rush: runs: { [mode]: [{ score, t }] } (last 200), best: { [mode]: all-time best }
    solved: {}, // { [puzzleId]: lastSeenTimestamp } to avoid repeats
    activity: {}, // { 'YYYY-MM-DD': results that day } for the daily streak
    settings: { coordinates: true, showDests: true, animation: true, sounds: false, autoQueen: false, dailyGoal: 10, boardTheme: 'glacier', learnBatch: 10, voice: true, voiceListen: false }, // preferences
  };
}

/**
 * Upgrade older saves step by step. Each entry turns version N into N+1.
 * Add one per schema change; never edit an old step.
 */
export const migrations = {
  // 0: saves written before versioning (none shipped yet); start fresh but keep any ratings.
  0: (old) => ({ ...defaultSave(), ratings: { ...defaultSave().ratings, ...(old.ratings || {}) } }),
};

/** Bring any parsed save up to the current version and fill missing fields. */
export function migrate(data) {
  if (!data || typeof data !== 'object') return defaultSave();
  let save = data;
  let v = Number.isInteger(save.version) ? save.version : 0;
  if (v > SCHEMA_VERSION) return save; // written by a newer app; leave untouched
  while (v < SCHEMA_VERSION) {
    save = { ...migrations[v](save), version: v + 1 };
    v++;
  }
  const newTactics = !save.ratings?.tactics;
  save = fillDefaults(save, defaultSave());
  // Tactics arrived after launch: seed it from the onboarding rating, as the other areas were.
  if (newTactics && save.onboarded) {
    save.ratings.tactics.rating = seedRating(Number.isFinite(save.seedElo) ? save.seedElo : undefined, save.seedSource ?? undefined);
  }
  return save;
}

function fillDefaults(value, defaults) {
  if (Array.isArray(defaults)) return Array.isArray(value) ? value : defaults;
  if (defaults && typeof defaults === 'object') {
    const out = { ...value };
    for (const [k, d] of Object.entries(defaults)) {
      out[k] = k in out ? fillDefaults(out[k], d) : d;
    }
    return out;
  }
  return value === undefined ? defaults : value;
}

/** Read the save; never throws (private mode, corrupt JSON and so on give a fresh save). */
export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return raw ? migrate(JSON.parse(raw)) : defaultSave();
  } catch {
    return defaultSave();
  }
}

/** Write the save. Returns false if storage is unavailable or full. */
export function writeSave(save, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Export as a JSON string (backup, or upload to an account later). */
export function exportSave(save) {
  return JSON.stringify(save, null, 2);
}

/** Import from a JSON string; throws on invalid input. */
export function importSave(json) {
  const data = JSON.parse(json);
  if (!data || typeof data !== 'object' || !data.ratings) throw new Error('Not a Chess Day save file');
  return migrate(data);
}

/** Remove everything (start over). */
export function clearSave(storage = globalThis.localStorage) {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
