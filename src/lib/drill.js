// Memory drill: the player plays their side of an opening line from memory;
// the opponent's moves are played automatically.
import { Chess } from 'chess.js';
import { alsoSafe } from './data/cheese.js';

export class LineDrill {
  /**
   * line: { san: string[] }, color: 'white' | 'black'
   * switchLine(uciMoves): optional; for a move off the line, returns the book
   * line it leads into (with `san`), or null when the move is not a book move.
   */
  constructor(line, color, switchLine = null) {
    this.line = line;
    this.switchLine = switchLine;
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

  /** A mistake was made here and the right move is still to be played. */
  get correcting() {
    return this.mistakes.at(-1)?.ply === this.ply;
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
   * The player tries a move. Returns { result: 'correct' | 'also' | 'switched' | 'wrong' | 'illegal', expected }.
   * 'also': another safe move at a defend line's last ply; taken back, not a mistake (`note` says why).
   * 'switched': another book move, so the drill now follows that line (returned as `line`).
   * On a wrong move the mistake is recorded and the board is left unchanged, so
   * the UI can show the right move for the player to play. Until they do, no other
   * move switches line or counts again (`correcting`).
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
    const note = alsoSafe(this.line, this.ply, m.san);
    if (note) {
      this.chess.undo();
      return { result: 'also', expected, note };
    }
    if (this.switchLine && !this.correcting) {
      const uci = this.chess.history({ verbose: true }).map((x) => x.from + x.to + (x.promotion ?? ''));
      const next = this.switchLine(uci);
      if (next && next.san.length > this.ply && next.san[this.ply] === m.san) {
        this.line = next;
        this.ply++;
        this.lastMove = [m.from, m.to];
        return { result: 'switched', expected, line: next };
      }
    }
    this.chess.undo();
    if (!this.correcting) this.mistakes.push({ ply: this.ply, expected, played: m.san });
    return { result: 'wrong', expected };
  }

  /** The expected move as [from, to], for highlighting. */
  expectedSquares() {
    if (this.done) return null;
    const c = new Chess(this.chess.fen());
    const m = c.move(this.line.san[this.ply]);
    return [m.from, m.to];
  }
}

/**
 * The learned moves that belong to `line`, for reviewing it in Drill: `side`'s
 * moves on the way to its end and, unless it is a trap or Defend it line, beyond
 * it. A position reached by another move order doesn't count.
 */
export function lineLearned(learned, line, side) {
  const full = `${line.uci.join(' ')} `;
  const beyond = !line.trap && !line.defend;
  return Object.fromEntries(
    Object.entries(learned).filter(([key]) => {
      const mine = (key.split(' ').length % 2 === 1) === (side === 'white');
      return mine && (full.startsWith(`${key} `) || (beyond && key.startsWith(full)));
    }),
  );
}

/**
 * Update a study record: 'learn' (a visit to Learn) or 'drill'. Learn visits are
 * saved as `walkthroughs`, the name existing saves use.
 */
export function recordStudy(progressMap, id, kind, mistakes = 0, now = Date.now()) {
  const r = (progressMap[id] ||= { walkthroughs: 0, drills: 0, perfectDrills: 0, lastPracticed: null });
  if (kind === 'learn') r.walkthroughs++;
  if (kind === 'drill') {
    r.drills++;
    if (mistakes === 0) r.perfectDrills = (r.perfectDrills || 0) + 1;
  }
  r.lastPracticed = now;
  return r;
}

/** "today", "yesterday" or "N days ago" for a timestamp, by local calendar day. */
export function daysAgo(t, now = Date.now()) {
  const day = (x) => {
    const d = new Date(x);
    return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  };
  const n = day(now) - day(t);
  if (n <= 0) return 'today';
  return n === 1 ? 'yesterday' : `${n} days ago`;
}

/**
 * One-line summary of a line's study record for My list:
 * { text: 'New' | 'Drilled 3× · 1 perfect · 2 days ago', known: perfect drill done }
 */
export function studySummary(record, now = Date.now()) {
  const w = record?.walkthroughs ?? 0;
  const d = record?.drills ?? 0;
  const p = record?.perfectDrills ?? 0;
  if (!w && !d) return { text: 'New', known: false };
  const parts = [d ? `Drilled ${d}×` : `Studied ${w}×`];
  if (p) parts.push(`${p} perfect`);
  if (record.lastPracticed) parts.push(daysAgo(record.lastPracticed, now));
  return { text: parts.join(' · '), known: p > 0 };
}

/**
 * One line for the top of My list: "2 of 5 known · 1 new", or "All 5 known".
 * Known and new use the same rules as studySummary and nextToPractise.
 */
export function listSummary(ids = [], progressMap = {}) {
  const total = ids.length;
  if (!total) return '';
  const rec = (id) => progressMap[id];
  const known = ids.filter((id) => rec(id)?.perfectDrills > 0).length;
  const fresh = ids.filter((id) => !(rec(id)?.walkthroughs || rec(id)?.drills)).length;
  if (known === total) return `All ${total} known`;
  return fresh ? `${known} of ${total} known · ${fresh} new` : `${known} of ${total} known`;
}

/**
 * Which line of My list to practise next, or null for fewer than 2 lines.
 * New lines first (list order), then lines not yet known (studied longest ago),
 * then the line studied longest ago.
 * Returns { id, reason } where reason is 'New to you', 'Not known yet' or 'Last studied …'.
 */
export function nextToPractise(ids, progressMap = {}, now = Date.now()) {
  if (!ids || ids.length < 2) return null;
  const rec = (id) => progressMap[id];
  const isNew = (id) => !(rec(id)?.walkthroughs || rec(id)?.drills);
  const fresh = ids.find(isNew);
  if (fresh) return { id: fresh, reason: 'New to you' };
  const oldest = (list) => list.reduce((a, b) => ((rec(b)?.lastPracticed ?? 0) < (rec(a)?.lastPracticed ?? 0) ? b : a));
  const unknown = ids.filter((id) => !(rec(id)?.perfectDrills > 0));
  if (unknown.length) return { id: oldest(unknown), reason: 'Not known yet' };
  const id = oldest(ids);
  const t = rec(id)?.lastPracticed;
  return { id, reason: t ? `Last studied ${daysAgo(t, now)}` : 'Keep it fresh' };
}
