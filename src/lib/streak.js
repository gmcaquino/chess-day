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
