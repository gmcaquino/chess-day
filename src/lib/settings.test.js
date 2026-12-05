import { describe, it, expect, vi } from 'vitest';
vi.mock('./progress.svelte.js', () => ({ progress: { save: {} } }));
import { groundOptions, DEFAULT_SETTINGS, autoQueenOn, boardTheme } from './settings.js';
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
  it('defaults to slate and rejects unknown themes', () => {
    expect(boardTheme()).toBe('slate');
    expect(boardTheme({ boardTheme: 'neon' })).toBe('slate');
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
