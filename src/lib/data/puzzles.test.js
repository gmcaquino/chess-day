import { describe, expect, it } from 'vitest';
import { bucketOf, createCollector, fromRow, isGoodQuality, parseCsvLine, toRow } from './puzzles.js';

const line = '00sHx,q3k1nr/1pp1nQpp/3p4/1P2p3/4P3/B1PP1b2/B5PP/5K2 b k - 0 17,e8d7 a2e6 d7d8 f7f8,1760,80,83,72,mate mateIn2 middlegame short,https://lichess.org/yyznGmXs/black#34,Italian_Game';

describe('puzzle data', () => {
  it('parses a CSV line', () => {
    const p = parseCsvLine(line);
    expect(p).toMatchObject({ id: '00sHx', rating: 1760, deviation: 80, popularity: 83, plays: 72 });
    expect(p.themes).toEqual(['mate', 'mateIn2', 'middlegame', 'short']);
    expect(parseCsvLine('PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags')).toBeNull();
  });

  it('filters by quality', () => {
    const p = parseCsvLine(line);
    expect(isGoodQuality(p)).toBe(false);
    expect(isGoodQuality({ ...p, popularity: 90, plays: 1000 })).toBe(true);
  });

  it('buckets and clamps ratings', () => {
    expect(bucketOf(1760)).toBe(1700);
    expect(bucketOf(250)).toBe(400);
    expect(bucketOf(3300)).toBe(2900);
  });

  it('round-trips compact rows', () => {
    const p = parseCsvLine(line);
    const back = fromRow(toRow(p));
    expect(back.moves).toEqual(['e8d7', 'a2e6', 'd7d8', 'f7f8']);
    expect(back.themes).toEqual(p.themes);
  });

  it('collects into sets with a cap', () => {
    const p = parseCsvLine(line);
    const c = createCollector([{ name: 'mate', test: (x) => x.themes.includes('mate') }, { name: 'none', test: () => false }], 2);
    for (let i = 0; i < 5; i++) c.add({ ...p, id: `p${i}` });
    const r = c.result();
    expect(r.mate[1700]).toHaveLength(2);
    expect(r.none).toEqual({});
  });
});
