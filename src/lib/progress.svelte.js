// The app-wide save, as reactive Svelte state. Components read `progress.save`
// and change it through `progress.update(fn)`, which persists immediately.
import { loadSave, writeSave, clearSave, defaultSave } from './storage.js';
import { recordResult } from './results.js';

class Progress {
  save = $state(loadSave());

  /** Apply a change and persist it. `fn` may mutate the draft in place. */
  update(fn) {
    const draft = $state.snapshot(this.save);
    const next = fn(draft) ?? draft;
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

  reset() {
    clearSave();
    this.save = defaultSave();
  }
}

export const progress = new Progress();
