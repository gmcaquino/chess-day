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
