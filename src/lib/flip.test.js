import { describe, it, expect } from 'vitest';
import { orientFor } from './flip.svelte.js';

describe('orientFor', () => {
  it('keeps the normal side when not flipped', () => {
    expect(orientFor('white', false)).toBe('white');
    expect(orientFor('black', false)).toBe('black');
  });
  it('shows the other side when flipped', () => {
    expect(orientFor('white', true)).toBe('black');
    expect(orientFor('black', true)).toBe('white');
  });
});
