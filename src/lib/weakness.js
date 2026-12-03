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
