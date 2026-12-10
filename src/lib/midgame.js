import { Chess } from 'chess.js';

/** The position the player answers from: the puzzle FEN after the opponent's setup move. */
export function midgamePosition(puzzle) {
  const chess = new Chess(puzzle.fen);
  const uci = puzzle.moves[0];
  const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return {
    fen: chess.fen(),
    lastMove: [m.from, m.to],
    color: chess.turn() === 'w' ? 'white' : 'black',
    best: puzzle.moves[1],
  };
}

/** Arrow colour for a candidate once revealed. */
export function brushFor(candidate) {
  if (candidate.best) return 'green';
  return candidate.credit >= 0.5 ? 'yellow' : 'red';
}

/** The candidate a hint rules out: the one that loses the most (never the best move). */
export function hintToRuleOut(candidates) {
  const others = candidates.filter((c) => !c.best);
  if (!others.length) return null;
  return others.reduce((worst, c) => (c.loss > worst.loss ? c : worst));
}

/** Credit for a pick, capped at half when a hint was used. */
export const hintedCredit = (credit, hinted) => (hinted ? Math.min(credit, 0.5) : credit);

/** Readable names for the tactical Lichess puzzle themes, in display order. */
export const TACTIC_LABELS = {
  fork: 'Fork',
  pin: 'Pin',
  skewer: 'Skewer',
  discoveredAttack: 'Discovered attack',
  discoveredCheck: 'Discovered check',
  doubleCheck: 'Double check',
  sacrifice: 'Sacrifice',
  deflection: 'Deflection',
  attraction: 'Attraction',
  decoy: 'Decoy',
  clearance: 'Clearance',
  interference: 'Interference',
  intermezzo: 'In-between move',
  capturingDefender: 'Remove the defender',
  hangingPiece: 'Hanging piece',
  trappedPiece: 'Trapped piece',
  xRayAttack: 'X-ray attack',
  quietMove: 'Quiet move',
  defensiveMove: 'Defensive move',
  kingsideAttack: 'Kingside attack',
  queensideAttack: 'Queenside attack',
  exposedKing: 'Exposed king',
  attackingF2F7: 'Attack on f2/f7',
  advancedPawn: 'Advanced pawn',
  promotion: 'Promotion',
  underPromotion: 'Underpromotion',
  enPassant: 'En passant',
};

/** The tactical ideas among a puzzle's themes, as readable labels. */
export function tacticLabels(themes = []) {
  const set = new Set(themes);
  return Object.keys(TACTIC_LABELS).filter((k) => set.has(k)).map((k) => TACTIC_LABELS[k]);
}

/** Difficulty choices for rated Midgame: rating offset of the positions picked. */
export const DIFFICULTIES = { easier: { label: 'Easier', offset: -200 }, normal: { label: 'Normal', offset: 0 }, harder: { label: 'Harder', offset: 200 } };

/** Rating to pick positions near, for a player rating and difficulty (unknown means normal). */
export function difficultyRating(rating, level = 'normal') {
  const offset = DIFFICULTIES[level]?.offset ?? 0;
  return Math.max(400, Math.min(3000, rating + offset));
}

/**
 * The candidate a move played on the board stands for, or null for any other
 * move. Candidates carry UCI ('e2e4', 'e7e8q'); a promotion on the board
 * matches the candidate with the same from/to squares, whatever its piece.
 */
export function matchCandidate(candidates = [], from, to) {
  return candidates.find((c) => c.uci.slice(0, 2) === from && c.uci.slice(2, 4) === to) ?? null;
}

/** Legal destinations for the side to move, as chessground wants them (Map of from -> [to]). */
export function movableDests(fen) {
  const chess = new Chess(fen);
  const dests = new Map();
  for (const m of chess.moves({ verbose: true })) {
    if (!dests.has(m.from)) dests.set(m.from, []);
    dests.get(m.from).push(m.to);
  }
  return dests;
}
