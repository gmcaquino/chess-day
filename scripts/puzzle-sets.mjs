// Which puzzle sets the site ships. Each puzzle can go into several sets.
// Every set is bucketed by rating (100-point buckets), with a per-set cap per bucket.
import { MATING_PATTERNS, mateLength } from '../src/lib/data/patterns.js';

const has = (p, t) => p.themes.includes(t);

/**
 * Midgame card: middlegame positions with one clearly best first move.
 * - tagged middlegame, not opening or endgame
 * - the solution wins material or a decisive edge (advantage or crushing)
 * - not a mate (those belong to the Checkmate card)
 */
export function isMidgameCandidate(p) {
  return (
    has(p, 'middlegame') &&
    !has(p, 'opening') &&
    !has(p, 'endgame') &&
    !has(p, 'mate') &&
    (has(p, 'advantage') || has(p, 'crushing'))
  );
}

export const SETS = [
  { name: 'midgame', cap: 300, test: isMidgameCandidate },
  { name: 'mate1', cap: 150, test: (p) => mateLength(p.themes) === 1 },
  { name: 'mate2', cap: 150, test: (p) => mateLength(p.themes) === 2 },
  { name: 'mate3', cap: 150, test: (p) => mateLength(p.themes) === 3 },
  { name: 'mate4', cap: 150, test: (p) => (mateLength(p.themes) ?? 0) >= 4 },
  ...MATING_PATTERNS.map((m) => ({ name: `pattern-${m.theme}`, cap: 30, test: (p) => has(p, m.theme) })),
];

// Default cap for sets that do not set their own.
export const CAP = 300;
