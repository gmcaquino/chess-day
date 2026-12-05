// Best-reply opening quiz: show a position from one of the player's study
// lines and ask for the next move of the line.
import { Chess } from 'chess.js';
import { studySide } from './moveNotes.js';

/** Quiz rating of a question: deeper into the line is harder. */
export const quizRating = (ply) => Math.max(600, Math.min(2000, 600 + 90 * ply));

const sideToMove = (ply) => (ply % 2 === 0 ? 'white' : 'black');

/**
 * Every question a line offers: one per move the studying side makes.
 * The first move is skipped when the line has later ones, as it is rarely in doubt.
 */
export function questionsOf(line) {
  const side = studySide(line);
  const plies = line.san.map((_, i) => i).filter((i) => sideToMove(i) === side);
  const usable = plies.length > 1 ? plies.filter((i) => i > 1) : plies;
  return usable.map((ply) => ({
    id: `op:${line.id}:${ply}`,
    lineId: line.id,
    ply,
    side,
    rating: quizRating(ply),
  }));
}

/** Pick the next question from the study lines, preferring ones not seen recently. */
export function nextQuestion(lines, seen = {}, rng = Math.random) {
  const all = lines.flatMap(questionsOf);
  if (!all.length) return null;
  const fresh = all.filter((q) => !seen[q.id]);
  const pool = fresh.length ? fresh : [...all].sort((a, b) => seen[a.id] - seen[b.id]).slice(0, Math.max(1, Math.ceil(all.length / 2)));
  return pool[Math.floor(rng() * pool.length)];
}

/** Board state for a question: the position before the move and the move asked for. */
export function questionPosition(line, ply) {
  const c = new Chess();
  let lastMove;
  for (const san of line.san.slice(0, ply)) {
    const m = c.move(san);
    lastMove = [m.from, m.to];
  }
  const fen = c.fen();
  const m = new Chess(fen).move(line.san[ply]);
  return { fen, lastMove, answer: { san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to } };
}

/**
 * Other book moves from the same position: lines that share the moves so far
 * and continue differently. Returns Map san -> name of the shortest such line.
 */
export function bookAlternatives(openings, prefix) {
  const out = new Map();
  const key = prefix.join(' ');
  const sorted = [...openings].sort((a, b) => a.san.length - b.san.length);
  for (const o of sorted) {
    if (o.san.length <= prefix.length) continue;
    if (o.san.slice(0, prefix.length).join(' ') !== key) continue;
    const next = o.san[prefix.length];
    if (!out.has(next)) out.set(next, o.name);
  }
  return out;
}

/**
 * Grade an answer. engineLoss is the centipawn loss of the played move
 * against the line's move (null when the engine is unavailable).
 * Returns { score, verdict, kind } with kind one of 'book', 'alternative', 'sound', 'mistake'.
 */
export function gradeAnswer({ playedSan, answerSan, alternatives, engineLoss = null }) {
  if (playedSan === answerSan) return { score: 1, kind: 'book', verdict: 'Correct: that is the line.' };
  if (alternatives.has(playedSan)) {
    return { score: 0.6, kind: 'alternative', verdict: `A known alternative (${alternatives.get(playedSan)}), but not the line you are studying.` };
  }
  if (engineLoss != null && engineLoss <= 30) {
    return { score: 0.4, kind: 'sound', verdict: 'A sound move, but it leaves the book line.' };
  }
  const cost = engineLoss != null && engineLoss > 30 ? ` It costs about ${(engineLoss / 100).toFixed(1)} pawns.` : '';
  return { score: 0, kind: 'mistake', verdict: `Not the line.${cost}` };
}

/** A grade after the player took a hint: at most half credit, and the verdict says so. */
export function withHint(grade) {
  return { ...grade, score: Math.min(grade.score, 0.5), verdict: `With a hint. ${grade.verdict}`, hinted: true };
}

/** The lines the quiz asks from: just the focused one when it is still in the list, else all of them. */
export function quizLines(lines, focusId = null) {
  const one = focusId != null && focusId !== '' ? lines.filter((l) => String(l.id) === String(focusId)) : [];
  return one.length ? one : lines;
}

/**
 * Other book moves where the line plays its move number `ply` (0-based):
 * up to `max` of [{ san, name }], leaving out the line's own move. Moves with
 * more book lines behind them come first, so main moves beat offbeat ones;
 * each is named after its shortest line.
 */
export function otherBookMoves(openings, line, ply, max = 3) {
  if (ply < 0 || ply >= line.san.length) return [];
  const key = line.san.slice(0, ply).join(' ');
  const moves = new Map(); // san -> { count, name, len }
  for (const o of openings) {
    if (o.san.length <= ply || o.san.slice(0, ply).join(' ') !== key) continue;
    const san = o.san[ply];
    if (san === line.san[ply]) continue;
    const m = moves.get(san) ?? { count: 0, name: o.name, len: o.san.length };
    m.count++;
    if (o.san.length < m.len) Object.assign(m, { name: o.name, len: o.san.length });
    moves.set(san, m);
  }
  return [...moves]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, max)
    .map(([san, m]) => ({ san, name: m.name }));
}
