// Keyboard shortcuts for the training screens.

/**
 * The shortcut a keydown means, lower-cased ('h', 'n', '1', 'enter', ...),
 * or null when it should be left alone: a modifier is held, the player is
 * typing in a field, Enter is pressed on a focused control (the browser
 * already clicks it), or a dialog such as the promotion picker is open.
 */
export function shortcutKey(e, doc = globalThis.document) {
  if (!e || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.repeat) return null;
  const t = e.target;
  if (t?.closest?.('input, textarea, select, [contenteditable="true"]')) return null;
  if (doc?.querySelector?.('[role="dialog"]')) return null;
  const key = (e.key || '').toLowerCase();
  if (key === 'enter' && t?.closest?.('button, a, [role="button"], [role="tab"]')) return null;
  return key || null;
}

/** Is this the "next" shortcut (N or Enter)? */
export const isNext = (key) => key === 'n' || key === 'enter';

/** Every shortcut on the training screens, for the ? help sheet. */
export const SHORTCUT_HELP = [
  { keys: ['N', 'Enter'], what: 'Next puzzle, or skip this one' },
  { keys: ['H'], what: 'Hint' },
  { keys: ['S'], what: 'Show the answer or solution' },
  { keys: ['1', '2', '3'], what: 'Pick a candidate move (Midgame)' },
  { keys: ['←', '→'], what: 'Step back and forward through a line' },
  { keys: ['Home', 'End'], what: 'Jump to the start or end of a line' },
  { keys: ['Esc'], what: 'Leave a line replay, or close this sheet' },
  { keys: ['F'], what: 'Flip the board' },
  { keys: ['?'], what: 'Show these shortcuts' },
];
