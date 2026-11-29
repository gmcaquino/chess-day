import { AREAS } from './storage.js';
import { seedRating } from './rating.js';

/**
 * Finish onboarding on a save draft. elo may be null (skipped).
 * Seeds all three area ratings from the official rating. Only applies to
 * areas the player has not played yet, so re-running never wipes progress.
 */
export function completeOnboarding(save, elo, source) {
  const valid = Number.isFinite(elo) && elo > 0;
  const start = seedRating(valid ? elo : undefined, source);
  save.seedElo = valid ? Math.round(elo) : null;
  save.seedSource = valid ? source : null;
  for (const area of AREAS) {
    if (save.ratings[area].games === 0) save.ratings[area].rating = start;
  }
  save.onboarded = true;
  return save;
}
