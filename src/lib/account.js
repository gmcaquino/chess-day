// Personal account (KAN-63): sign in with email and password, and keep the
// save in a Supabase table so progress follows the player between devices.
// Talks to the Supabase Auth and REST APIs with plain fetch, so no client
// library is needed. The publishable key is public by design; the table is
// protected by row level security (each account reads and writes only its own
// row) and sign-ups are limited to the owner's email in the database.

export const SUPABASE_URL = 'https://xvsqfcesuwixnltkybmu.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_-_yDwbciSENDVeto2ySOKQ_AMbLD-zc';
export const SESSION_KEY = 'chess-day-account';

/** Read the stored session, or null. */
export function loadSession(storage = globalThis.localStorage) {
  try {
    const s = JSON.parse(storage?.getItem(SESSION_KEY) ?? 'null');
    return s && s.access_token && s.refresh_token ? s : null;
  } catch {
    return null;
  }
}

export function storeSession(session, storage = globalThis.localStorage) {
  try {
    if (session) storage.setItem(SESSION_KEY, JSON.stringify(session));
    else storage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/** Keep only what we need from an Auth token response. */
export function toSession(body, now = Date.now()) {
  return {
    access_token: body.access_token,
    refresh_token: body.refresh_token,
    expires_at: now + (body.expires_in ?? 3600) * 1000,
    email: body.user?.email ?? null,
    user_id: body.user?.id ?? null,
  };
}

/** Turn an Auth error into a sentence for the player. */
export function authMessage(body, status) {
  const raw = String(body?.msg ?? body?.error_description ?? body?.message ?? body?.error ?? '');
  if (/invalid login credentials/i.test(raw)) return 'Email or password is wrong.';
  if (/database error saving new user|sign-?ups are (closed|disabled|not allowed)/i.test(raw)) return 'Sign-ups are closed. This Chess Day is private.';
  if (/already registered|already exists/i.test(raw)) return 'That account already exists. Sign in instead.';
  if (/password/i.test(raw)) return raw.endsWith('.') ? raw : `${raw}.`;
  if (status === 429) return 'Too many tries. Wait a minute and try again.';
  return raw ? `Could not sign in: ${raw}` : 'Could not reach the server. Check your connection.';
}

/**
 * Pick which save wins when the device and the account differ.
 * The newer `savedAt` wins, except that a device with nothing played yet takes the account's save.
 * Returns 'cloud', 'local' or 'same'.
 */
export function pickNewer(local, cloud) {
  if (!cloud) return 'local';
  if (!local) return 'cloud';
  const played = (s) => Object.values(s.ratings ?? {}).reduce((n, r) => n + (r?.games ?? 0), 0);
  const lt = Date.parse(local.savedAt ?? '') || 0;
  const ct = Date.parse(cloud.savedAt ?? '') || 0;
  if (lt === ct) return 'same';
  if (played(local) === 0 && (played(cloud) > 0 || !local.onboarded)) return 'cloud';
  return ct > lt ? 'cloud' : 'local';
}

async function call(path, { method = 'GET', token, body, headers = {}, fetchFn = globalThis.fetch } = {}) {
  let res;
  try {
    res = await fetchFn(`${SUPABASE_URL}${path}`, {
      method,
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, status: 0, body: null };
  }
  const text = await res.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { message: text };
  }
  return { ok: res.ok, status: res.status, body: parsed };
}

/** Sign in. Resolves { ok, session } or { ok: false, error }. */
export async function signIn(email, password, fetchFn) {
  const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, fetchFn });
  return r.ok ? { ok: true, session: toSession(r.body) } : { ok: false, error: authMessage(r.body, r.status) };
}

/** Create the account, then sign in. */
export async function signUp(email, password, fetchFn) {
  const r = await call('/auth/v1/signup', { method: 'POST', body: { email, password }, fetchFn });
  if (!r.ok) return { ok: false, error: authMessage(r.body, r.status) };
  if (r.body?.access_token) return { ok: true, session: toSession(r.body) };
  return signIn(email, password, fetchFn);
}

/** Refresh an expiring session. Resolves the new session or null. */
export async function refresh(session, fetchFn) {
  const r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token }, fetchFn });
  return r.ok ? toSession(r.body) : null;
}

export async function signOut(session, fetchFn) {
  await call('/auth/v1/logout', { method: 'POST', token: session.access_token, fetchFn });
}

/** Read the account's save: { ok, save } (save is null when none is stored yet). */
export async function pullSave(session, fetchFn) {
  const r = await call('/rest/v1/saves?select=data,updated_at', { token: session.access_token, fetchFn });
  if (!r.ok) return { ok: false, status: r.status };
  return { ok: true, save: r.body?.[0]?.data ?? null };
}

/** Store the save in the account (insert or replace the one row). */
export async function pushSave(session, save, fetchFn) {
  const r = await call('/rest/v1/saves?on_conflict=user_id', {
    method: 'POST',
    token: session.access_token,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: { user_id: session.user_id, data: save, updated_at: new Date().toISOString() },
    fetchFn,
  });
  return { ok: r.ok, status: r.status };
}
