// Board flip: a view-only toggle shared by the training boards (KAN-208).
// Each new puzzle, position or question calls resetFlip() so it starts from
// the normal side again.

export const view = $state({ flipped: false });

/** The orientation to show for a board whose normal side is `color`. */
export function orientFor(color, flipped) {
  if (!flipped) return color;
  return color === 'black' ? 'white' : 'black';
}

export const oriented = (color) => orientFor(color, view.flipped);
export const toggleFlip = () => (view.flipped = !view.flipped);
export const resetFlip = () => (view.flipped = false);
