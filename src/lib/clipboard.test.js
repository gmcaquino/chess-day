import { describe, expect, it } from 'vitest';
import { copyText } from './clipboard.js';

describe('copyText', () => {
  it('writes to the clipboard', async () => {
    let got = '';
    expect(await copyText('fen', { clipboard: { writeText: async (t) => { got = t; } } })).toBe(true);
    expect(got).toBe('fen');
  });
  it('returns false without a clipboard or when refused', async () => {
    expect(await copyText('x', {})).toBe(false);
    expect(await copyText('x', { clipboard: { writeText: async () => { throw new Error('denied'); } } })).toBe(false);
  });
});
