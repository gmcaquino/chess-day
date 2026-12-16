// The signed-in account as reactive state, and the sync between this device's
// save and the copy stored in the account (KAN-63).
import { progress } from './progress.svelte.js';
import { migrate } from './storage.js';
import * as api from './account.js';

const PUSH_DELAY = 2000;

class Account {
  session = $state(api.loadSession());
  status = $state('idle'); // 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
  lastSync = $state(null);
  #timer = null;

  get signedIn() {
    return !!this.session;
  }

  get email() {
    return this.session?.email ?? null;
  }

  /** A session with a fresh access token, refreshing it if needed; null if signed out. */
  async #token() {
    if (!this.session) return null;
    if (Date.now() < this.session.expires_at - 60_000) return this.session;
    const next = await api.refresh(this.session);
    if (next) this.#setSession(next);
    return next;
  }

  #setSession(s) {
    this.session = s;
    api.storeSession(s);
  }

  async signIn(email, password, create = false) {
    const r = await (create ? api.signUp : api.signIn)(email.trim(), password);
    if (!r.ok) return r;
    this.#setSession(r.session);
    await this.sync();
    return { ok: true };
  }

  async signOut() {
    clearTimeout(this.#timer);
    const s = this.session;
    this.#setSession(null);
    this.status = 'idle';
    this.lastSync = null;
    if (s) await api.signOut(s);
  }

  /** Pull the account's save; keep whichever of the two is newer and upload if the device wins. */
  async sync() {
    const s = await this.#token();
    if (!s) return;
    this.status = 'syncing';
    const pulled = await api.pullSave(s);
    if (!pulled.ok) return this.#failed(pulled.status);
    const local = $state.snapshot(progress.save);
    const cloud = pulled.save ? migrate(pulled.save) : null;
    const winner = api.pickNewer(local, cloud);
    if (winner === 'cloud') progress.adopt(cloud);
    if (winner === 'local') {
      const pushed = await api.pushSave(s, local);
      if (!pushed.ok) return this.#failed(pushed.status);
    }
    this.status = 'synced';
    this.lastSync = new Date();
  }

  /** Upload soon after a change, batching quick runs of changes into one request. */
  schedulePush() {
    if (!this.session) return;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.push(), PUSH_DELAY);
  }

  async push() {
    const s = await this.#token();
    if (!s) return;
    this.status = 'syncing';
    const r = await api.pushSave(s, $state.snapshot(progress.save));
    if (!r.ok) return this.#failed(r.status);
    this.status = 'synced';
    this.lastSync = new Date();
  }

  #failed(status) {
    if (status === 401) {
      // The session is no longer valid (for example, signed out elsewhere).
      this.#setSession(null);
      this.status = 'idle';
      return;
    }
    this.status = status === 0 ? 'offline' : 'error';
  }
}

export const account = new Account();

/** Wire sync into the app: upload after changes, pull on start and when the app comes back. */
export function startSync(win = globalThis.window) {
  progress.onChange = () => account.schedulePush();
  account.sync();
  win?.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') account.sync();
    else if (account.signedIn) account.push();
  });
  win?.addEventListener('online', () => account.sync());
}
