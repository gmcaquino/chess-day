// Learn mode for openings: play an opening on the board and carry on into its
// next variation. Pure functions over the openings dataset (lines with `uci`
// arrays), so the flow is testable without a board.
//
// Learned moves are keyed by the moves that lead to them, as a space-separated
// UCI string ending in the move itself ("e2e4 e7e5 g1f3"). The same key works
// for every opening that shares those moves, and the reviews ticket schedules
// on it too.
import { Chess } from 'chess.js';

/** Moves per Learn session (Settings choice). */
export const LEARN_BATCH_CHOICES = [5, 10, 20];

/** Opening tree of `root` and every dataset line that extends it: { children: Map(uci -> node), count }. */
export function learnTree(openings, root) {
  const prefix = root.uci;
  const node = () => ({ children: new Map(), count: 0 });
  const tree = node();
  for (const o of openings) {
    if (o.uci.length < prefix.length || !prefix.every((u, i) => o.uci[i] === u)) continue;
    let n = tree;
    n.count++;
    for (const u of o.uci) {
      if (!n.children.has(u)) n.children.set(u, node());
      n = n.children.get(u);
      n.count++;
    }
  }
  return tree;
}

/** Does the player (studying `side`) make the move at ply index `i`? */
export const isPlayerPly = (i, side) => i % 2 === (side === 'white' ? 0 : 1);

/**
 * Every line to learn, as UCI arrays, in teaching order. The player's moves
 * follow one repertoire choice (the reply with the most book lines under it);
 * each of the opponent's book replies becomes its own line, most popular first.
 */
export function learnPaths(tree, side, max = 300) {
  const out = [];
  const walk = (n, path) => {
    if (out.length >= max) return;
    const kids = [...n.children.entries()].sort((a, b) => b[1].count - a[1].count);
    if (!kids.length) return void out.push(path);
    if (isPlayerPly(path.length, side)) walk(kids[0][1], [...path, kids[0][0]]);
    else for (const [u, child] of kids) walk(child, [...path, u]);
  };
  walk(tree, []);
  return out;
}

/** Key of the move at ply index `i` of a path. */
export const moveKey = (path, i) => path.slice(0, i + 1).join(' ');

/** Ply indexes of the player's moves in a path that are not learned yet. */
export function unlearnedPlies(path, side, learned = {}) {
  const out = [];
  for (let i = 0; i < path.length; i++) if (isPlayerPly(i, side) && !learned[moveKey(path, i)]) out.push(i);
  return out;
}

/** Index of the next path with something left to learn, or -1 when the opening is learned. */
export function nextPathIndex(paths, side, learned = {}) {
  return paths.findIndex((p) => unlearnedPlies(p, side, learned).length > 0);
}

/** Where a new path splits from the previous one: the length of their common start (0 with no previous path). */
export function branchPoint(prev, next) {
  if (!prev) return 0;
  let i = 0;
  while (i < prev.length && i < next.length && prev[i] === next[i]) i++;
  return i;
}

/** SAN of every move in a UCI path. */
export function pathSan(path) {
  const c = new Chess();
  return path.map((u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
}

/** "5...a6" style label for ply index `i`. */
export const plyLabel = (i, san) => `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '...'}${san}`;

/**
 * Banner for starting `next` after `prev`, or '' for the first path.
 * "New branch: after 5.Nc3, Black can also play 5...e5".
 */
export function branchNote(prev, next) {
  if (!prev) return '';
  const p = branchPoint(prev, next);
  if (p >= next.length) return '';
  const san = pathSan(next);
  const who = p % 2 === 0 ? 'White' : 'Black';
  if (p === 0) return `New branch: ${who} can also start with ${plyLabel(0, san[0])}`;
  return `New branch: after ${plyLabel(p - 1, san[p - 1])}, ${who} can also play ${plyLabel(p, san[p])}`;
}

/** Positions along a path: [{ fen, lastMove }] for ply 0..path.length. */
export function pathPositions(path) {
  const c = new Chess();
  const out = [{ fen: c.fen(), lastMove: undefined }];
  for (const u of path) {
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    out.push({ fen: c.fen(), lastMove: [u.slice(0, 2), u.slice(2, 4)] });
  }
  return out;
}

/** How many of the player's moves in the whole opening are learned: { learned, total }. */
export function openingProgress(paths, side, learned = {}) {
  const keys = new Set();
  for (const p of paths) for (let i = 0; i < p.length; i++) if (isPlayerPly(i, side)) keys.add(moveKey(p, i));
  let n = 0;
  for (const k of keys) if (learned[k]) n++;
  return { learned: n, total: keys.size };
}

/**
 * The book options Learn offers at ply `ply`: inside the opening's own moves
 * (`prefix`, its UCI array) only that move, so the player can't leave the line
 * there; after them, every option.
 */
export function learnOptions(options, prefix, ply) {
  if (ply >= prefix.length) return options;
  return options.filter((o) => o.uci === prefix[ply]).map((o) => ({ ...o, main: false }));
}

/** The move the app plays by itself at ply `ply`: the opponent's first option, never one of the player's. */
export function autoReply(options, ply, side) {
  return isPlayerPly(ply, side) ? null : (options[0]?.uci ?? null);
}

/** The arrow for the player's next move (the repertoire move, else the first option), until it is learned. */
export function learnArrow(paths, moves, side, options, learned = {}) {
  if (!isPlayerPly(moves.length, side)) return [];
  const rep = paths.find((p) => p.length > moves.length && moves.every((u, i) => p[i] === u))?.[moves.length];
  const uci = options.some((o) => o.uci === rep) ? rep : options[0]?.uci;
  if (!uci || learned[moveKey([...moves, uci], moves.length)]) return [];
  return [{ orig: uci.slice(0, 2), dest: uci.slice(2, 4), brush: 'green' }];
}

/** The key to record as learned when the last move of `path` is played, or null (opponent's move, or already learned). */
export function newLearnedKey(path, side, learned = {}) {
  const i = path.length - 1;
  const key = moveKey(path, i);
  return isPlayerPly(i, side) && !learned[key] ? key : null;
}

/**
 * How many moves stay on the board when going back to `n`. Inside the opening's
 * own moves (`base` of them) you always land on your own turn, so as Black
 * White's first move stays.
 */
export function backTarget(n, side, base) {
  if (!base) return Math.max(0, n);
  const t = n < base && !isPlayerPly(n, side) ? n - 1 : n;
  return Math.max(side === 'white' ? 0 : 1, t);
}
