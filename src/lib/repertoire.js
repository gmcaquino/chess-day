// "My repertoire": the player's own opening tree for White and for Black.
// One move of theirs per position, any number of opponent replies.
//
// A repertoire is { name, side, moves: { [pathKey]: uci[] } } where pathKey is
// the space-separated UCI moves leading to a position ('' for the start) and
// the array lists the moves played from it. Pure functions, unit-tested.
import { Chess } from 'chess.js';

export const SIDES = ['white', 'black'];

export function emptyRepertoire(side) {
  return { name: side === 'white' ? 'My White repertoire' : 'My Black repertoire', side, moves: {} };
}

/** A fresh { white, black } pair, keeping any saved ones. */
export function repertoires(saved = {}) {
  return Object.fromEntries(SIDES.map((s) => [s, saved?.[s]?.moves ? { ...emptyRepertoire(s), ...saved[s], side: s } : emptyRepertoire(s)]));
}

const keyOf = (path) => path.join(' ');

/** Is it the repertoire owner's move after `path` (an array of UCI moves)? */
export const isMine = (rep, path) => (path.length % 2 === 0) === (rep.side === 'white');

/** Moves stored after `path`. */
export const movesAt = (rep, path) => rep.moves[keyOf(path)] ?? [];

/**
 * Add `uci` after `path`. Your own move conflicts with a different move of
 * yours already there: returns { conflict: existingUci } and changes nothing,
 * unless `replace` is set (the old move's branch is then deleted).
 * Returns { added: true } or { exists: true }.
 */
export function addMove(rep, path, uci, { replace = false } = {}) {
  const key = keyOf(path);
  const list = rep.moves[key] ?? [];
  if (list.includes(uci)) return { exists: true };
  if (isMine(rep, path) && list.length) {
    if (!replace) return { conflict: list[0] };
    deleteBranch(rep, path, list[0]);
  }
  rep.moves[key] = [...(rep.moves[key] ?? []), uci];
  return { added: true };
}

/** Add every move of a line (UCI array) from the start. Stops at the first conflict. */
export function addLine(rep, uci) {
  for (let i = 0; i < uci.length; i++) {
    const r = addMove(rep, uci.slice(0, i), uci[i]);
    if (r.conflict) return { conflict: r.conflict, at: i };
  }
  return { added: true };
}

/** Delete `uci` after `path` and everything below it. */
export function deleteBranch(rep, path, uci) {
  const key = keyOf(path);
  const list = rep.moves[key];
  if (!list?.includes(uci)) return false;
  const below = keyOf([...path, uci]);
  for (const k of Object.keys(rep.moves)) {
    if (k === below || k.startsWith(below + ' ')) delete rep.moves[k];
  }
  const left = list.filter((m) => m !== uci);
  if (left.length) rep.moves[key] = left;
  else delete rep.moves[key];
  return true;
}

/** Every line from the start to a leaf, as UCI arrays, in tree order. */
export function lines(rep) {
  const out = [];
  const walk = (path) => {
    const next = movesAt(rep, path);
    if (!next.length) {
      if (path.length) out.push(path);
      return;
    }
    for (const m of next) walk([...path, m]);
  };
  walk([]);
  return out;
}

/** Keys of the owner's moves (path + move), the same keys Learn and Review use. */
export function myMoveKeys(rep) {
  const keys = [];
  for (const [k, list] of Object.entries(rep.moves)) {
    const path = k ? k.split(' ') : [];
    if (!isMine(rep, path)) continue;
    for (const m of list) keys.push(keyOf([...path, m]));
  }
  return keys;
}

/** Number of positions where you have a move. */
export const size = (rep) => myMoveKeys(rep).length;

