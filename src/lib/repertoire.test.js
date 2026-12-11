import { describe, expect, it } from 'vitest';
import { addLine, addMove, asOpenings, deleteBranch, emptyRepertoire, importPgn, isMine, lines, myMoveKeys, repertoires, toPgn, tokens, treeRows } from './repertoire.js';

const W = () => emptyRepertoire('white');

describe('repertoire tree', () => {
  it('allows one move of yours and many replies', () => {
    const r = W();
    expect(isMine(r, [])).toBe(true);
    expect(addMove(r, [], 'e2e4')).toEqual({ added: true });
    expect(addMove(r, [], 'e2e4')).toEqual({ exists: true });
    expect(addMove(r, [], 'd2d4')).toEqual({ conflict: 'e2e4' });
    expect(addMove(r, ['e2e4'], 'e7e5').added).toBe(true);
    expect(addMove(r, ['e2e4'], 'c7c5').added).toBe(true);
    expect(r.moves['e2e4']).toEqual(['e7e5', 'c7c5']);
  });

  it('replaces your move on request, dropping its branch', () => {
    const r = W();
    addLine(r, ['e2e4', 'e7e5', 'g1f3']);
    expect(addMove(r, [], 'd2d4', { replace: true }).added).toBe(true);
    expect(r.moves['']).toEqual(['d2d4']);
    expect(r.moves['e2e4']).toBeUndefined();
    expect(r.moves['e2e4 e7e5']).toBeUndefined();
  });

  it('deletes a branch and everything below it', () => {
    const r = W();
    addLine(r, ['e2e4', 'e7e5', 'g1f3', 'b8c6']);
    addLine(r, ['e2e4', 'c7c5', 'g1f3']);
    expect(deleteBranch(r, ['e2e4'], 'e7e5')).toBe(true);
    expect(lines(r)).toEqual([['e2e4', 'c7c5', 'g1f3']]);
    expect(Object.keys(r.moves).some((k) => k.startsWith('e2e4 e7e5'))).toBe(false);
    expect(deleteBranch(r, ['e2e4'], 'e7e5')).toBe(false);
  });

  it('lists lines, your move keys and Learn lines', () => {
    const r = W();
    addLine(r, ['e2e4', 'e7e5', 'g1f3']);
    addLine(r, ['e2e4', 'c7c5', 'g1f3']);
    expect(lines(r)).toHaveLength(2);
    expect(myMoveKeys(r).sort()).toEqual(['e2e4', 'e2e4 c7c5 g1f3', 'e2e4 e7e5 g1f3']);
    const o = asOpenings(r);
    expect(o[0]).toMatchObject({ side: 'white', san: ['e4', 'e5', 'Nf3'] });
    expect(treeRows(r).map((x) => x.label)).toEqual(['1.e4', '1...e5', '2.Nf3', '1...c5', '2.Nf3']);
  });

  it('keeps saved repertoires and fills missing ones', () => {
    const r = repertoires({ white: { name: 'Mine', moves: { '': ['e2e4'] } } });
    expect(r.white.name).toBe('Mine');
    expect(r.black.side).toBe('black');
  });
});

describe('PGN', () => {
  it('tokenises movetext, dropping comments and numbers', () => {
    expect(tokens('[Event "x"]\n\n1. e4 {best} e5 $1 (1... c5!?) 2. Nf3 *')).toEqual(['e4', 'e5', '(', 'c5', ')', 'Nf3']);
  });

  it('round-trips a repertoire through PGN', () => {
    const r = W();
    addLine(r, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5']);
    addLine(r, ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4']);
    addLine(r, ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4']);
    addLine(r, ['e2e4', 'e7e6', 'd2d4']);
    const pgn = toPgn(r);
    expect(pgn).toContain('1. e4 e5 (1... c5 2. Nf3 d6 (2... Nc6 3. d4) 3. d4) (1... e6 2. d4) 2. Nf3 Nc6 3. Bb5');
    const back = W();
    const st = importPgn(back, pgn);
    expect(st).toEqual({ added: 13, conflicts: 0, errors: 0 });
    expect(back.moves).toEqual(r.moves);
  });

  it('skips your moves that clash, but keeps the other variations', () => {
    const r = emptyRepertoire('black');
    addLine(r, ['e2e4', 'c7c5']);
    const st = importPgn(r, '1. e4 (1. d4 d5) e5 (1... c5 2. Nf3 d6) 2. Nf3 Nc6 *');
    expect(st.conflicts).toBe(1);
    expect(r.moves['e2e4']).toEqual(['c7c5']);
    expect(r.moves['e2e4 c7c5 g1f3']).toEqual(['d7d6']);
    expect(r.moves['']).toEqual(['e2e4', 'd2d4']);
    expect(r.moves['d2d4']).toEqual(['d7d5']);
  });

  it('counts illegal moves as errors', () => {
    const r = W();
    expect(importPgn(r, '1. e4 e5 2. Ke3 *').errors).toBe(1);
    expect(lines(r)).toEqual([['e2e4', 'e7e5']]);
  });
});
