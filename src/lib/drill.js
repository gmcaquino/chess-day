// Memory drill: the player plays their side of an opening line from memory;
// the opponent's moves are played automatically.
import { Chess } from 'chess.js';

export class LineDrill {
  /** line: { san: string[] }, color: 'white' | 'black' */
  constructor(line, color) {
    this.line = line;
    this.color = color;
    this.chess = new Chess();
    this.ply = 0;
    this.mistakes = [];
    this.lastMove = null;
  }

  get done() {
    return this.ply >= this.line.san.length;
  }

  get playerTurn() {
    return !this.done && (this.chess.turn() === 'w') === (this.color === 'white');
  }

  /** Play the opponent's moves until it is the player's turn. Returns the moves played. */
  autoPlay() {
    const played = [];
    while (!this.done && !this.playerTurn) played.push(this.advance());
    return played;
  }

  advance() {
    const m = this.chess.move(this.line.san[this.ply]);
    this.ply++;
    this.lastMove = [m.from, m.to];
    return m;
  }

  /**
   * The player tries a move. Returns { result: 'correct' | 'wrong' | 'illegal', expected }.
   * On a wrong move the mistake is recorded and the board is left unchanged so
   * the UI can show the right move and then call playExpected().
   */
  tryMove(from, to, promotion = 'q') {
    const expected = this.line.san[this.ply];
    let m;
    try {
      m = this.chess.move({ from, to, promotion });
    } catch {
      return { result: 'illegal', expected };
    }
    if (m.san === expected) {
      this.ply++;
      this.lastMove = [m.from, m.to];
      return { result: 'correct', expected };
    }
    this.chess.undo();
    this.mistakes.push({ ply: this.ply, expected, played: m.san });
    return { result: 'wrong', expected };
  }

  /** After a mistake: play the correct move so the drill can continue. */
  playExpected() {
    return this.advance();
  }

  /** The expected move as [from, to], for highlighting. */
  expectedSquares() {
    if (this.done) return null;
    const c = new Chess(this.chess.fen());
    const m = c.move(this.line.san[this.ply]);
    return [m.from, m.to];
  }
}

/** Update a study record after a walkthrough or drill. */
export function recordStudy(progressMap, id, kind, mistakes = 0, now = Date.now()) {
  const r = (progressMap[id] ||= { walkthroughs: 0, drills: 0, perfectDrills: 0, lastPracticed: null });
  if (kind === 'walkthrough') r.walkthroughs++;
  if (kind === 'drill') {
    r.drills++;
    if (mistakes === 0) r.perfectDrills = (r.perfectDrills || 0) + 1;
  }
  r.lastPracticed = now;
  return r;
}
