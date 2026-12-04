// Puzzle playback rules, independent of the UI.
//
// A Lichess puzzle starts one move early: moves[0] is the opponent's move,
// then the player and opponent alternate through the solution. The player
// must find every one of their moves. As on Lichess, any move that gives
// checkmate is accepted even if it is not the listed one.
import { Chess } from 'chess.js';

const toUci = (m) => m.from + m.to + (m.promotion || '');

export class PuzzleSession {
  /** puzzle: { fen, moves: string[] (UCI) } */
  constructor(puzzle) {
    this.puzzle = puzzle;
    this.chess = new Chess(puzzle.fen);
    this.ply = 0; // index into moves of the next expected move
    this.mistakes = 0;
    this.done = false;
    this.lastMove = null;
    this.playNext(); // the opponent's setup move
    this.color = this.chess.turn() === 'w' ? 'white' : 'black';
  }

  get fen() {
    return this.chess.fen();
  }

  /** Number of moves the player has to find. */
  get playerMoves() {
    return Math.ceil((this.puzzle.moves.length - 1) / 2);
  }

  playNext() {
    const uci = this.puzzle.moves[this.ply];
    const m = this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    this.lastMove = [m.from, m.to];
    this.ply++;
    return m;
  }

  /**
   * The player tries a move (from, to, promotion). Without a promotion piece it
   * defaults to the expected one or a queen.
   * Returns { result: 'wrong' | 'correct' | 'solved', reply?: move } where reply is the
   * opponent's answer to play after a correct move.
   */
  tryMove(from, to, chosen) {
    if (this.done) return { result: 'solved' };
    const expected = this.puzzle.moves[this.ply];
    const promotion = chosen ?? (expected && expected.startsWith(from + to) && expected[4] ? expected[4] : 'q');
    let move;
    try {
      move = this.chess.move({ from, to, promotion });
    } catch {
      return { result: 'illegal' };
    }
    const uci = toUci(move);
    if (uci === expected || this.chess.isCheckmate()) {
      this.lastMove = [move.from, move.to];
      this.ply++;
      if (this.chess.isCheckmate() || this.ply >= this.puzzle.moves.length) {
        this.done = true;
        return { result: 'solved', move };
      }
      const reply = this.playNext();
      if (this.ply >= this.puzzle.moves.length) {
        this.done = true;
        return { result: 'solved', move, reply };
      }
      return { result: 'correct', move, reply };
    }
    this.chess.undo();
    this.mistakes++;
    return { result: 'wrong', move };
  }

  /** The move the player should play now, as [from, to] (for hints and "show solution"). */
  hint() {
    const uci = this.puzzle.moves[this.ply];
    return uci ? [uci.slice(0, 2), uci.slice(2, 4)] : null;
  }

  /** Play out the rest of the solution (after giving up). Returns the moves played. */
  revealAll() {
    const played = [];
    while (this.ply < this.puzzle.moves.length) played.push(this.playNext());
    this.done = true;
    return played;
  }
}

/**
 * The solution in move notation, numbered from the puzzle's own move number,
 * starting after the opponent's setup move: "23. Qxh7+ Kxh7 24. Rh3#",
 * or "23... Qxh2+ 24. Kf1 Qh1#" when Black is to move.
 */
export function solutionText(puzzle) {
  const chess = new Chess(puzzle.fen);
  const play = (uci) => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  play(puzzle.moves[0]);
  const parts = [];
  for (const [i, uci] of puzzle.moves.slice(1).entries()) {
    const white = chess.turn() === 'w';
    const n = chess.moveNumber();
    const m = play(uci);
    if (white) parts.push(`${n}. ${m.san}`);
    else parts.push(i === 0 ? `${n}... ${m.san}` : m.san);
  }
  return parts.join(' ');
}
