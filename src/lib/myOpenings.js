// "My openings": the saved book lines and the player's own White and Black
// lines as one list. A view over both saves; neither is changed. Pure functions.
import { SIDES, asOpenings, defaultName, lines, repertoires } from './repertoire.js';
import { studySide } from './moveNotes.js';
import { cheeseLines } from './data/cheese.js';

/** Every line a saved id can point to, by id. */
export const linesById = (openings) => new Map([...openings, ...cheeseLines()].map((o) => [o.id, o]));

/** How many own lines are saved. */
export function ownCount(repSave) {
  const reps = repertoires(repSave);
  return SIDES.reduce((n, s) => n + lines(reps[s]).length, 0);
}

/** The deepest dataset line along `uci`, from a bookIndex, or null. */
function namedBy(index, uci) {
  for (let i = uci.length; i > 0; i--) {
    const exact = index?.get(uci.slice(0, i).join(' '))?.exact;
    if (exact) return exact;
  }
  return null;
}

/**
 * The rows, in order: saved book lines (studyList order; ids not in `byId` are
 * skipped), then White's lines, then Black's. An own line with the same moves and
 * side as a saved book line is that book row, marked `also: side`. Own rows are
 * opening objects with `own: true`; `noMove` marks one without a move of yours
 * yet, which can't be learned or drilled. `index` (bookIndex) names them.
 */
export function myOpenings(studyList, byId, repSave, index) {
  const reps = repertoires(repSave);
  const own = SIDES.flatMap((side) =>
    asOpenings(reps[side]).map((o) => {
      const named = namedBy(index, o.uci);
      return {
        ...o,
        name: named?.name ?? 'Your line',
        eco: named?.eco ?? '',
        family: '',
        own: true,
        noMove: side === 'black' && o.uci.length < 2,
        ...(reps[side].name !== defaultName(side) && { linesName: reps[side].name }),
      };
    }),
  );
  const keyOf = (side, uci) => `${side} ${uci.join(' ')}`;
  const ownKeys = new Set(own.map((o) => keyOf(o.side, o.uci)));
  const covered = new Set();
  const book = studyList
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((o) => {
      const side = studySide(o);
      const key = keyOf(side, o.uci);
      if (!ownKeys.has(key)) return o;
      covered.add(key);
      return { ...o, also: side };
    });
  return [...book, ...own.filter((o) => !covered.has(keyOf(o.side, o.uci)))];
}

/**
 * { count, known } over the rows, for Home and Stats. Only when both kinds are
 * saved is `byId` (the openings data) needed, to spot duplicates: without it
 * then, null, so no number is shown that would change.
 */
export function savedTotals(save, byId = null) {
  const list = save.openings?.studyList ?? [];
  const records = save.openings?.progress ?? {};
  const both = list.length > 0 && ownCount(save.repertoire) > 0;
  if (both && !byId) return null;
  const rows = both
    ? myOpenings(list, byId, save.repertoire)
    : [...list.map((id) => ({ id })), ...myOpenings([], new Map(), save.repertoire)];
  const known = rows.filter((o) => !o.noMove && records[o.id]?.perfectDrills > 0).length;
  return { count: rows.length, known };
}
