import { describe, it, expect } from 'vitest';
import { authMessage, pickNewer, toSession, loadSession, storeSession, signIn, signUp } from './account.js';

const save = (savedAt, games = 1, onboarded = true) => ({ savedAt, onboarded, ratings: { openings: { games } } });
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const reply = (status, body) => async () => ({ ok: status < 300, status, text: async () => JSON.stringify(body) });

describe('pickNewer', () => {
  it('prefers the newer save', () => {
    expect(pickNewer(save('2026-12-01T00:00:00Z'), save('2026-12-02T00:00:00Z'))).toBe('cloud');
    expect(pickNewer(save('2026-12-03T00:00:00Z'), save('2026-12-02T00:00:00Z'))).toBe('local');
    expect(pickNewer(save('2026-12-02T00:00:00Z'), save('2026-12-02T00:00:00Z'))).toBe('same');
  });
  it('uploads when the account is empty', () => expect(pickNewer(save('2026-12-01T00:00:00Z'), null)).toBe('local'));
  it('takes the account save on a fresh device even if the device is newer', () => {
    expect(pickNewer(save('2026-12-09T00:00:00Z', 0, false), save('2026-12-01T00:00:00Z'))).toBe('cloud');
    expect(pickNewer(save('2026-12-09T00:00:00Z', 0, true), save('2026-12-01T00:00:00Z', 5))).toBe('cloud');
  });
});

describe('sessions', () => {
  it('stores and reads back a session', () => {
    const s = mem();
    const session = toSession({ access_token: 'a', refresh_token: 'r', expires_in: 60, user: { email: 'x@y.z', id: 'u' } }, 1000);
    expect(session.expires_at).toBe(61000);
    storeSession(session, s);
    expect(loadSession(s)).toEqual(session);
    storeSession(null, s);
    expect(loadSession(s)).toBeNull();
  });
});

describe('auth', () => {
  it('explains wrong passwords and closed sign-ups', () => {
    expect(authMessage({ msg: 'Invalid login credentials' }, 400)).toBe('Email or password is wrong.');
    expect(authMessage({ msg: 'Database error saving new user' }, 500)).toMatch(/Sign-ups are closed/);
    expect(authMessage(null, 0)).toMatch(/connection/);
  });
  it('signs in and returns a session', async () => {
    const r = await signIn('a@b.c', 'pw', reply(200, { access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { email: 'a@b.c', id: 'u' } }));
    expect(r.ok).toBe(true);
    expect(r.session.user_id).toBe('u');
  });
  it('reports a refused sign-up', async () => {
    const r = await signUp('a@b.c', 'pw', reply(500, { msg: 'Database error saving new user' }));
    expect(r).toEqual({ ok: false, error: expect.stringMatching(/closed/) });
  });
});
