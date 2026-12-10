// "My games": download a player's recent public games from Lichess or Chess.com,
// find the moves where they threw away a lot of evaluation, and turn each one
// into a "find a better move" puzzle. Pure helpers here; the engine and the
// network calls are passed in, so this file is unit-tested in Node.
import { Chess } from 'chess.js';
import { scoreToCp } from './uci.js';

export const SITES = {
  lichess: { label: 'Lichess' },
  chesscom: { label: 'Chess.com' },
};

/** Eval drop (centipawns, from the mover's side) that counts as a mistake. */
export const THRESHOLD = 200;
/** Skip positions that were already this lost before the move: no lesson in them. */
export const ALREADY_LOST = -500;
/** Cap evaluations so a mate score does not dwarf everything else. */
export const CAP = 1500;
/** Opening plies skipped (book territory). */
export const SKIP_PLIES = 6;

const clamp = (v) => Math.max(-CAP, Math.min(CAP, v));

/** Normalise a username for comparisons. */
const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();

/**
 * Turn a PGN into a game record for `username`, or null when the game is not
 * standard chess, the player is not in it, or the moves do not parse.
 * Record: { id, site, url, white, black, color, opponent, date, result, uci[], san[], start }
 */
export function gameFromPgn(pgn, username, { site = 'pgn', id, url } = {}) {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    return null;
  }
  const h = chess.getHeaders();
  if (h.Variant && h.Variant !== 'Standard') return null;
  if (h.SetUp === '1' || h.FEN) return null;
  const white = h.White ?? '?';
  const black = h.Black ?? '?';
  const color = same(white, username) ? 'white' : same(black, username) ? 'black' : null;
  if (!color) return null;
  const moves = chess.history({ verbose: true });
  if (moves.length < SKIP_PLIES + 2) return null;
  const link = url ?? (/^https?:\/\//.test(h.Site ?? '') ? h.Site : h.Link) ?? null;
  return {
    id: id ?? `${site}:${link ?? `${white}-${black}-${h.Date}-${moves.length}`}`,
    site,
    url: link,
    white,
    black,
    color,
    opponent: color === 'white' ? black : white,
    date: (h.UTCDate ?? h.Date ?? '').replace(/\./g, '-'),
    result: h.Result ?? '*',
    uci: moves.map((m) => m.from + m.to + (m.promotion ?? '')),
    san: moves.map((m) => m.san),
  };
}

/** Split a multi-game PGN file into single games. */
export function splitPgn(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n(?=\[Event )/)
    .map((s) => s.trim())
    .filter((s) => s.startsWith('['));
}

/** Lichess NDJSON export (pgnInJson=true) -> game records. */
export function parseLichess(ndjson, username) {
  const out = [];
  for (const line of String(ndjson ?? '').split('\n')) {
    if (!line.trim()) continue;
    let g;
    try {
      g = JSON.parse(line);
    } catch {
      continue;
    }
    if (g.variant && g.variant !== 'standard') continue;
    if (!g.pgn) continue;
    const rec = gameFromPgn(g.pgn, username, { site: 'lichess', id: `lichess:${g.id}`, url: `https://lichess.org/${g.id}` });
    if (rec) out.push(rec);
  }
  return out;
}

/** Chess.com monthly archive JSON -> game records (standard chess only). */
export function parseChessCom(json, username) {
  const out = [];
  for (const g of json?.games ?? []) {
    if (g.rules && g.rules !== 'chess') continue;
    if (!g.pgn) continue;
    const rec = gameFromPgn(g.pgn, username, { site: 'chesscom', id: `chesscom:${g.uuid ?? g.url}`, url: g.url });
    if (rec) out.push(rec);
  }
  return out;
}

/** Newest first, at most `max`. */
export function newest(games, max) {
  return [...games].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, max);
}

/** The FEN before each ply: fens[i] is the position the i-th move was played from; fens[n] is the final one. */
export function positions(uci) {
  const chess = new Chess();
  const fens = [chess.fen()];
  for (const m of uci) {
    chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    fens.push(chess.fen());
  }
  return fens;
}

/**
 * Find the player's mistakes in a game.
 * evals[i] is the engine's view of fens[i] as { cp } from WHITE's point of view
 * (null when the position was not analysed), best[i] its best move.
 * Returns [{ ply, fen, played, best, before, after, swing }] with before/after
 * from the player's side, in centipawns.
 */
