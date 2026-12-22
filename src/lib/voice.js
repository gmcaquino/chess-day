// Voice moves: turn what the browser's speech recognition heard ("knight f3",
// "e takes d5", "castles kingside", "e8 queen") into a legal move. Pure parsing
// helpers for tests, plus a thin wrapper over the Web Speech API.
import { Chess } from 'chess.js';

const PIECE_WORDS = {
  n: ['knight', 'knights', 'night', 'nights', 'nite', 'horse'],
  b: ['bishop', 'bishops'],
  r: ['rook', 'rooks', 'rock', 'rocks', 'brook', 'ruck'],
  q: ['queen', 'queens'],
  k: ['king', 'kings'],
  p: ['pawn', 'pawns', 'pond', 'porn'],
};
const FILE_WORDS = {
  a: ['a', 'ay', 'alpha'],
  b: ['b', 'bee', 'be', 'bravo'],
  c: ['c', 'see', 'sea', 'si', 'charlie'],
  d: ['d', 'dee', 'delta', 'the'],
  e: ['e', 'ee', 'echo'],
  f: ['f', 'ef', 'eff', 'foxtrot'],
  g: ['g', 'gee', 'jee', 'golf'],
  h: ['h', 'aitch', 'age', 'etch', 'hotel'],
};
// Rank words. The short homophones ("to", "for", "won", "ate") only count right after a file.
const RANK_WORDS = {
  1: ['1', 'one', 'won', 'first'],
  2: ['2', 'two', 'to', 'too', 'second'],
  3: ['3', 'three', 'tree', 'free', 'third'],
  4: ['4', 'four', 'for', 'fore', 'fourth'],
  5: ['5', 'five', 'fifth'],
  6: ['6', 'six', 'sex', 'sticks', 'sixth'],
  7: ['7', 'seven', 'seventh'],
  8: ['8', 'eight', 'ate', 'eighth'],
};
const LONE_RANK = new Set(['1', '2', '3', '4', '5', '6', '7', '8', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']);
// Words recognisers sometimes write for a whole square.
const SQUARE_WORDS = { before: 'b4', be4: 'b4', bee4: 'b4', seafour: 'c4', defour: 'd4', ef4: 'f4', eat: 'e8', eighty: 'a8' };

const lookup = (table) => Object.fromEntries(Object.entries(table).flatMap(([k, words]) => words.map((w) => [w, k])));
const PIECE = lookup(PIECE_WORDS);
const FILE = lookup(FILE_WORDS);
const RANK = lookup(RANK_WORDS);

/** Split a transcript into tokens: { piece } | { square } | { file } | { rank } | { castle } | { promote }. */
export function tokens(text) {
  const out = [];
  let raw = String(text ?? '')
    .replace(/[,.!?;:"]/g, ' ')
    .replace(/\b0-0-0\b|\bo-o-o\b/gi, ' __long ')
    .replace(/\b0-0\b|\bo-o\b/gi, ' __short ')
    .split(/\s+/)
    .filter(Boolean);
  // SAN written by the recogniser ("Nf3", "exd5", "Qxe7+", "e8=Q"); case matters for b/B.
  const san = /^([NBRQK])?([a-h])?([1-8])?[x:]?([a-h][1-8])(?:=?([NBRQnbrq]))?[+#]?$/;
  for (let i = 0; i < raw.length; i++) {
    const word = raw[i];
    const m = word.match(san);
    if (m && (m[1] || m[2] || m[3] || m[5] || word.length === 2)) {
      if (m[1]) out.push({ piece: m[1].toLowerCase() });
      if (m[2]) out.push({ file: m[2] });
      if (m[3]) out.push({ rank: m[3] });
      out.push({ square: m[4] });
      if (m[5]) out.push({ promote: m[5].toLowerCase() });
      continue;
    }
    const w = word.toLowerCase().replace(/'s$/, '');
    const next = raw[i + 1]?.toLowerCase();
    if (w === '__short' || w === '__long') out.push({ castle: w === '__short' ? 'k' : 'q' });
    else if (SQUARE_WORDS[w]) out.push({ square: SQUARE_WORDS[w] });
    else if (/^[a-h][1-8]$/.test(w)) out.push({ square: w });
    else if (FILE[w] && next && RANK[next]) {
      out.push({ square: FILE[w] + RANK[next] });
      i++;
    } else if (/^[a-h]-?[1-8]$/.test(w)) out.push({ square: w.replace('-', '') });
    else if (/^(castle|castles|castling|castled)$/.test(w)) out.push({ castle: '' });
    else if (/^(kingside|short)$/.test(w)) out.push({ side: 'k' });
    else if (/^(queenside|long)$/.test(w)) out.push({ side: 'q' });
    else if ((w === 'king' || w === 'queen') && next === 'side') {
      out.push({ side: w[0] });
      i++;
    } else if (PIECE[w]) out.push({ piece: PIECE[w] });
    else if (/^(promote|promotes|promoting|promotion|equals|=)$/.test(w)) out.push({ promote: '' });
    else if (FILE[w] && w !== 'the' && w !== 'a') out.push({ file: FILE[w] });
    else if (LONE_RANK.has(w)) out.push({ rank: RANK[w] });
    // Everything else ("takes", "to", "check", "pawn to", filler) is ignored.
  }
  return out;
}

const toMove = (m) => ({ from: m.from, to: m.to, promotion: m.promotion, san: m.san, piece: m.piece });

/**
 * Match a transcript to the legal moves of `fen`.
 * Returns { move } for exactly one match, { ambiguous: [moves] } for several, or { none: true }.
 * Moves are { from, to, promotion?, san }. A promotion with no piece said comes back
 * with promotion undefined, so the board can ask which piece.
 */
export function parseMove(text, fen) {
  let legal;
  try {
    legal = new Chess(fen).moves({ verbose: true });
  } catch {
    return { none: true };
  }
  const t = tokens(text);
  const castle = t.find((x) => 'castle' in x);
  if (castle) {
    const side = castle.castle || t.find((x) => x.side)?.side;
    const flag = { k: 'k', q: 'q' };
    const fits = legal.filter((m) => (side ? m.flags.includes(flag[side]) : m.flags.includes('k') || m.flags.includes('q')));
    return settle(fits);
  }
  const squares = t.filter((x) => x.square).map((x) => x.square);
  if (!squares.length) return { none: true };
  const to = squares.at(-1);
  const from = squares.length > 1 ? squares.at(-2) : null;
  const lastSquareAt = t.findLastIndex((x) => x.square);
  const before = t.slice(0, lastSquareAt);
  const after = t.slice(lastSquareAt + 1);
  const piece = before.find((x) => x.piece)?.piece ?? null;
  const fromFile = before.filter((x) => x.file).at(-1)?.file ?? null;
  const fromRank = before.filter((x) => x.rank).at(-1)?.rank ?? null;
  const promoteTo = after.find((x) => x.piece && x.piece !== 'k' && x.piece !== 'p')?.piece ?? t.find((x) => x.promote)?.promote ?? null;

  let fits = legal.filter((m) => m.to === to);
  // "e to e4" can read as e2-e4; if that from-square doesn't fit, keep just its file.
  if (from) fits = fits.some((m) => m.from === from) ? fits.filter((m) => m.from === from) : fits.filter((m) => m.from[0] === from[0]);
  if (piece) fits = fits.filter((m) => m.piece === piece);
  if (fromFile) fits = fits.filter((m) => m.from[0] === fromFile);
  if (fromRank) fits = fits.filter((m) => m.from[1] === fromRank);
  // "e4" alone means a pawn, as in notation; fall back to any piece if no pawn can go there.
  if (!piece && !from) {
    const pawns = fits.filter((m) => m.piece === 'p');
    if (pawns.length) fits = pawns;
  }
  if (promoteTo) {
    const promo = fits.filter((m) => m.promotion === promoteTo);
    if (promo.length) fits = promo;
  }
  return settle(fits);
}

function settle(fits) {
  // Promotions to different pieces on the same squares are one move; the board asks which piece.
  const seen = new Map();
  for (const m of fits) {
    const key = m.from + m.to;
    if (!seen.has(key)) seen.set(key, { ...toMove(m), promotion: fits.filter((f) => f.from + f.to === key).length > 1 ? undefined : m.promotion });
  }
  const list = [...seen.values()];
  if (list.length === 1) return { move: list[0] };
  if (list.length > 1) return { ambiguous: list };
  return { none: true };
}

/** The square named in a transcript ("e4", "echo four", "E 4"), or null. */
export function parseSquare(text) {
  const sq = tokens(text).find((x) => x.square);
  return sq ? sq.square : null;
}

/** Best result over several recogniser alternatives: a single move beats a choice beats nothing. */
export function bestMove(alternatives, fen) {
  let best = null;
  for (const text of alternatives) {
    const r = parseMove(text, fen);
    if (r.move) return { ...r, heard: text };
    if (r.ambiguous && !best) best = { ...r, heard: text };
  }
  return best ?? { none: true, heard: alternatives[0] ?? '' };
}

/**
 * A move from a partial (still being spoken) transcript, or null to wait for more.
 * Only the top alternative counts, and only when it is one move that can't be the start
 * of a longer phrase: a pawn move or castling, or a piece move with the piece or the
 * from-square said, and never a promotion whose piece hasn't been said yet.
 */
export function quickMove(alternatives, fen) {
  const text = alternatives[0];
  if (!text) return null;
  const r = parseMove(text, fen);
  if (!r.move) return null;
  const m = r.move;
  if (m.san.includes('=') && !m.promotion) return null;
  const t = tokens(text);
  const named = m.piece === 'p' || m.san.startsWith('O-O') || t.some((x) => x.piece) || t.filter((x) => x.square).length > 1;
  return named ? m : null;
}

/** A square from a partial transcript (top alternative only), or null. */
export function quickSquare(alternatives) {
  return alternatives[0] ? parseSquare(alternatives[0]) : null;
}

const words = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean);

/**
 * Feed one speech result through: partial results go to `oninterim` (which returns true
 * when it acted), final ones to `onresult`. Once a phrase has been acted on, only the words
 * spoken after that point are passed on, and its final result is checked quietly
 * (through `oninterim`) so the same answer isn't given twice.
 * `used` maps result index -> words already acted on.
 */
export function feedResult(result, index, used, { onresult, oninterim }) {
  const skip = used.get(index) ?? 0;
  const full = [...result].map((a) => words(a.transcript));
  const alts = full.map((w) => w.slice(skip).join(' ')).filter(Boolean);
  if (!alts.length) return;
  if (result.isFinal && !skip) {
    onresult(alts);
    return;
  }
  if (oninterim && oninterim(alts)) used.set(index, Math.max(skip, full[0]?.length ?? 0));
}

/** Is speech recognition available in this browser? */
export function speechSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Start listening. Calls oninterim(alternatives[]) as words arrive (return true once it has
 * acted on them), onresult(alternatives[]) for each final phrase not already acted on,
 * onend() when the recogniser stops, onerror(code) on errors. Returns stop().
 */
export function listen({ continuous = false, onresult, oninterim = null, onend = () => {}, onerror = () => {} }) {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rec = new Rec();
  rec.lang = 'en-US';
  rec.continuous = continuous;
  rec.interimResults = Boolean(oninterim);
  rec.maxAlternatives = 5;
  const used = new Map();
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) feedResult(e.results[i], i, used, { onresult, oninterim });
  };
  rec.onerror = (e) => onerror(e.error);
  rec.onend = () => onend();
  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      /* already stopped */
    }
  };
}