function sanLine(path) {
  const c = new Chess();
  return path.map((u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
}

/** The repertoire as pseudo "openings" lines, so Learn can run on it. */
export function asOpenings(rep) {
  return lines(rep).map((uci, i) => ({ id: `rep:${rep.side}:${i}`, eco: '', name: rep.name, family: rep.name, variation: '', side: rep.side, uci, san: sanLine(uci) }));
}

/** Indented tree for display: [{ path, uci, san, label, depth, mine }] in order. */
export function treeRows(rep) {
  const rows = [];
  const walk = (path, chess, depth) => {
    const next = movesAt(rep, path);
    next.forEach((m, i) => {
      const c = new Chess(chess.fen());
      const mv = c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      const ply = path.length;
      const d = depth + (next.length > 1 && i > 0 ? 1 : 0);
      rows.push({ path, uci: m, san: mv.san, label: `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${mv.san}`, depth: next.length > 1 ? depth + 1 : depth, mine: isMine(rep, path) });
      walk([...path, m], c, next.length > 1 ? depth + 1 : d);
    });
  };
  walk([], new Chess(), 0);
  return rows;
}

/** PGN movetext with variations: the first move at each branch is the main line. */
export function toPgn(rep) {
  const out = [];
  const emit = (path, chess, needNumber) => {
    const next = movesAt(rep, path);
    if (!next.length) return;
    const ply = path.length;
    const num = Math.floor(ply / 2) + 1;
    const white = ply % 2 === 0;
    const sanOf = (m) => new Chess(chess.fen()).move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }).san;
    const head = (m, forceNumber) => (white ? `${num}. ${sanOf(m)}` : forceNumber ? `${num}... ${sanOf(m)}` : sanOf(m));
    const [main, ...alts] = next;
    out.push(head(main, needNumber));
    for (const alt of alts) {
      out.push('(');
      out.push(head(alt, true));
      const c = new Chess(chess.fen());
      c.move({ from: alt.slice(0, 2), to: alt.slice(2, 4), promotion: alt[4] });
      emit([...path, alt], c, false);
      out.push(')');
    }
    const c = new Chess(chess.fen());
    c.move({ from: main.slice(0, 2), to: main.slice(2, 4), promotion: main[4] });
    emit([...path, main], c, alts.length > 0);
  };
  emit([], new Chess(), false);
  const text = out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
  return `[Event "${rep.name.replace(/"/g, "'")}"]\n[Result "*"]\n\n${text} *\n`;
}

/** Split PGN movetext into tokens: moves, '(' and ')'. Comments, NAGs, numbers and results are dropped. */
export function tokens(pgn) {
  const body = String(pgn ?? '')
    .replace(/^\s*\[[^\]]*\]\s*$/gm, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/;[^\n]*/g, ' ')
    .replace(/\(/g, ' ( ')
    .replace(/\)/g, ' ) ');
  return body
    .split(/\s+/)
    .map((t) => t.replace(/^\d+\.(\.\.)?/, '').replace(/[!?]+$/, ''))
    .filter((t) => t && !/^\$\d+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t) && !/^\d+\.+$/.test(t));
}

/**
 * Import PGN (with variations) into `rep`. Your moves that clash with one you
 * already have are skipped and counted. Returns { added, conflicts, errors }.
 */
export function importPgn(rep, pgn) {
  const stats = { added: 0, conflicts: 0, errors: 0 };
  // path: moves so far on the current line (null once the line can't go on);
  // last: the path before the last move, where a variation starts.
  let path = [];
  let last = null;
  const stack = [];
  for (const t of tokens(pgn)) {
    if (t === '(') {
      stack.push({ path, last });
      path = last;
      last = null;
      continue;
    }
    if (t === ')') {
      const f = stack.pop();
      if (f) ({ path, last } = f);
      continue;
    }
    if (!path) continue;
    const c = new Chess();
    for (const u of path) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    let mv;
    try {
      mv = c.move(t);
    } catch {
      stats.errors++;
      last = path;
      path = null;
      continue;
    }
    const uci = mv.from + mv.to + (mv.promotion ?? '');
    const r = addMove(rep, path, uci);
    last = path;
    if (r.conflict) {
      stats.conflicts++;
      path = null;
      continue;
    }
    if (r.added) stats.added++;
    path = [...path, uci];
  }
  return stats;
}
