// Short, rule-based notes on the idea behind an opening move. The openings
// dataset has names and moves but no commentary, so notes come from what the
// move does on the board: development, centre control, castling, fianchetto,
// captures, checks, pawn breaks and so on.
import { Chess } from 'chess.js';

const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const CENTER = ['d4', 'e4', 'd5', 'e5'];
const EXTENDED = ['c3', 'c4', 'c5', 'c6', 'd3', 'd6', 'e3', 'e6', 'f3', 'f4', 'f5', 'f6'];

/** Squares in the centre a piece on `square` attacks after the move. */
function centreHits(chess, square) {
  const color = chess.get(square)?.color;
  return CENTER.filter((sq) => chess.isAttacked(sq, color) && chess.attackers(sq, color).includes(square));
}

/**
 * Note for one move. `fen` is the position before it, `san` the move.
 * Returns a sentence such as "Develops the knight and eyes the centre (d4, e5)."
 */
export function moveNote(fen, san) {
  const chess = new Chess(fen);
  const m = chess.move(san);
  const piece = PIECE[m.piece];
  const parts = [];

  if (m.san.startsWith('O-O-O')) parts.push('Castles queenside: the king heads for safety and the rook joins the game.');
  else if (m.san.startsWith('O-O')) parts.push('Castles kingside: the king is tucked away and the rook comes towards the centre.');
  else if (m.captured) {
    const recapture = chess.isAttacked(m.to, chess.turn());
    parts.push(`Captures the ${PIECE[m.captured]} on ${m.to}${recapture ? ', which can be taken back' : ''}.`);
  } else if (m.piece === 'p') {
    if (CENTER.includes(m.to)) parts.push(`Puts a pawn in the centre on ${m.to}, claiming space.`);
    else if (['c4', 'c5', 'f4', 'f5'].includes(m.to)) parts.push(`Strikes at the centre from the side with ${m.to}.`);
    else if (['g3', 'g6', 'b3', 'b6'].includes(m.to)) parts.push(`Prepares to fianchetto the bishop on the long diagonal.`);
    else if (EXTENDED.includes(m.to)) parts.push(`Supports the centre and opens a path for a bishop.`);
    else if (['a3', 'a6', 'h3', 'h6'].includes(m.to)) parts.push(`A useful waiting move that stops pieces from landing on ${m.to[0] === 'a' ? 'b4/b5' : 'g4/g5'}.`);
    else parts.push(`Advances the ${m.to[0]}-pawn to ${m.to}.`);
  } else if (m.piece === 'b' && ['g2', 'b2', 'g7', 'b7'].includes(m.to)) {
    parts.push('Fianchettoes the bishop onto the long diagonal.');
  } else if (['n', 'b'].includes(m.piece)) {
    const back = m.color === 'w' ? '1' : '8';
    const hits = centreHits(chess, m.to);
    if (m.from[1] === back) parts.push(`Develops the ${piece}${hits.length ? ` and eyes the centre (${hits.join(', ')})` : ''}.`);
    else parts.push(`Repositions the ${piece} to ${m.to}.`);
  } else if (m.piece === 'q') {
    parts.push('Brings the queen out early; it can become a target, so watch for tempo-gaining attacks.');
  } else if (m.piece === 'r') {
    parts.push(`Places the rook on the ${m.to[0]}-file.`);
  } else if (m.piece === 'k') {
    parts.push('Moves the king, giving up the right to castle.');
  }

  if (chess.inCheck()) parts.push('It gives check.');
  if (m.flags.includes('e')) parts.push('This is an en passant capture.');
  return parts.join(' ');
}

/**
 * Named positions reached along a line: for each ply, the name of the longest
 * known opening that matches the moves so far (or null).
 */
export function namesAlong(line, openings) {
  const byKey = new Map(openings.map((o) => [o.san.join(' '), o.name]));
  const names = [];
  for (let i = 1; i <= line.san.length; i++) names.push(byKey.get(line.san.slice(0, i).join(' ')) ?? null);
  return names;
}

/** Which side a line is usually studied from: defences as Black, everything else as White. */
export function studySide(line) {
  if (line?.side === 'white' || line?.side === 'black') return line.side;
  return /defen[cs]e|counter|gambit declined|refused/i.test(line.family) ? 'black' : 'white';
}
