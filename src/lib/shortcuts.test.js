import { describe, it, expect } from 'vitest';
import { shortcutKey, isNext, SHORTCUT_HELP } from './shortcuts.js';

const el = (matches = []) => ({ closest: (sel) => (matches.some((m) => sel.includes(m)) ? {} : null) });
const noDialog = { querySelector: () => null };
const dialog = { querySelector: () => ({}) };
const ev = (key, extra = {}) => ({ key, target: el(), ...extra });

describe('shortcutKey', () => {
  it('lower-cases plain keys', () => {
    expect(shortcutKey(ev('H'), noDialog)).toBe('h');
    expect(shortcutKey(ev('2'), noDialog)).toBe('2');
    expect(shortcutKey(ev('Enter'), noDialog)).toBe('enter');
  });
  it('ignores modifiers, repeats and handled events', () => {
    expect(shortcutKey(ev('h', { ctrlKey: true }), noDialog)).toBe(null);
    expect(shortcutKey(ev('h', { metaKey: true }), noDialog)).toBe(null);
    expect(shortcutKey(ev('n', { repeat: true }), noDialog)).toBe(null);
    expect(shortcutKey(ev('n', { defaultPrevented: true }), noDialog)).toBe(null);
  });
  it('ignores typing in a field', () => {
    expect(shortcutKey(ev('h', { target: el(['input']) }), noDialog)).toBe(null);
  });
  it('leaves Enter on a focused button to the browser', () => {
    expect(shortcutKey(ev('Enter', { target: el(['button']) }), noDialog)).toBe(null);
    expect(shortcutKey(ev('n', { target: el(['button']) }), noDialog)).toBe('n');
  });
  it('does nothing while a dialog is open', () => {
    expect(shortcutKey(ev('n'), dialog)).toBe(null);
  });
});

describe('isNext', () => {
  it('is N or Enter', () => {
    expect(isNext('n')).toBe(true);
    expect(isNext('enter')).toBe(true);
    expect(isNext('h')).toBe(false);
  });
});

describe('SHORTCUT_HELP', () => {
  it('lists each key once, with a description', () => {
    const keys = SHORTCUT_HELP.flatMap((s) => s.keys);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SHORTCUT_HELP.every((s) => s.keys.length && s.what)).toBe(true);
    expect(keys).toEqual(expect.arrayContaining(['N', 'H', 'F', '?', 'Esc']));
  });
});
