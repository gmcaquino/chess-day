import { describe, expect, it, vi } from 'vitest';
import { screenTracker } from './screen.svelte.js';

describe('screenTracker', () => {
  it('scrolls only when the screen changes', () => {
    const scroll = vi.fn();
    const track = screenTracker(scroll);
    track('list');
    expect(scroll).not.toHaveBeenCalled(); // first screen: nothing to reset
    track('learn:1');
    track('learn:1'); // a state change within the screen
    expect(scroll).toHaveBeenCalledTimes(1);
    track('list');
    expect(scroll).toHaveBeenCalledTimes(2);
  });
});
