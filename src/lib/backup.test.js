import { describe, it, expect } from 'vitest';
import { backupFilename, readBackup, puzzlesPlayed } from './backup.js';
import { defaultSave, exportSave } from './storage.js';

describe('backup', () => {
  it('names the file by local date', () => {
    expect(backupFilename(new Date(2026, 0, 5))).toBe('chess-day-backup-2026-01-05.json');
  });

  it('round-trips a save', () => {
    const save = defaultSave();
    save.ratings.midgame.rating = 1500;
    save.ratings.midgame.games = 7;
    const r = readBackup(exportSave(save));
    expect(r.ok).toBe(true);
    expect(r.save.ratings.midgame.rating).toBe(1500);
    expect(puzzlesPlayed(r.save)).toBe(7);
  });

  it('rejects files that are not backups', () => {
    expect(readBackup('not json').ok).toBe(false);
    expect(readBackup('{"hello":1}').ok).toBe(false);
    expect(readBackup('{"hello":1}').error).toMatch(/Chess Day backup/);
  });
});
