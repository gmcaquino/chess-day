// The app-wide save, as reactive Svelte state. Components read `progress.save`
// and change it through `progress.update(fn)`, which persists immediately.
import { loadSave, writeSave, clearSave, defaultSave } from './storage.js';

class Progress {
  save = $state(loadSave());

  /** Apply a change and persist it. `fn` may mutate the draft in place. */
  update(fn) {
    const draft = $state.snapshot(this.save);
    const next = fn(draft) ?? draft;
    this.save = next;
    writeSave(next);
  }

  reset() {
    clearSave();
    this.save = defaultSave();
  }
}

export const progress = new Progress();
