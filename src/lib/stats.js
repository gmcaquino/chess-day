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
