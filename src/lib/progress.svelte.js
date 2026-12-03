// The app-wide save, as reactive Svelte state. Components read `progress.save`
// and change it through `progress.update(fn)`, which persists immediately.
import { loadSave, writeSave, clearSave, defaultSave } from './storage.js';
import { recordResult } from './results.js';

class Progress {
  save = $state(loadSave());

  /** Apply a change and persist it. `fn` may mutate the draft in place. */
  update(fn) {
    const draft = $state.snapshot(this.save);
    const out = fn(draft);
    // Only accept a returned value if it is a whole save; otherwise keep the mutated draft.
    const next = out && typeof out === 'object' && !Array.isArray(out) && 'ratings' in out ? out : draft;
    this.save = next;
    writeSave(next);
  }

  /** Record a finished puzzle for an area; returns { before, after, delta }. */
  record(area, puzzle, score) {
    let change;
    this.update((s) => {
      change = recordResult(s, area, puzzle, score);
    });
    return change;
  }

  /** Replace everything with a restored save and persist it. */
  replace(save) {
    this.save = save;
    writeSave(save);
  }

  reset() {
    clearSave();
    this.save = defaultSave();
  }
}

export const progress = new Progress();
