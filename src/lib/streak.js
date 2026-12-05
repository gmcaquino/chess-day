// Daily training streak: days in a row with at least one result in any area.
// Results log a per-day count in save.activity ({ 'YYYY-MM-DD': n }); older
// saves fall back to the timestamps in each area's rating history.

/** Local calendar day for a timestamp, as YYYY-MM-DD. */
export function dayKey(t) {
  const d = new Date(t);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Count one result for the day of `now`; keeps the log to about a year. */
export function logActivity(save, now = Date.now()) {
  const log = (save.activity ??= {});
  const key = dayKey(now);
  log[key] = (log[key] ?? 0) + 1;
  const days = Object.keys(log);
  if (days.length > 400) for (const k of days.sort().slice(0, days.length - 400)) delete log[k];
}

/** Results per day, from the activity log plus history saved before it existed. */
export function activityByDay(save) {
  const fromHistory = {};
  for (const area of Object.values(save.ratings ?? {})) {
    for (const h of area?.history ?? []) {
      const k = dayKey(h.t);
      fromHistory[k] = (fromHistory[k] ?? 0) + 1;
    }
  }
  return { ...fromHistory, ...(save.activity ?? {}) };
}

/**
 * { streak, today }: days in a row up to today (or up to yesterday, so the
 * streak survives until you train today) and results logged today.
 */
export function trainingStreak(save, now = Date.now()) {
  const days = activityByDay(save);
  const today = days[dayKey(now)] ?? 0;
  const cursor = new Date(now);
  if (!today) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days[dayKey(cursor.getTime())]) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { streak, today };
}

/**
 * Progress towards the daily goal, or null when the goal is off.
 * { goal, done, pct (0-100), reached }
 */
export function goalProgress(today, goal) {
  if (!goal || goal <= 0) return null;
  const done = Math.max(0, today ?? 0);
  return { goal, done, pct: Math.min(100, Math.round((done / goal) * 100)), reached: done >= goal };
}

/**
 * Results for each of the last `n` days, oldest first, ending today:
 * [{ key: 'YYYY-MM-DD', count, label: 'Thu 4 Dec' }]
 */
export function recentDays(save, n = 14, now = Date.now()) {
  const days = activityByDay(save);
  const out = [];
  const d = new Date(now);
  d.setDate(d.getDate() - (n - 1));
  for (let i = 0; i < n; i++) {
    const key = dayKey(d.getTime());
    const label = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    out.push({ key, count: days[key] ?? 0, label });
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** "23 results · trained on 6 of 14 days" for a recentDays() list. */
export function recentSummary(list) {
  const total = list.reduce((a, x) => a + x.count, 0);
  const active = list.filter((x) => x.count > 0).length;
  return `${total} result${total === 1 ? '' : 's'} · trained on ${active} of ${list.length} days`;
}

/** Longest run of consecutive calendar days with at least one result, over the whole log. */
export function longestStreak(save) {
  const keys = Object.entries(activityByDay(save)).filter(([, n]) => n > 0).map(([k]) => k).sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of keys) {
    const [y, m, d] = k.split('-').map(Number);
    const day = new Date(y, m - 1, d);
    if (prev) {
      const next = new Date(prev);
      next.setDate(next.getDate() + 1);
      run = dayKey(next.getTime()) === k ? run + 1 : 1;
    } else run = 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

/** "Streak 3 days · longest 9 days", or '' with no activity yet. */
export function streakText(current, longest) {
  if (!longest) return '';
  const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
  return `Streak ${days(current)} · longest ${days(Math.max(current, longest))}`;
}
