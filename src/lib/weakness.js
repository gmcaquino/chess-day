// Pick the mating pattern most worth practising next from the player's record.

/** Smoothed success rate, so 0/1 is not judged as harshly as 0/5. */
export function successScore({ solved = 0, failed = 0 } = {}) {
  return (solved + 1) / (solved + failed + 2);
}

/**
 * { pattern, reason }: the weakest pattern with at least one miss
 * (lowest smoothed success, then most misses); otherwise the first pattern
 * not yet practised; otherwise null when every pattern is solid.
 */
export function suggestPattern(patterns, seen = {}) {
  const missed = patterns
    .filter((p) => seen[p.theme]?.failed > 0)
    .sort((a, b) => successScore(seen[a.theme]) - successScore(seen[b.theme]) || seen[b.theme].failed - seen[a.theme].failed);
  if (missed.length) return { pattern: missed[0], reason: 'weak' };
  const fresh = patterns.find((p) => !seen[p.theme]);
  if (fresh) return { pattern: fresh, reason: 'new' };
  return null;
}

/** The patterns before and after this one in list order, wrapping at the ends. */
export function adjacentPatterns(patterns, theme) {
  const i = patterns.findIndex((p) => p.theme === theme);
  if (i < 0 || patterns.length < 2) return { prev: null, next: null };
  const n = patterns.length;
  return { prev: patterns[(i - 1 + n) % n], next: patterns[(i + 1) % n] };
}

/** One line on the player's record with a pattern. */
export function patternRecord(s) {
  return s ? `${s.solved} solved, ${s.failed} missed` : 'Not practised yet';
}
