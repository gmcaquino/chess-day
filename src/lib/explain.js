// Plain-language explanations for a candidate move, built from the engine's
// evaluation and main line.
import { Chess } from 'chess.js';
import { formatScore } from './uci.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: 'a pawn', n: 'a knight', b: 'a bishop', r: 'a rook', q: 'the queen' };

/** Material from `color`'s point of view ('w' | 'b'). */
export function material(chess, color) {
  let total = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq) total += (sq.color === color ? 1 : -1) * VALUE[sq.type];
    }
  }
  return total;
}

/** Describe a material swing in words, e.g. "a knight", "the exchange", "two pawns". */
export function describeMaterial(diff, capturedTypes = []) {
  const d = Math.abs(diff);
  if (d === 2 && capturedTypes.includes('r')) return 'the exchange';
  if (capturedTypes.length === 1 && VALUE[capturedTypes[0]] === d) return NAME[capturedTypes[0]];
  if (d === 1) return 'a pawn';
  if (d === 2) return 'two pawns';
  if (d === 3) return 'a piece';
  if (d === 5) return 'a rook';
  if (d >= 9) return 'the queen';
  return `${d} points of material`;
}

/** Replay a UCI line on a copy of the position; returns SAN moves and the final position. */
export function playLine(fen, pv, maxPlies = 8) {
  const chess = new Chess(fen);
  const san = [];
  const captures = [];
  for (const uci of pv.slice(0, maxPlies)) {
    try {
      const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      san.push(m.san);
      if (m.captured) captures.push({ by: m.color, type: m.captured });
    } catch {
      break;
    }
  }
  return { san, chess, captures };
}

/**
 * The positions along a UCI line, for stepping through it on a board:
 * [{ fen, lastMove, san }], starting with the position itself (lastMove and san null).
 */
export function linePositions(fen, pv, maxPlies = 8) {
  const chess = new Chess(fen);
  const out = [{ fen, lastMove: undefined, san: null }];
  for (const uci of pv.slice(0, maxPlies)) {
    try {
      const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      out.push({ fen: chess.fen(), lastMove: [m.from, m.to], san: m.san });
    } catch {
      break;
    }
  }
  return out;
}

/** Number SAN moves for display: ["Nf3","Nc6","Bb5"] from white -> "1. Nf3 Nc6 2. Bb5". */
export function numberLine(fen, san) {
  const [, turn, , , , full] = fen.split(' ');
  let n = Number(full) || 1;
  let white = turn === 'w';
  const out = [];
  san.forEach((m, i) => {
    if (white) out.push(`${n}. ${m}`);
    else out.push(i === 0 ? `${n}... ${m}` : m);
    if (!white) n++;
    white = !white;
  });
  return out.join(' ');
}

/**
 * The line to count material on: six plies, then on for as long as the last move
 * is a capture, promotion or check. `open` is true when it still ends on a
 * capture or promotion that the opponent can take back.
 */
function settleLine(fen, pv) {
  let plies = 6;
  for (;;) {
    const line = playLine(fen, pv, plies);
    const last = line.chess.history({ verbose: true }).at(-1);
    const swung = Boolean(last?.captured || last?.promotion);
    if (line.san.length === plies && plies < pv.length && (swung || line.chess.inCheck())) {
      plies++;
      continue;
    }
    const open = swung && line.chess.moves({ verbose: true }).some((m) => m.to === last.to && m.captured);
    return { ...line, open };
  }
}

/**
 * Explain one graded candidate ({ uci, san, score, pv, loss, best }) in a position.
 * Returns { evaluation, line, summary }.
 */
export function explainCandidate(fen, c) {
  const before = new Chess(fen);
  const me = before.turn();
  const startMat = material(before, me);
  // The line shown is six plies; material is counted once the exchanges are over.
  const { san, chess: shown } = playLine(fen, c.pv, 6);
  const { chess, captures, open } = settleLine(fen, c.pv);
  const diff = open ? 0 : material(chess, me) - startMat;
  const won = captures.filter((x) => x.by === me).map((x) => x.type);
  const lost = captures.filter((x) => x.by !== me).map((x) => x.type);

  // A material phrase must not contradict the evaluation or the verdict.
  const cp = c.score?.cp;
  const mistake = !c.best && c.loss > 200;
  const sayWin = diff >= 1 && !mistake && !(cp <= -50);
  const sayLoss = diff <= -1 && !(cp > -50);

  const parts = [];
  if (c.score?.mate > 0) parts.push(`Forces mate in ${c.score.mate}.`);
  else if (c.score?.mate < 0) parts.push(`Allows mate in ${-c.score.mate}.`);
  else if (shown.isCheckmate()) parts.push('Delivers checkmate.');
  else if (sayWin) parts.push(`Wins ${describeMaterial(diff, won)}.`);
  else if (sayLoss) parts.push(`Loses ${describeMaterial(diff, lost)}.`);
  else if (c.score) {
    if (cp >= 150) parts.push('Keeps a clear advantage.');
    else if (cp >= 50) parts.push('Keeps a small edge.');
    else if (cp > -50) parts.push('Roughly level.');
    else if (cp > -150) parts.push('Leaves you slightly worse.');
    else parts.push('Leaves you clearly worse.');
  }
  if (!c.best && Number.isFinite(c.loss) && c.loss > 0 && !(c.score?.mate < 0)) {
    parts.push(c.loss >= 1000 ? 'Far worse than the best move.' : `About ${(c.loss / 100).toFixed(1)} pawns worse than the best move.`);
  }

  return {
    evaluation: formatScore(c.score),
    line: numberLine(fen, san),
    summary: parts.join(' '),
  };
}
