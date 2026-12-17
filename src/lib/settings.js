// Player preferences for every board, saved with progress (so backups keep them).
import { progress } from './progress.svelte.js';

export const DEFAULT_SETTINGS = { coordinates: true, showDests: true, animation: true, sounds: false, autoQueen: false, dailyGoal: 10, boardTheme: 'glacier', learnBatch: 10, voice: true, voiceListen: false };

/** Board colour choices: [light, dark] square colours, used for the Settings swatches. */
export const BOARD_THEMES = {
  glacier: { label: 'Glacier', colors: ['#dfe8ec', '#7b97a4'] },
  slate: { label: 'Slate', colors: ['#ecebf0', '#b2adc3'] },
  green: { label: 'Green', colors: ['#eeeed2', '#769656'] },
  wood: { label: 'Wood', colors: ['#f0d9b5', '#b58863'] },
};

/** The saved board theme, falling back to glacier for unknown values. */
export function boardTheme(settings = {}) {
  return BOARD_THEMES[settings.boardTheme] ? settings.boardTheme : 'glacier';
}

/** Daily goal choices (results per day); 0 turns the goal off. */
export const GOAL_CHOICES = [0, 5, 10, 20];

export const SETTING_LABELS = {
  coordinates: { label: 'Show coordinates', hint: 'Files and ranks along the edge of the board.' },
  showDests: { label: 'Show legal moves', hint: 'Dots on the squares a picked-up piece can move to.' },
  animation: { label: 'Animate moves', hint: 'Pieces slide instead of jumping. Off when your device asks for reduced motion.' },
  autoQueen: { label: 'Always promote to a queen', hint: 'Skip the piece picker when a pawn reaches the last rank.' },
  sounds: { label: 'Sounds', hint: 'A click for each move and a short tone for right and wrong answers.' },
  voice: { label: 'Voice moves', hint: 'A mic button under the board: say a move like "knight f3" or "castles kingside". Needs Chrome or Safari.' },
  voiceListen: { label: 'Keep listening', hint: 'The mic stays on between moves until you tap it again, so you can play by voice alone.' },
};

/** Are all settings at their defaults? (pure, for tests) */
export function isDefaultSettings(settings = {}) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  return Object.keys(DEFAULT_SETTINGS).every((k) => s[k] === DEFAULT_SETTINGS[k]);
}

/** Put every preference back to its default; the rest of the save is untouched. */
export function restoreDefaults(save) {
  save.settings = { ...DEFAULT_SETTINGS };
  return save;
}

/** Chessground options from a settings object (pure, for tests). */
export function groundOptions(settings = {}, reducedMotion = false) {
  const s = { ...DEFAULT_SETTINGS, ...settings };
  return { coordinates: s.coordinates, showDests: s.showDests, animation: s.animation && !reducedMotion };
}

/** Should promotions skip the picker and become a queen? (pure, for tests) */
export const autoQueenOn = (settings = {}) => Boolean({ ...DEFAULT_SETTINGS, ...settings }.autoQueen);

/** Is the voice moves mic shown? (pure, for tests) */
export const voiceOn = (settings = {}) => Boolean({ ...DEFAULT_SETTINGS, ...settings }.voice);

/** Does the mic keep listening between moves? (pure, for tests) */
export const voiceListenOn = (settings = {}) => Boolean({ ...DEFAULT_SETTINGS, ...settings }.voiceListen);

/** Options for the current player, read when a board is created. */
export function boardPrefs() {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return groundOptions(progress.save.settings, reduced);
}
