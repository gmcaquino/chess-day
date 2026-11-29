import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { buildOpenings, parseOpeningsTsv, pgnToSan, splitName } from './openings.js';

const tsv = `eco\tname\tpgn
B90\tSicilian Defense: Najdorf Variation\t1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6
C50\tItalian Game\t1. e4 e5 2. Nf3 Nc6 3. Bc4
C50\tItalian Game: duplicate\t1. e4 e5 2. Nf3 Nc6 3. Bc4
A00\tBroken\t1. e4 e4
`;

describe('openings data', () => {
  it('parses the TSV', () => {
    const rows = parseOpeningsTsv(tsv);
    expect(rows).toHaveLength(4);
    expect(rows[1]).toEqual({ eco: 'C50', name: 'Italian Game', pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4' });
  });

  it('splits family and variation', () => {
    expect(splitName('Sicilian Defense: Najdorf Variation')).toEqual({ family: 'Sicilian Defense', variation: 'Najdorf Variation' });
    expect(splitName('Italian Game')).toEqual({ family: 'Italian Game', variation: '' });
  });

  it('turns PGN into SAN moves', () => {
    expect(pgnToSan('1. e4 c5 2. Nf3')).toEqual(['e4', 'c5', 'Nf3']);
  });

  it('builds validated, de-duplicated lines', () => {
    const data = buildOpenings(parseOpeningsTsv(tsv), Chess);
    expect(data.openings).toHaveLength(2);
    expect(data.openings[1].uci).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4']);
    expect(data.families.map((f) => f.name).sort()).toEqual(['Italian Game', 'Sicilian Defense']);
  });
});
