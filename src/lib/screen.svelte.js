// A screen swapped in place keeps the old scroll position, so it would open part
// way down. Each place that swaps screens names the one showing, and the window
// goes back to the top when that name changes.

/** Returns a function to call with the showing screen's name; `scroll` runs when it changes. */
export function screenTracker(scroll = () => window.scrollTo(0, 0)) {
  let last;
  return (screen) => {
    if (last !== undefined && screen !== last) scroll();
    last = screen;
  };
}

/** Call once from a component with a getter for the name of the screen it shows. */
export function topOnNewScreen(screen) {
  const track = screenTracker();
  $effect(() => track(String(screen())));
}
