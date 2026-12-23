// The opening book as a move tree, for Learn's "How would you like to proceed?"
// choices and the drill's variation switching. Positions are keyed by the UCI
// moves that lead to them ("e2e4 c7c5"; '' is the start), like learned moves.
import { Chess } from 'chess.js';
import { moveShare } from './data/popularity.js';

/**
 * Index the openings data: Map(key -> { moves: Map(uci -> { lines, opening }) , exact }).
 * `lines` counts the dataset lines through that move; `opening` is the shortest
 * named line through it (the name a player would know it by); `exact` is the
 * dataset line ending at that position, if any.
 */
export function bookIndex(openings) {
  const index = new Map();
  const at = (key) => {
    if (!index.has(key)) index.set(key, { moves: new Map(), exact: null });
    return index.get(key);
  };
  for (const o of openings) {
    for (let i = 0; i < o.uci.length; i++) {
      const node = at(o.uci.slice(0, i).join(' '));
      const m = node.moves.get(o.uci[i]) ?? { lines: 0, opening: o };
      m.lines++;
      if (o.uci.length < m.opening.uci.length) m.opening = o;
      node.moves.set(o.uci[i], m);
    }
    const end = at(o.uci.join(' '));
    if (!end.exact || o.uci.length < end.exact.uci.length) end.exact = o;
  }
  return index;
}

const keyOf = (moves) => moves.join(' ');

/** Is `uci` a book move after `moves`? */
export function isBookMove(index, moves, uci) {
  return Boolean(index.get(keyOf(moves))?.moves.has(uci));
}

/**
 * The book moves after `moves`, most played first:
 * [{ uci, san, label ('2.Nf3'), name, lines, share (percent or null), main }].
 * `share` comes from the popularity data (share of master games); without it
 * the order falls back to how many book lines go through the move, and the
 * first one is marked as the main line.
 */
export function bookOptions(index, moves, popularity = {}) {
  const node = index.get(keyOf(moves));
  if (!node) return [];
  const chess = new Chess();
  for (const u of moves) chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  const ply = moves.length;
  const key = keyOf(moves);
  const out = [...node.moves].map(([uci, m]) => {
    const san = new Chess(chess.fen()).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
    return { uci, san, label: `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${san}`, name: m.opening.name, lines: m.lines, share: moveShare(popularity, key, uci) };
  });
  out.sort((a, b) => (b.share ?? -1) - (a.share ?? -1) || b.lines - a.lines);
  out.forEach((o, i) => (o.main = i === 0 && out.length > 1));
  return out;
}

/**
 * An opening object for the moves played so far, for the drill and the
 * walkthrough: the dataset line itself when one ends here, otherwise the
 * named line it belongs to with these exact moves.
 */
export function lineAt(index, moves) {
  const node = index.get(keyOf(moves));
  if (node?.exact) return node.exact;
  const parent = index.get(keyOf(moves.slice(0, -1)))?.moves.get(moves.at(-1))?.opening;
  const chess = new Chess();
  const san = moves.map((u) => chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
  const base = parent ?? { id: `path:${keyOf(moves)}`, eco: '', name: 'Your line', family: '' };
  return { ...base, uci: [...moves], san };
}

/**
 * The line a drill switches to when a book move leaves the current line:
 * follow the most-travelled book moves from there to the end of the book.
 */
export function mainContinuation(index, moves) {
  const path = [...moves];
  for (;;) {
    const node = index.get(keyOf(path));
    if (!node || !node.moves.size) break;
    const [uci] = [...node.moves].sort((a, b) => b[1].lines - a[1].lines)[0];
    path.push(uci);
  }
  return lineAt(index, path);
}

/**
 * The opponent's replies the player could have faced instead of the last move,
 * when that move was the opponent's and was one of several book replies
 * (Learn plays the most common one for you). Otherwise []. `side` is 'white' | 'black';
 * moves before `base` (the opening's own moves) never count.
 */
export function otherReplies(index, moves, side, base = 0, popularity = {}) {
  const i = moves.length - 1;
  if (i < base || i < 0) return [];
  const theirs = i % 2 === (side === 'white' ? 1 : 0);
  if (!theirs) return [];
  const opts = bookOptions(index, moves.slice(0, -1), popularity);
  return opts.length > 1 ? opts.map((o) => ({ ...o, played: o.uci === moves[i] })) : [];
}
