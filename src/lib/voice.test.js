import { describe, expect, it } from 'vitest';
import { bestMove, parseMove, parseSquare, tokens } from './voice.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const uci = (r) => (r.move ? r.move.from + r.move.to + (r.move.promotion ?? '') : null);

describe('voice moves', () => {
  it('reads pawn and piece moves in words or notation', () => {
    expect(uci(parseMove('e4', START))).toBe('e2e4');
    expect(uci(parseMove('echo four', START))).toBe('e2e4');
    expect(uci(parseMove('pawn to d4', START))).toBe('d2d4');
    expect(uci(parseMove('knight f3', START))).toBe('g1f3');
    expect(uci(parseMove('Night to F3', START))).toBe('g1f3');
    expect(uci(parseMove('Nc3', START))).toBe('b1c3');
    expect(uci(parseMove('e2 to e4', START))).toBe('e2e4');
  });

  it('handles homophones for files and ranks', () => {
    expect(uci(parseMove('see four', START))).toBe('c2c4');
    expect(uci(parseMove('before', START))).toBe('b2b4');
    expect(uci(parseMove('bee 3', START))).toBe('b2b3');
    expect(uci(parseMove('dee for', START))).toBe('d2d4');
  });

  it('reads captures, including pawn captures by file', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
    expect(uci(parseMove('e takes d5', fen))).toBe('e4d5');
    expect(uci(parseMove('exd5', fen))).toBe('e4d5');
    const bxc6 = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3';
    expect(uci(parseMove('bishop takes c6', bxc6))).toBe('b5c6');
    expect(uci(parseMove('Bxc6', bxc6))).toBe('b5c6');
  });

  it('reads castling on either side', () => {
    const fen = 'r3k2r/pppqbppp/2np1n2/4p3/4P3/2NP1N2/PPPQBPPP/R3K2R w KQkq - 0 1';
    expect(uci(parseMove('castles kingside', fen))).toBe('e1g1');
    expect(uci(parseMove('castle queen side', fen))).toBe('e1c1');
    expect(uci(parseMove('O-O', fen))).toBe('e1g1');
    expect(parseMove('castle', fen).ambiguous).toHaveLength(2);
    expect(uci(parseMove('castles', 'r3k2r/8/8/8/8/8/8/4K2R w Kkq - 0 1'))).toBe('e1g1');
  });

  it('reads promotions and leaves the piece open when none is said', () => {
    const fen = '8/4P3/8/8/8/8/k7/4K3 w - - 0 1';
    expect(uci(parseMove('e8 queen', fen))).toBe('e7e8q');
    expect(uci(parseMove('e8 promote to knight', fen))).toBe('e7e8n');
    expect(uci(parseMove('e8=R', fen))).toBe('e7e8r');
    const open = parseMove('e8', fen);
    expect(open.move.to).toBe('e8');
    expect(open.move.promotion).toBeUndefined();
  });

  it('reports ambiguity and moves that do not fit', () => {
    const fen = 'k7/8/8/8/8/8/8/1N2KN2 w - - 0 1';
    const two = parseMove('knight d2', fen);
    expect(two.ambiguous.map((m) => m.from).sort()).toEqual(['b1', 'f1']);
    expect(uci(parseMove('knight b d2', fen))).toBe('b1d2');
    expect(uci(parseMove('Nbd2', fen))).toBe('b1d2');
    expect(parseMove('queen h5', START).none).toBe(true);
    expect(parseMove('hello there', START).none).toBe(true);
  });

  it('picks the best of several recogniser guesses', () => {
    const r = bestMove(['night ef three', 'knight f3'], START);
    expect(uci(r)).toBe('g1f3');
    expect(r.heard).toBe('night ef three');
    expect(bestMove(['banana'], START)).toMatchObject({ none: true, heard: 'banana' });
  });

  it('names squares for board vision', () => {
    expect(parseSquare('e4')).toBe('e4');
    expect(parseSquare('Echo 4')).toBe('e4');
    expect(parseSquare('H8.')).toBe('h8');
    expect(parseSquare('dee five')).toBe('d5');
    expect(parseSquare('nothing')).toBeNull();
    expect(tokens('castles king side')).toEqual([{ castle: '' }, { side: 'k' }]);
  });
});
