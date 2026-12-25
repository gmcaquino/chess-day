// Browsing and choosing openings (data from public/data/openings.json).
import { loadOpenings } from './data/openings.js';

let cached;
/** Load the openings file once per session. */
export function getOpenings() {
  cached ||= loadOpenings().catch((e) => {
    cached = undefined;
    throw e;
  });
  return cached;
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019]/g, '').replace(/[^a-z0-9 ]/g, ' ');

/**
 * Search lines by name, family, ECO code or moves ("e4 c5").
 * Every word must match. Shorter lines (main lines) come first.
 */
export function searchOpenings(openings, query, limit = 50) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = openings.filter((o) => {
    const hay = norm(`${o.name} ${o.eco} ${o.san.join(' ')}`);
    return words.every((w) => hay.includes(w));
  });
  return hits.sort((a, b) => a.san.length - b.san.length || a.name.localeCompare(b.name)).slice(0, limit);
}

/** All lines of a family, main lines first. */
export function linesOfFamily(openings, family) {
  return openings.filter((o) => o.family === family).sort((a, b) => a.san.length - b.san.length || a.name.localeCompare(b.name));
}

/**
 * A family's rows as its list shows them: `top`, the `n` most played with
 * different names (each name's most played row), and `rest`, every other row.
 * Fewer than `n` names are filled up with the next most played rows.
 * `lines` comes in linesOfFamily order, which `rest` keeps. `games` is
 * popularity.json's `lines` ({} when it couldn't be loaded).
 */
export function splitFamily(lines, games = {}, n = 5) {
  const ranked = [...lines].sort(
    (a, b) => (games[b.id] ?? 0) - (games[a.id] ?? 0) || a.san.length - b.san.length || a.name.localeCompare(b.name) || a.id - b.id,
  );
  const names = new Set();
  const picked = new Set(ranked.filter((l) => !names.has(l.name) && names.add(l.name)).slice(0, n));
  for (const l of ranked) {
    if (picked.size >= n) break;
    picked.add(l);
  }
  return { top: ranked.filter((l) => picked.has(l)), rest: lines.filter((l) => !picked.has(l)) };
}

/** A family's rows in the order its list shows them: the top ones, then the rest. */
export function familyOrder(lines, games) {
  const { top, rest } = splitFamily(lines, games);
  return [...top, ...rest];
}

/** The line after `id` in `lines`, wrapping round; null if there is no other line or `id` isn't there. */
export function nextInList(lines, id) {
  const i = lines.findIndex((l) => l.id === id);
  return i < 0 || lines.length < 2 ? null : lines[(i + 1) % lines.length];
}

/** Toggle an opening id in a study list (returns a new array). */
export function toggleStudy(list, id) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Moves as numbered text: "1. e4 c5 2. Nf3". */
export function movesText(san) {
  return san.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m}` : m)).join(' ');
}

/** Common opening families for the Browse shortcuts, in display order. */
export const POPULAR_FAMILIES = [
  'Italian Game', 'Ruy Lopez', 'Scotch Game', 'Sicilian Defense', 'French Defense', 'Caro-Kann Defense',
  'Scandinavian Defense', "Queen's Gambit Declined", 'Slav Defense', "King's Indian Defense", 'London System', 'English Opening',
];

/** The popular families present in the data, in display order. */
export function popularFamilies(families, names = POPULAR_FAMILIES) {
  const have = new Set(families.map((f) => f.name));
  return names.filter((n) => have.has(n));
}

/** The line as a small PGN with Event, Opening, ECO and Result tags. */
export function linePgn(line) {
  const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return [
    `[Event "${esc(line.name)}"]`,
    `[Opening "${esc(line.name)}"]`,
    `[ECO "${esc(line.eco)}"]`,
    '[Result "*"]',
    '',
    `${movesText(line.san)} *`,
    '',
  ].join('\n');
}
