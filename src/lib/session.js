/** Session score for a training screen: kept in memory, never saved. */

export const EMPTY_TALLY = Object.freeze({ right: 0, total: 0, streak: 0 });

/** Add one answer. */
export function addAnswer(t, ok) {
  return { right: t.right + (ok ? 1 : 0), total: t.total + 1, streak: ok ? t.streak + 1 : 0 };
}

/** "3 of 4 this session · 2 in a row", or '' before the first answer. */
export function tallyText(t) {
  if (!t.total) return '';
  const parts = [`${t.right} of ${t.total} this session`];
  if (t.streak >= 2) parts.push(`${t.streak} in a row`);
  return parts.join(' · ');
}
