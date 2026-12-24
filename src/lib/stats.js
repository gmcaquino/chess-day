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

const WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Rating change from the saved results of the last 7 days, or null when there
 * were none. Only the last 50 results per area are kept, so a very busy week
 * counts from the oldest of those.
 */
export function weekChange(entry, now = Date.now()) {
  const recent = (entry?.history ?? []).filter((h) => typeof h.t === 'number' && h.t > now - WEEK && h.t <= now);
  if (!recent.length) return null;
  return recent.reduce((sum, h) => sum + (h.d || 0), 0);
}

/** "+34 this week", "−12 this week" (a real minus sign) or "±0 this week". */
export function weekChangeText(delta) {
  if (delta === null || delta === undefined) return '';
  const n = Math.round(delta);
  const sign = n > 0 ? '+' : n < 0 ? '\u2212' : '\u00b1';
  return `${sign}${Math.abs(n)} this week`;
}

/** Index of the chart point nearest `px`, for `count` points evenly spread over 0..`span`. */
export function nearestIndex(px, span, count) {
  if (count < 2 || span <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round((px / span) * (count - 1))));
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
 * { openings, midgame, checkmate, tactics }. `patterns` is the list of named mating
 * patterns ({ theme }) and `themes` the tactic themes; passed in so this stays free of data imports.
 */
export function trainingSummary(save, patterns = [], now = Date.now(), themes = []) {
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

  const tseen = save.tactics?.themesSeen ?? {};
  const met = themes.filter((t) => (tseen[t.theme]?.solved ?? 0) + (tseen[t.theme]?.failed ?? 0) > 0).length;
  const tacticQueue = save.tactics?.reviews ?? [];
  const tacticDue = tacticQueue.filter((r) => r.due <= now).length;
  const tactics = `${met} of ${plural(themes.length, 'theme')} practised`
    + (tacticQueue.length ? ` · ${plural(tacticQueue.length, 'puzzle')} to review · ${tacticDue} due today` : '');

  return { openings, midgame, checkmate, tactics };
}

/** The area with the most recent rated result ('openings' | 'midgame' | 'checkmate' | 'tactics'), or null. */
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
