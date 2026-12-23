import { describe, expect, it } from 'vitest';
import { autoReply, backTarget, branchNote, branchPoint, learnArrow, learnOptions, learnPaths, learnTree, moveKey, newLearnedKey, nextPathIndex, openingProgress, pathPositions, pathSan, unlearnedPlies } from './learn.js';
import { bookIndex, bookOptions } from './book.js';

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

describe('playing the opening yourself', () => {
  const index = bookIndex([...openings.map((o) => ({ ...o, name: `L${o.id}` }))]);
  const paths = learnPaths(learnTree(openings, root), 'white');
  const at = (moves) => learnOptions(bookOptions(index, moves), root.uci, moves.length);
  const count = (learned) => openingProgress(paths, 'white', learned).learned;

  it('starts at the initial position with nothing learned and waits for White', () => {
    expect(pathPositions([])[0].fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(count({})).toBe(0);
    expect(autoReply(at([]), 0, 'white')).toBe(null);
    expect(autoReply(at([]), 0, 'black')).toBe('e2e4');
  });

  it('offers only the opening\'s own move inside the opening, even when another is more popular', () => {
    expect(bookOptions(index, []).map((o) => o.uci)).toEqual(['e2e4']);
    expect(at(['e2e4']).map((o) => o.uci)).toEqual(['e7e5']);
    const two = [{ uci: 'c7c5' }, { uci: 'e7e5' }];
    expect(learnOptions(two, root.uci, 1).map((o) => o.uci)).toEqual(['e7e5']);
    expect(autoReply(learnOptions(two, root.uci, 1), 1, 'white')).toBe('e7e5');
    expect(learnOptions(two, root.uci, root.uci.length)).toBe(two);
    expect(learnOptions(two, [], 0)).toBe(two);
  });

  it('adds exactly one learned move for your move and none for the opponent\'s', () => {
    const learned = {};
    const moves = [];
    const counts = [];
    for (const u of root.uci) {
      moves.push(u);
      const key = newLearnedKey(moves, 'white', learned);
      if (key) learned[key] = 1;
      counts.push(count(learned));
    }
    expect(counts).toEqual([1, 1, 2, 2, 3]);
    expect(newLearnedKey(['e2e4'], 'white', learned)).toBe(null);
  });

  it('shows an arrow for your move until it is learned', () => {
    expect(learnArrow(paths, [], 'white', at([]))).toEqual([{ orig: 'e2', dest: 'e4', brush: 'green' }]);
    expect(learnArrow(paths, [], 'white', at([]), { e2e4: 1 })).toEqual([]);
    expect(learnArrow(paths, ['e2e4'], 'white', at(['e2e4']))).toEqual([]); // opponent's turn
    // After the opening, a White branch arrows the repertoire move, else the first option.
    const bc5 = [...root.uci, 'f8c5'];
    const branch = [{ uci: 'b2b4' }, { uci: 'c2c3' }];
    expect(learnArrow(paths, bc5, 'white', branch)[0]).toMatchObject({ orig: 'c2', dest: 'c3' });
    expect(learnArrow(paths, [...root.uci, 'h7h6'], 'white', branch)[0]).toMatchObject({ orig: 'b2', dest: 'b4' });
  });

  it('goes back to your own turn inside the opening', () => {
    // White, five-move opening: from 4 plies back to 2, then 0.
    expect(backTarget(3, 'white', 5)).toBe(2);
    expect(backTarget(1, 'white', 5)).toBe(0);
    expect(backTarget(-1, 'white', 5)).toBe(0);
    // Black keeps White's first move, also with a one-move opening.
    expect(backTarget(2, 'black', 5)).toBe(1);
    expect(backTarget(0, 'black', 1)).toBe(1);
    // After the opening, and in repertoire Learn (no opening moves), one move at a time.
    expect(backTarget(5, 'white', 5)).toBe(5);
    expect(backTarget(6, 'white', 5)).toBe(6);
    expect(backTarget(0, 'black', 0)).toBe(0);
  });
});
