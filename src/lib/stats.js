// Summary numbers and chart points for one training area, from the rating
// history saved in the browser (the last 50 results per area).

/**
 * @param {{ rating: number, games: number, history?: { t: number, r: number, d: number }[] }} entry
 */
export function areaStats(entry) {
  const history = entry.history ?? [];
  const points = [];
  if (history.length) {
    const first = history[0];
    points.push({ t: null, r: first.r - first.d }); // rating before the first saved result
    for (const h of history) points.push({ t: h.t, r: h.r });
  }
  const wins = history.filter((h) => h.d > 0).length;
  let streak = 0;
  for (let i = history.length - 1; i >= 0 && history[i].d > 0; i--) streak++;
  const ratings = points.map((p) => p.r);
  return {
    rating: entry.rating,
    games: entry.games,
    recent: history.length,
    successRate: history.length ? Math.round((wins / history.length) * 100) : null,
    best: ratings.length ? Math.max(entry.rating, ...ratings) : entry.rating,
    streak,
    points,
  };
}

/** Rounded y-axis range with a little headroom, on steps of `step`. */
export function yRange(values, step = 25) {
  if (!values.length) return [0, step];
  let lo = Math.floor((Math.min(...values) - step / 2) / step) * step;
  let hi = Math.ceil((Math.max(...values) + step / 2) / step) * step;
  if (hi - lo < step * 4) {
    const pad = (step * 4 - (hi - lo)) / 2;
    lo -= Math.ceil(pad / step) * step;
    hi += Math.ceil(pad / step) * step;
  }
  if (((hi - lo) / step) % 2) hi += step; // keep the middle gridline on a round number
  return [lo, hi];
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * One line per area on what the player has built up, beyond ratings:
 * { openings, midgame, checkmate }. `patterns` is the list of named mating
 * patterns ({ theme }); passed in so this stays free of data imports.
 */
export function trainingSummary(save, patterns = [], now = Date.now()) {
  const list = save.openings?.studyList ?? [];
  const records = save.openings?.progress ?? {};
  const known = list.filter((id) => (records[id]?.perfectDrills ?? 0) > 0).length;
  const openings = list.length
    ? `${plural(list.length, 'opening')} in your list · ${known} known`
    : 'No openings in your list yet';

  const queue = save.midgame?.reviews ?? [];
  const due = queue.filter((r) => r.due <= now).length;
  const midgame = queue.length ? `${plural(queue.length, 'position')} to review · ${due} due today` : 'Review queue empty';

  const seen = save.checkmate?.patternsSeen ?? {};
  const practised = patterns.filter((p) => (seen[p.theme]?.solved ?? 0) + (seen[p.theme]?.failed ?? 0) > 0).length;
  const mateQueue = save.checkmate?.reviews ?? [];
  const mateDue = mateQueue.filter((r) => r.due <= now).length;
  const checkmate = `${practised} of ${plural(patterns.length, 'mating pattern')} practised`
    + (mateQueue.length ? ` · ${plural(mateQueue.length, 'puzzle')} to review · ${mateDue} due today` : '');

  return { openings, midgame, checkmate };
}

/** The area with the most recent rated result ('openings' | 'midgame' | 'checkmate'), or null. */
export function lastTrainedArea(ratings = {}) {
  let best = null;
  let bestT = -Infinity;
  for (const [area, entry] of Object.entries(ratings)) {
    const t = entry?.history?.at(-1)?.t;
    if (Number.isFinite(t) && t > bestT) {
      best = area;
      bestT = t;
    }
  }
  return best;
}
