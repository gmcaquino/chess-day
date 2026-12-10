import { describe, expect, it } from 'vitest';
import { TACTIC_THEMES, hasTactic, tacticByTheme, tacticsOf, tacticSet } from './tactics.js';
import { isTacticCandidate, SETS } from '../../../scripts/puzzle-sets.mjs';

describe('tactic themes', () => {
  it('has a name and an idea for every theme, with unique tags', () => {
    expect(TACTIC_THEMES.length).toBeGreaterThanOrEqual(15);
    for (const t of TACTIC_THEMES) {
      expect(t.name).toBeTruthy();
      expect(t.idea.length).toBeGreaterThan(40);
    }
    expect(new Set(TACTIC_THEMES.map((t) => t.theme)).size).toBe(TACTIC_THEMES.length);
  });

  it('finds the themes in a puzzle, counting extra tags', () => {
    expect(tacticsOf(['fork', 'middlegame', 'advancedPawn']).map((t) => t.theme)).toEqual(['fork', 'promotion']);
    expect(tacticsOf(['endgame'])).toEqual([]);
    expect(hasTactic(['promotion'], tacticByTheme.promotion)).toBe(true);
  });

  it('names one puzzle set per theme', () => {
    expect(tacticSet('fork')).toBe('tactic-fork');
    const names = SETS.map((s) => s.name);
    for (const t of TACTIC_THEMES) expect(names).toContain(tacticSet(t.theme));
  });

  it('keeps mates and long lines out of tactic sets', () => {
    const fork = tacticByTheme.fork;
    expect(isTacticCandidate({ themes: ['fork'], moves: 'a b c d' }, fork)).toBe(true);
    expect(isTacticCandidate({ themes: ['fork', 'mate'], moves: 'a b' }, fork)).toBe(false);
    expect(isTacticCandidate({ themes: ['pin'], moves: 'a b' }, fork)).toBe(false);
    expect(isTacticCandidate({ themes: ['fork'], moves: 'a b c d e f g h i' }, fork)).toBe(false);
  });
});
