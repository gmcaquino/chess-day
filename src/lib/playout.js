// "Play it out": keep playing a puzzle position against Stockfish.
// Pure helpers (strength mapping, game end, result text, PGN) for tests.
import { Chess } from 'chess.js';

/**
 * Engine strengths. Stockfish's Skill Level weakens its choice of move; short
 * move times and depth caps keep replies around a second even on phones.
 */
export const STRENGTHS = [
  { id: '1000', label: '1000', skill: 0, depth: 3, movetime: 150 },
  { id: '1400', label: '1400', skill: 4, depth: 6, movetime: 300 },
  { id: '1800', label: '1800', skill: 9, depth: 9, movetime: 500 },
  { id: '2200', label: '2200', skill: 15, depth: 12, movetime: 700 },
  { id: 'max', label: 'Max', skill: 20, depth: 18, movetime: 1000 },
];
export const DEFAULT_STRENGTH = '1400';

/** Engine options for a strength id (unknown ids fall back to the default). */
export function strengthFor(id) {
  return STRENGTHS.find((s) => s.id === id) ?? STRENGTHS.find((s) => s.id === DEFAULT_STRENGTH);
}

/**
 * Has the game ended? Returns null while it goes on, else
 * { result: '1-0' | '0-1' | '1/2-1/2', reason }.
 */
export function gameEnd(chess) {
  if (chess.isCheckmate()) return { result: chess.turn() === 'w' ? '0-1' : '1-0', reason: 'checkmate' };
  if (chess.isStalemate()) return { result: '1/2-1/2', reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { result: '1/2-1/2', reason: 'insufficient material' };
  if (chess.isThreefoldRepetition()) return { result: '1/2-1/2', reason: 'repetition' };
  if (chess.isDraw()) return { result: '1/2-1/2', reason: 'fifty-move rule' };
  return null;
}

/** The result string when `color` resigns. */
export function resignResult(color) {
  return color === 'white' ? '0-1' : '1-0';
}

/** Did `color` win, draw or lose under `result`? */
export function outcomeFor(result, color) {
  if (result === '1/2-1/2') return 'draw';
  if (result === '*') return null;
  return (result === '1-0') === (color === 'white') ? 'win' : 'loss';
}

/** Advantage (centipawns, player's side) that counts as "winning". */
export const WINNING = 200;

/**
 * One-line summary. startCp / endCp: engine evals from the player's side at the
 * start and at the end (endCp may be null when unknown).
 */
export function summary({ result, reason, color, startCp, endCp, resigned = false, stopped = false }) {
  const o = outcomeFor(result, color);
  const wasWinning = startCp != null && startCp >= WINNING;
  if (o === 'win') return wasWinning ? 'You converted the advantage and won.' : 'You won.';
  if (o === 'loss') {
    if (resigned) return wasWinning ? 'You resigned a position that started winning.' : 'You resigned.';
    return wasWinning ? `Lost by ${reason}: the advantage slipped away.` : `Lost by ${reason}.`;
  }
  if (o === 'draw') return wasWinning ? `Drawn (${reason}): the advantage slipped away.` : `Drawn (${reason}).`;
  if (stopped && endCp != null) {
    if (wasWinning) return endCp >= WINNING ? 'Stopped with the advantage kept.' : 'Stopped: the advantage slipped away.';
    return endCp >= WINNING ? 'Stopped in a winning position.' : 'Stopped.';
  }
  return 'Stopped.';
}

/** PGN of a game that started from `fen`. */
export function pgnFrom(fen, san, result = '*', date = new Date()) {
  const chess = new Chess(fen);
  for (const m of san) chess.move(m);
  const d = date.toISOString().slice(0, 10).replace(/-/g, '.');
  chess.setHeader('Event', 'Chess Day play-out');
  chess.setHeader('Date', d);
  chess.setHeader('Result', result);
  let pgn = chess.pgn();
  // chess.js adds SetUp/FEN for a custom start; make sure the result closes the movetext.
  if (!pgn.trim().endsWith(result)) pgn = `${pgn.trim()} ${result}`;
  return pgn;
}
