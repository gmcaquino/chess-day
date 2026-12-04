// Player preferences for every board, saved with progress (so backups keep them).
import { progress } from './progress.svelte.js';

export const DEFAULT_SETTINGS = { coordinates: true, showDests: true, animation: true, sounds: false, dailyGoal: 10 };

/** Daily goal choices (results per day); 0 turns the goal off. */
export const GOAL_CHOICES = [0, 5, 10, 20];

export const SETTING_LABELS = {
  coordinates: { label: 'Show coordinates', hint: 'Files and ranks along the edge of the board.' },
  showDests: { label: 'Show legal moves', hint: 'Dots on the squares a picked-up piece can move to.' },
  animation: { label: 'Animate moves', hint: 'Pieces slide instead of jumping. Off when your device asks for reduced motion.' },
  sounds: { label: 'Sounds', hint: 'A click for each move and a short tone for right and wrong answers.' },
};

/** Chessground options from a settings object (pure, for tests). */
export function groundOptions(settings = {}, reducedMotion = false) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  return { coordinates: s.coordinates, showDests: s.showDests, animation: s.animation && !reducedMotion };
}

/** Options for the current player, read when a board is created. */
export function boardPrefs() {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return groundOptions(progress.save.settings, reduced);
}
