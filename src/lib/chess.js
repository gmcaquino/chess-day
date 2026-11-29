import { Chess, SQUARES } from 'chess.js';

/** Legal destinations per origin square, in the Map shape chessground expects. */
export function legalDests(chess) {
  const dests = new Map();
  for (const sq of SQUARES) {
    const moves = chess.moves({ square: sq, verbose: true });
    if (moves.length) dests.set(sq, moves.map((m) => m.to));
  }
  return dests;
}

/** 'w' | 'b' to chessground's colour names. */
export function toColor(chess) {
  return chess.turn() === 'w' ? 'white' : 'black';
}

export { Chess };
