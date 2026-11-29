// Choosing the three candidate moves for a Midgame position and scoring them.
//
// The best move comes from the puzzle (Lichess solutions are engine-verified).
// Two weaker but plausible moves come from Stockfish's other top lines: one
// "close" alternative and one "tempting" mistake, so the choice is neither
// trivial nor a coin toss. Every candidate is then graded by the engine in
// one search restricted to those three moves, and partial credit follows
// from how much each loses against the best of them.
import { Chess } from 'chess.js';
import { scoreToCp } from './uci.js';

/** Minimum gap (centipawns) between the best move and a distractor, so the answer is clear. */
export const MIN_GAP = 40;

/**
 * Credit for a move that loses `loss` centipawns against the best candidate.
 * 0-20 counts as the best move; beyond that credit falls off linearly and is
 * capped at 0.8 so only the best move earns full marks.
 */
export function creditFromLoss(loss) {
  if (loss <= 20) return 1;
  return Math.max(0, Math.min(0.8, 1 - loss / 400));
}

const uciOf = (m) => m.from + m.to + (m.promotion || '');

/**
 * Pick two distractors.
 * lines: engine lines from a MultiPV search, best first ({ pv, score }).
 * Prefers one move losing 40-150cp ("close") and one losing more ("tempting"),
 * then fills from any remaining line, then from legal captures and checks.
 */
export function pickDistractors(fen, bestUci, lines, rng = Math.random) {
  const top = lines.find((l) => l.pv[0] === bestUci) ?? lines[0];
  const topCp = top ? scoreToCp(top.score) : 0;
  const others = lines
    .filter((l) => l.pv[0] && l.pv[0] !== bestUci)
    .map((l) => ({ uci: l.pv[0], loss: topCp - scoreToCp(l.score) }))
    .filter((c) => c.loss >= MIN_GAP);

  const picked = [];
  const take = (c) => c && !picked.some((p) => p.uci === c.uci) && picked.push(c);
  take(others.find((c) => c.loss <= 150));
  take(others.find((c) => c.loss > 150 && c.loss <= 600) ?? others.find((c) => c.loss > 150));
  for (const c of others) if (picked.length < 2) take(c);

  if (picked.length < 2) {
    // Not enough engine lines: fall back to forcing-looking legal moves.
    const chess = new Chess(fen);
    const legal = chess.moves({ verbose: true }).filter((m) => uciOf(m) !== bestUci && !picked.some((p) => p.uci === uciOf(m)));
    const forcing = legal.filter((m) => m.captured || m.san.includes('+'));
    const pool = forcing.length >= 2 - picked.length ? forcing : legal;
    while (picked.length < 2 && pool.length) {
      const [m] = pool.splice(Math.floor(rng() * pool.length), 1);
      take({ uci: uciOf(m), loss: null });
    }
  }
  return picked.map((p) => p.uci);
}

/**
 * Turn a graded search (lines restricted to the candidates) into candidate objects:
 * { uci, san, score, pv, loss, credit, best }, in a shuffled display order.
 */
export function gradeCandidates(fen, ucis, gradedLines, rng = Math.random) {
  const chess = new Chess(fen);
  const byMove = new Map(gradedLines.map((l) => [l.pv[0], l]));
  const rows = ucis.map((uci) => {
    const line = byMove.get(uci);
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    chess.undo();
    return { uci, san: move.san, score: line?.score ?? null, pv: line?.pv ?? [uci], cp: line ? scoreToCp(line.score) : -Infinity };
  });
  const bestCp = Math.max(...rows.map((r) => r.cp));
  const graded = rows.map((r) => {
    const loss = Number.isFinite(r.cp) ? bestCp - r.cp : 1000;
    return { uci: r.uci, san: r.san, score: r.score, pv: r.pv, loss, credit: creditFromLoss(loss), best: loss === 0 };
  });
  for (let i = graded.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [graded[i], graded[j]] = [graded[j], graded[i]];
  }
  return graded;
}

/**
 * Full pipeline with an Engine (src/lib/engine.js):
 * a quick MultiPV scan to find distractors, then one deeper search over the three.
 */
export async function generateCandidates(engine, fen, bestUci, { scanDepth = 10, gradeDepth = 14, rng = Math.random } = {}) {
  const scan = await engine.analyse(fen, { depth: scanDepth, multiPv: 8 });
  const distractors = pickDistractors(fen, bestUci, scan.lines, rng);
  const ucis = [bestUci, ...distractors];
  const graded = await engine.analyse(fen, { depth: gradeDepth, searchMoves: ucis });
  return gradeCandidates(fen, ucis, graded.lines, rng);
}
