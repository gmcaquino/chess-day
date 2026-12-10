import { describe, expect, it } from 'vitest';
import { analyseGame, findMistakes, gameFromPgn, judge, moveLabel, parseChessCom, parseLichess, pawns, positions, splitPgn } from './mygames.js';

const PGN = `[Event "Casual"]
[Site "https://lichess.org/abcd1234"]
[Date "2026.12.01"]
[White "Me"]
[Black "Them"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1`;

describe('parsing games', () => {
  it('reads a PGN for the named player, case-insensitively', () => {
    const g = gameFromPgn(PGN, 'me');
    expect(g.color).toBe('white');
    expect(g.opponent).toBe('Them');
    expect(g.date).toBe('2026-12-01');
    expect(g.url).toBe('https://lichess.org/abcd1234');
    expect(g.uci.slice(0, 2)).toEqual(['e2e4', 'e7e5']);
    expect(g.san.at(-1)).toBe('Nf3#');
  });

  it('skips games without the player', () => {
    expect(gameFromPgn(PGN, 'someone')).toBeNull();
  });

  it('parses Lichess NDJSON and Chess.com archives', () => {
    const li = parseLichess(JSON.stringify({ id: 'abcd1234', variant: 'standard', pgn: PGN }) + '\n' + JSON.stringify({ id: 'x', variant: 'chess960', pgn: PGN }), 'Me');
    expect(li).toHaveLength(1);
    expect(li[0].id).toBe('lichess:abcd1234');
    const cc = parseChessCom({ games: [{ url: 'https://www.chess.com/game/live/1', uuid: 'u1', rules: 'chess', pgn: PGN }, { rules: 'chess960', pgn: PGN }] }, 'THEM');
    expect(cc).toHaveLength(1);
    expect(cc[0].color).toBe('black');
    expect(cc[0].url).toBe('https://www.chess.com/game/live/1');
  });

  it('splits a multi-game PGN file', () => {
    expect(splitPgn(`${PGN}\n\n${PGN}`)).toHaveLength(2);
  });
});

describe('finding mistakes', () => {
  const game = gameFromPgn(PGN, 'Me');
  const n = game.uci.length;

  it('flags a big eval drop on the player\'s move only', () => {
    // White is fine until 6.Rf1 (ply 10), which drops from +1.0 to -3.0.
    const evals = new Array(n + 1).fill(100);
    evals[11] = -300;
    evals[12] = -300;
    const best = new Array(n + 1).fill('a2a3');
    const m = findMistakes(game, evals, best);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ ply: 10, played: 'h1f1', playedSan: 'Rf1', before: 100, after: -300, swing: 400 });
    expect(m[0].fen).toBe(positions(game.uci)[10]);
  });

  it('ignores small drops, already-lost positions and best moves', () => {
    const evals = new Array(n + 1).fill(100);
    evals[11] = 0; // only 1 pawn
    expect(findMistakes(game, evals, new Array(n + 1).fill('a2a3'))).toHaveLength(0);
    const lost = new Array(n + 1).fill(-900);
    lost[11] = -1500;
    expect(findMistakes(game, lost, new Array(n + 1).fill('a2a3'))).toHaveLength(0);
    const drop = new Array(n + 1).fill(100);
    drop[11] = -300;
    const best = new Array(n + 1).fill('a2a3');
    best[10] = 'h1f1';
    expect(findMistakes(game, drop, best)).toHaveLength(0);
  });

  it('reads evals from the black side for a black player', () => {
    const g = gameFromPgn(PGN, 'Them');
    const evals = new Array(n + 1).fill(-100); // black +1 throughout
    evals[10] = 200; // after 5...Qxg2 (ply 9) black is -2
    const m = findMistakes(g, evals, new Array(n + 1).fill('a7a6'));
    expect(m.map((x) => x.ply)).toEqual([9]);
    expect(m[0].swing).toBe(300);
  });
});

describe('analysis and grading', () => {
  it('analyses only positions around the player\'s moves and can be cancelled', async () => {
    const game = gameFromPgn(PGN, 'Me');
    const seen = [];
    const res = await analyseGame(game, async (fen) => (seen.push(fen), { bestMove: 'a2a3', lines: [{ score: { cp: 10 } }] }));
    expect(seen.length).toBeGreaterThan(0);
    expect(res.evals[0]).toBeNull();
    expect(res.evals[6]).toBe(10);
    expect(res.evals[7]).toBe(-10); // black to move, +10 for black
    expect(await analyseGame(game, async () => ({}), { cancelled: true })).toBeNull();
  });

  it('accepts the best move or one close to it', async () => {
    const p = { fen: positions(['e2e4'])[0], best: 'e2e4', played: 'g2g4' };
    const grade = async () => ({ lines: [{ pv: ['e2e4'], score: { cp: 40 } }, { pv: ['d2d4'], score: { cp: 20 } }] });
    expect((await judge(p, 'e2e4', grade)).correct).toBe(true);
    expect((await judge(p, 'g2g4', grade)).correct).toBe(false);
    expect((await judge(p, 'd2d4', grade)).correct).toBe(true);
    expect((await judge(p, 'd2d4', grade, 10)).correct).toBe(false);
  });

  it('formats labels', () => {
    expect(moveLabel(10)).toBe('6.');
    expect(moveLabel(9)).toBe('5...');
    expect(pawns(-300)).toBe('-3.0');
    expect(pawns(1500)).toBe('winning');
  });
});

import { addAnalysis, answer, emptyGames, queue } from './mygamesStore.js';

describe('my games store', () => {
  it('queues new puzzles, then brings misses back when due and retires solved ones', () => {
    const game = gameFromPgn(PGN, 'Me');
    const d = addAnalysis(emptyGames(), game, [{ ply: 10, fen: 'f', played: 'h1f1', best: 'a2a3', before: 100, after: -300, swing: 400 }]);
    expect(d.games[game.id].mistakes).toBe(1);
    expect(d.games[game.id].uci).toBeUndefined();
    const id = `${game.id}#10`;
    expect(queue(d).map((p) => p.id)).toEqual([id]);
    answer(d, id, false, 0);
    expect(queue(d, 1000)).toHaveLength(0);
    expect(queue(d, 2 * 86400000).map((p) => p.id)).toEqual([id]);
    answer(d, id, true, 0);
    answer(d, id, true, 0);
    answer(d, id, true, 0);
    expect(d.puzzles[id].done).toBe(true);
    // A first-time correct answer retires it straight away.
    const d2 = addAnalysis(emptyGames(), game, [{ ply: 10 }]);
    answer(d2, id, true);
    expect(queue(d2)).toHaveLength(0);
  });
});
