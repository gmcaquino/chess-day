// Popularity of book moves (share of master games), shared by the build script
// and the app. Positions are keyed like learned moves: the UCI moves that lead
// to them, space-separated ('' for the starting position).

/** Every branch point of the openings data: Map(key -> Set of book moves), for positions with 2+ book moves. */
export function branchPositions(openings) {
  const kids = new Map();
  for (const o of openings) {
    for (let i = 0; i < o.uci.length; i++) {
      const key = o.uci.slice(0, i).join(' ');
      if (!kids.has(key)) kids.set(key, new Set());
      kids.get(key).add(o.uci[i]);
    }
  }
  for (const [k, s] of kids) if (s.size < 2) kids.delete(k);
  return kids;
}

/**
 * Share of games for a move from a position, in percent (0-100), or null when
 * the position has no data. `data` is popularity.json's `positions`.
 */
export function moveShare(data, key, uci) {
  const p = data?.[key];
  if (!p || !p.total) return null;
  return (100 * (p.moves[uci] ?? 0)) / p.total;
}

/** "83%", "7%", "0.6%" or "rare" (under 0.5%, or never played by masters). */
export function shareText(pct) {
  if (pct === null || pct === undefined) return '';
  if (pct < 0.5) return 'rare';
  return pct < 1 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
}

/** Load popularity.json in the browser ({} when missing, so the app works without it). */
let cached;
export function loadPopularity(fetchImpl = fetch) {
  cached ??= fetchImpl('/data/popularity.json')
    .then((r) => (r.ok ? r.json() : { positions: {} }))
    .then((j) => j.positions ?? {})
    .catch(() => ((cached = undefined), {}));
  return cached;
}