export function findMistakes(game, evals, best, { threshold = THRESHOLD } = {}) {
  const sign = game.color === 'white' ? 1 : -1;
  const mine = game.color === 'white' ? 0 : 1;
  const fens = positions(game.uci);
  const out = [];
  for (let ply = SKIP_PLIES; ply < game.uci.length; ply++) {
    if (ply % 2 !== mine) continue;
    const a = evals[ply];
    const b = evals[ply + 1];
    if (a == null || b == null || !best[ply]) continue;
    if (best[ply] === game.uci[ply]) continue;
    const before = clamp(sign * a);
    const after = clamp(sign * b);
    if (before < ALREADY_LOST) continue;
    const swing = before - after;
    if (swing < threshold) continue;
    out.push({ ply, fen: fens[ply], played: game.uci[ply], playedSan: game.san[ply], best: best[ply], before, after, swing });
  }
  return out;
}

/** An engine result (side-to-move score) as centipawns from White's side. */
export function whiteCp(score, fen) {
  const v = scoreToCp(score);
  return fen.split(' ')[1] === 'w' ? v : -v;
}

/**
 * Analyse every position a game reaches that matters for the player's moves:
 * the position before each of their moves and the one after it.
 * analyse(fen) -> { bestMove, lines:[{score}] }. Returns { evals, best }.
 * `signal.cancelled` stops early (the partial result is discarded by the caller).
 */
export async function analyseGame(game, analyse, signal = {}) {
  const fens = positions(game.uci);
  const mine = game.color === 'white' ? 0 : 1;
  const evals = new Array(fens.length).fill(null);
  const best = new Array(fens.length).fill(null);
  const need = new Set();
  for (let ply = SKIP_PLIES; ply < game.uci.length; ply++) {
    if (ply % 2 === mine) {
      need.add(ply);
      need.add(ply + 1);
    }
  }
  for (const i of [...need].sort((x, y) => x - y)) {
    if (signal.cancelled) return null;
    const fen = fens[i];
    const over = new Chess(fen);
    if (over.isGameOver()) {
      evals[i] = over.isCheckmate() ? (over.turn() === 'w' ? -CAP : CAP) : 0;
      continue;
    }
    const r = await analyse(fen);
    const top = r?.lines?.[0];
    if (!top) continue;
    evals[i] = whiteCp(top.score, fen);
    best[i] = r.bestMove;
  }
  return { evals, best };
}

/** "+1.2" style, from the player's side. */
export function pawns(cp) {
  if (Math.abs(cp) >= CAP) return cp > 0 ? 'winning' : 'lost';
  const v = cp / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
}

/** SAN for a UCI move in a position. */
export function sanOf(fen, uci) {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return uci;
  }
}

/** Move number label for a ply: "14." or "14...". */
export function moveLabel(ply) {
  return `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}`;
}

/**
 * Is `uci` a good enough answer? The engine's best move always is; another move
 * counts when it keeps within `margin` centipawns of the best move.
 * grade(fen, moves) -> engine result restricted to those moves.
 */
export async function judge(puzzle, uci, grade, margin = 50) {
  if (uci === puzzle.best) return { correct: true };
  if (uci === puzzle.played) return { correct: false, same: true };
  const r = await grade(puzzle.fen, [puzzle.best, uci]);
  const byMove = new Map((r?.lines ?? []).map((l) => [l.pv?.[0], scoreToCp(l.score)]));
  const b = byMove.get(puzzle.best);
  const m = byMove.get(uci);
  if (b == null || m == null) return { correct: false };
  return { correct: b - m <= margin };
}

/** Download the last `max` games. fetchImpl is window.fetch in the app. */
export async function download(site, username, max, fetchImpl = fetch) {
  const user = encodeURIComponent(username.trim());
  if (site === 'lichess') {
    const r = await fetchImpl(`https://lichess.org/api/games/user/${user}?max=${max}&pgnInJson=true&moves=true&clocks=false&evals=false&opening=false`, {
      headers: { Accept: 'application/x-ndjson' },
    });
    if (r.status === 404) throw new Error('Lichess could not find that player, or did not share their games without a sign-in. You can paste PGN instead.');
    if (r.status === 401 || r.status === 403) throw new Error('Lichess asked for a sign-in to download games. You can paste PGN instead.');
    if (r.status === 429) throw new Error('Lichess says too many requests. Try again in a minute.');
    if (!r.ok) throw new Error(`Lichess answered ${r.status}.`);
    return newest(parseLichess(await r.text(), username.trim()), max);
  }
  const a = await fetchImpl(`https://api.chess.com/pub/player/${user.toLowerCase()}/games/archives`);
  if (a.status === 404) throw new Error('Chess.com could not find that player.');
  if (a.status === 429) throw new Error('Chess.com says too many requests. Try again in a minute.');
  if (!a.ok) throw new Error(`Chess.com answered ${a.status}.`);
  const months = ((await a.json()).archives ?? []).slice().reverse();
  let games = [];
  for (const m of months.slice(0, 6)) {
    const r = await fetchImpl(m);
    if (!r.ok) break;
    games = games.concat(parseChessCom(await r.json(), username.trim()));
    if (games.length >= max) break;
  }
  return newest(games, max);
}
