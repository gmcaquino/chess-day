// Pure helpers for the UCI protocol Stockfish speaks. No browser APIs here,
// so they are unit-tested in Node.

/**
 * Parse an "info" line. Returns null for lines without a score and PV.
 * Example: "info depth 12 seldepth 18 multipv 1 score cp 34 nodes 1 pv e2e4 e7e5"
 */
export function parseInfo(line) {
  if (!line.startsWith('info ') || !line.includes(' pv ')) return null;
  const t = line.split(' ');
  const info = { depth: 0, multipv: 1, score: null, pv: [] };
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case 'depth': info.depth = +t[++i]; break;
      case 'multipv': info.multipv = +t[++i]; break;
      case 'score': {
        const kind = t[++i];
        const value = +t[++i];
        info.score = kind === 'mate' ? { mate: value } : { cp: value };
        if (t[i + 1] === 'lowerbound' || t[i + 1] === 'upperbound') info.bound = t[++i];
        break;
      }
      case 'pv': info.pv = t.slice(i + 1); i = t.length; break;
    }
  }
  return info.score ? info : null;
}

/** Parse "bestmove e2e4 ponder e7e5" -> "e2e4" (null for "(none)"). */
export function parseBestMove(line) {
  const m = /^bestmove (\S+)/.exec(line);
  if (!m) return null;
  return m[1] === '(none)' ? null : m[1];
}

/**
 * A score as centipawns from the side to move's point of view, with mates
 * mapped far beyond any real evaluation so they sort correctly.
 */
export function scoreToCp(score) {
  if (!score) return 0;
  if (score.mate !== undefined) {
    const sign = score.mate > 0 ? 1 : -1;
    return sign * (100000 - Math.abs(score.mate) * 100);
  }
  return score.cp;
}

/** Human-readable score, e.g. "+0.34", "-1.20", "M3", "-M2". */
export function formatScore(score) {
  if (!score) return '?';
  if (score.mate !== undefined) return score.mate > 0 ? `M${score.mate}` : `-M${-score.mate}`;
  const v = score.cp / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}`;
}

/** Keep the deepest line per multipv index, ordered by multipv. */
export function collectLines(infos) {
  const best = new Map();
  for (const info of infos) {
    if (info.bound) continue;
    const prev = best.get(info.multipv);
    if (!prev || info.depth >= prev.depth) best.set(info.multipv, info);
  }
  return [...best.values()].sort((a, b) => a.multipv - b.multipv);
}
