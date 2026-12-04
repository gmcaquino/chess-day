/** Copy text to the clipboard; resolves true on success, false when unavailable or refused. */
export async function copyText(text, nav = globalThis.navigator) {
  try {
    if (!nav?.clipboard?.writeText) return false;
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
