// The openings data for counting what is saved (Home and Stats). Loaded only
// when both kinds are saved, the one case where the count needs it.
import { getOpenings } from './openings.js';
import { linesById, savedTotals } from './myOpenings.js';

/** `{ byId }`, null until loaded (and for good if loading fails). Call while a component starts. */
export function savedOpenings(save) {
  let byId = $state.raw(null);
  $effect(() => {
    if (!byId && !savedTotals(save())) getOpenings().then((d) => (byId = linesById(d.openings))).catch(() => {});
  });
  return {
    get byId() {
      return byId;
    },
  };
}
