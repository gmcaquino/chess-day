import { Chess } from 'chess.js';

/** Pieces a pawn can promote to, in picker order. */
export const PROMOTION_ROLES = [
  { role: 'queen', letter: 'q', name: 'Queen' },
  { role: 'knight', letter: 'n', name: 'Knight' },
  { role: 'rook', letter: 'r', name: 'Rook' },
  { role: 'bishop', letter: 'b', name: 'Bishop' },
];

/** True when moving from -> to in this position is a legal pawn promotion. */
export function needsPromotion(fen, from, to) {
  const chess = new Chess(fen);
  const piece = chess.get(from);
  if (!piece || piece.type !== 'p') return false;
  if (to[1] !== (piece.color === 'w' ? '8' : '1')) return false;
  return chess.moves({ square: from, verbose: true }).some((m) => m.to === to && m.promotion);
}
