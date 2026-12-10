import { describe, expect, it } from 'vitest';
import { branchNote, branchPoint, learnPaths, learnTree, moveKey, nextPathIndex, openingProgress, pathPositions, pathSan, unlearnedPlies } from './learn.js';

// A small Italian-style tree. Root: 1.e4 e5 2.Nf3 Nc6 3.Bc4
const L = (id, uci) => ({ id, uci, san: [] });
const root = L(1, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4']);
const openings = [
  root,
  L(2, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3']), // Giuoco: 3...Bc5 4.c3
  L(3, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6']),
  L(4, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'b2b4']), // Evans: less popular White choice
  L(5, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3']), // Two Knights: 3...Nf6 4.d3
  L(6, ['e2e4', 'c7c5']), // not an extension of the root
];

describe('learn paths', () => {
  const tree = learnTree(openings, root);
  const paths = learnPaths(tree, 'white');

  it('only uses lines that extend the opening', () => {
    expect(tree.count).toBe(5);
    expect(tree.children.has('e2e4')).toBe(true);
    expect([...tree.children.get('e2e4').children.keys()]).toEqual(['e7e5']);
  });

  it('follows one repertoire choice for the player and branches on every opponent reply', () => {
    expect(paths).toEqual([
      ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6'],
      ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3'],
    ]);
  });

  it('plays the other side when studying as Black', () => {
    const black = learnPaths(tree, 'black');
    // Black picks 3...Bc5 (most lines); White's 4th-move replies each become a line.
    expect(black.map((p) => p[5])).toEqual(['f8c5', 'f8c5']);
    expect(black.map((p) => p[6])).toEqual(['c2c3', 'b2b4']);
  });

  it('picks the next path with an unlearned move', () => {
    expect(nextPathIndex(paths, 'white', {})).toBe(0);
    const learned = {};
    for (const i of unlearnedPlies(paths[0], 'white')) learned[moveKey(paths[0], i)] = 1;
    expect(nextPathIndex(paths, 'white', learned)).toBe(1);
    // Shared moves are already learned on the second path.
    expect(unlearnedPlies(paths[1], 'white', learned)).toEqual([6]);
    for (const i of unlearnedPlies(paths[1], 'white', learned)) learned[moveKey(paths[1], i)] = 1;
    expect(nextPathIndex(paths, 'white', learned)).toBe(-1);
    expect(openingProgress(paths, 'white', learned)).toEqual({ learned: 5, total: 5 });
  });

  it('rewinds only to the branch point and names the split', () => {
    expect(branchPoint(null, paths[0])).toBe(0);
    expect(branchPoint(paths[0], paths[1])).toBe(5);
    expect(branchNote(null, paths[0])).toBe('');
    expect(branchNote(paths[0], paths[1])).toBe('New branch: after 3.Bc4, Black can also play 3...Nf6');
  });

  it('gives SAN and positions along a path', () => {
    expect(pathSan(paths[1])).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3']);
    const pos = pathPositions(paths[1]);
    expect(pos).toHaveLength(8);
    expect(pos[1].lastMove).toEqual(['e2', 'e4']);
    expect(pos[0].fen.startsWith('rnbqkbnr/pppppppp')).toBe(true);
  });
});
