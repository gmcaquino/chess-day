import { describe, it, expect, vi } from 'vitest';
vi.mock('./progress.svelte.js', () => ({ progress: { save: {} } }));
import { groundOptions, DEFAULT_SETTINGS, autoQueenOn, boardTheme, isDefaultSettings, restoreDefaults } from './settings.js';
import { defaultSave, migrate } from './storage.js';

describe('board settings', () => {
  it('defaults everything on', () => {
    expect(groundOptions()).toEqual({ coordinates: true, showDests: true, animation: true });
  });
  it('respects choices and reduced motion', () => {
    expect(groundOptions({ coordinates: false, showDests: false }, true)).toEqual({ coordinates: false, showDests: false, animation: false });
  });
  it('is filled in for saves made before settings existed', () => {
    const old = defaultSave();
    delete old.settings;
    expect(migrate(old).settings).toEqual(DEFAULT_SETTINGS);
  });
});

describe('boardTheme', () => {
  it('defaults to glacier and rejects unknown themes', () => {
    expect(boardTheme()).toBe('glacier');
    expect(boardTheme({ boardTheme: 'neon' })).toBe('glacier');
    expect(boardTheme({ boardTheme: 'wood' })).toBe('wood');
  });
});

describe('autoQueenOn', () => {
  it('is off by default and follows the setting', () => {
    expect(DEFAULT_SETTINGS.autoQueen).toBe(false);
    expect(autoQueenOn()).toBe(false);
    expect(autoQueenOn({ autoQueen: true })).toBe(true);
  });
});

describe('restore defaults', () => {
  it('knows when every setting is already at its default', () => {
    expect(isDefaultSettings()).toBe(true);
    expect(isDefaultSettings({ ...DEFAULT_SETTINGS })).toBe(true);
    expect(isDefaultSettings({ boardTheme: 'wood' })).toBe(false);
    expect(isDefaultSettings({ dailyGoal: 0 })).toBe(false);
  });
  it('resets settings and leaves progress alone', () => {
    const save = defaultSave();
    save.settings = { ...DEFAULT_SETTINGS, coordinates: false, sounds: true, dailyGoal: 20, boardTheme: 'green' };
    save.ratings.midgame.rating = 1650;
    save.activity = { '2026-12-09': 4 };
    save.openings.studyList = [12];
    restoreDefaults(save);
    expect(save.settings).toEqual(DEFAULT_SETTINGS);
    expect(save.settings).not.toBe(DEFAULT_SETTINGS);
    expect(save.ratings.midgame.rating).toBe(1650);
    expect(save.activity).toEqual({ '2026-12-09': 4 });
    expect(save.openings.studyList).toEqual([12]);
  });
});
