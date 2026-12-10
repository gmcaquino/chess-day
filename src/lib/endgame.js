// Goal checks and progress for Endgame practice. Pure, so it is unit-tested.
import { gameEnd } from './playout.js';

/** A win goal "converts" once you promote and keep at least this edge (centipawns). */
export const WIN_CP = 300;
/** A win goal fails when your edge drops below this: the win has slipped away. */
export const LOST_WIN_CP = 30;
/** A draw goal fails when the engine's edge over you passes this. */
export const DRAW_FAIL_CP = -300;
/** Moves to survive for a draw goal, unless the endgame sets `hold`. */
export const HOLD = 20;

/**
 * Has the player met or missed the goal?
 * eg: the endgame ({ goal, convert, hold }); chess: chess.js game now;
 * color: player's side; playerCp: engine eval from the player's side after
 * their last move (null when unknown); playerMoves: moves the player made;
 * promoted: the player has promoted a pawn.
 * Returns null while undecided, else { status: 'success' | 'fail', reason }.
 */
export function checkGoal(eg, { chess, color, playerCp = null, playerMoves = 0, promoted = false }) {
  const end = gameEnd(chess);
  if (end) {
    if (end.reason === 'checkmate') {
      const playerWon = (end.result === '1-0') === (color === 'white');
      return playerWon ? { status: 'success', reason: 'Checkmate.' } : { status: 'fail', reason: 'You were checkmated.' };
    }
    return eg.goal === 'draw'
      ? { status: 'success', reason: `Draw by ${end.reason}.` }
      : { status: 'fail', reason: `Only a draw (${end.reason}).` };
  }
  if (eg.goal === 'win') {
    if (eg.convert && promoted && playerCp != null && playerCp >= WIN_CP) return { status: 'success', reason: 'Promoted with a winning position.' };
    if (playerCp != null && playerCp < LOST_WIN_CP) return { status: 'fail', reason: 'The win slipped away: the position is no longer winning.' };
    return null;
  }
  if (playerCp != null && playerCp < DRAW_FAIL_CP) return { status: 'fail', reason: 'The engine is now winning.' };
  if (playerMoves >= (eg.hold ?? HOLD)) return { status: 'success', reason: `You held the draw for ${eg.hold ?? HOLD} moves.` };
  return null;
}

/** Record an attempt in save.endgames: { [id]: { tries, wins, last } }. */
export function recordEndgame(save, id, success, now = Date.now()) {
  const all = (save.endgames ??= {});
  const r = (all[id] ??= { tries: 0, wins: 0, last: 0 });
  r.tries++;
  if (success) r.wins++;
  r.last = now;
  return r;
}

/** Mastered = met the goal at least once. */
export const mastered = (rec) => (rec?.wins ?? 0) > 0;

/** { mastered, tried, total } for Your progress. */
export function endgameSummary(save, list) {
  const recs = save.endgames ?? {};
  return {
    mastered: list.filter((e) => mastered(recs[e.id])).length,
    tried: list.filter((e) => recs[e.id]?.tries).length,
    total: list.length,
  };
}
