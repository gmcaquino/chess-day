// Back up and restore progress as a small JSON file.
import { exportSave, importSave } from './storage.js';

/** File name for a backup made on `date`, e.g. chess-day-backup-2026-12-02.json */
export function backupFilename(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `chess-day-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

/** Start a download of the save as a JSON file. */
export function downloadBackup(save, doc = document) {
  const blob = new Blob([exportSave(save)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url;
  a.download = backupFilename();
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Total puzzles played in a save, for the restore confirmation. */
export function puzzlesPlayed(save) {
  return Object.values(save.ratings ?? {}).reduce((n, r) => n + (r?.games ?? 0), 0);
}

/**
 * Read a backup file's text. Returns { ok: true, save } or { ok: false, error }
 * with a message fit to show the player.
 */
export function readBackup(text) {
  try {
    return { ok: true, save: importSave(text) };
  } catch {
    return { ok: false, error: "That file isn't a Chess Day backup." };
  }
}
