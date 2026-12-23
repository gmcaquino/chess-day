// Cheese openings: short trap lines that win fast against players under about 1000.
// Each line runs from move 1 to checkmate, assuming the opponent falls for the trap.
// `mistake` is the ply index (from 0) of the opponent's losing move.
// `safe` is the move to play instead when defending, `accept` other moves that
// are also safe, and `idea` why the safe move works.
import { Chess } from 'chess.js';

export const CHEESE_FAMILY = 'Cheese openings';

const LINES = [
  {
    name: "Fool's Mate",
    side: 'black',
    san: ['f3', 'e5', 'g4', 'Qh4#'],
    mistake: 2,
    ifNot: 'Against normal moves this is just 1...e5: develop your knights and bishops and castle.',
    safe: 'Nc3',
    accept: ['e3', 'e4', 'd4'],
    idea: '2.Nc3 develops and leaves your g-pawn at home, so a queen check on h4 can be blocked with g3.',
  },
  {
    name: "Scholar's Mate",
    side: 'white',
    san: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'],
    mistake: 5,
    ifNot: 'If Black guards f7 with 3...g6 or 3...Qe7, stop chasing with the queen: develop with Nf3 and Nc3 and castle.',
    safe: 'g6',
    accept: ['Qe7'],
    idea: '3...g6 attacks the queen and shuts her path to f7.',
  },
  {
    name: "Legal's Mate",
    side: 'white',
    san: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'],
    mistake: 9,
    ifNot: 'If Black answers 5.Nxe5 with 5...dxe5, take the bishop with 6.Qxg4 and you are a pawn up.',
    safe: 'dxe5',
    accept: ['Be6'],
    idea: "5...dxe5 takes the knight and leaves White's queen alone. After 6.Qxg4 you are about a pawn down, but there is no mate.",
  },
  {
    name: 'Blackburne Shilling Gambit',
    side: 'black',
    san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5', 'Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#'],
    mistake: 8,
    ifNot: "If White doesn't grab on e5 (4.Nxd4 or 4.O-O), the trap is gone: develop with ...Nf6 and ...Bc5 and castle.",
    safe: 'Bxf7+',
    accept: ['O-O'],
    idea: "5.Bxf7+ takes a pawn with check instead of walking into the queen's attack. You end up slightly worse, but there is no quick mate.",
  },
  {
    name: 'Stafford Gambit',
    side: 'black',
    san: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'Nc6', 'Nxc6', 'dxc6', 'd3', 'Bc5', 'Bg5', 'Nxe4', 'Bxd8', 'Bxf2+', 'Ke2', 'Bg4#'],
    mistake: 10,
    ifNot: 'If White plays 6.Be2 or 6.Nc3 instead, keep developing with ...O-O and ...Re8 and keep aiming at f2.',
    safe: 'Be2',
    accept: [],
    idea: "6.Be2 covers g4 and gets you ready to castle, so Black's attack on f2 is much harder to start.",
  },
  {
    name: 'Englund Gambit Trap',
    side: 'black',
    san: ['d4', 'e5', 'dxe5', 'Nc6', 'Nf3', 'Qe7', 'Bf4', 'Qb4+', 'Bd2', 'Qxb2', 'Bc3', 'Bb4', 'Qd2', 'Bxc3', 'Qxc3', 'Qc1#'],
    mistake: 10,
    ifNot: 'If White defends calmly (6.Nc3 or 4.Qd5), the extra pawn is gone: get your pieces out quickly and castle.',
    safe: 'Nc3',
    accept: [],
    idea: '6.Nc3 develops and keeps your bishop on d2 guarding c1. If 6...Bb4, 7.Rb1 chases the queen.',
  },
  {
    name: 'Kieninger Trap (Budapest Gambit)',
    side: 'black',
    san: ['d4', 'Nf6', 'c4', 'e5', 'dxe5', 'Ng4', 'Nf3', 'Nc6', 'Bf4', 'Bb4+', 'Nbd2', 'Qe7', 'a3', 'Ngxe5', 'axb4', 'Nd3#'],
    mistake: 14,
    ifNot: "If White doesn't take the bishop with 8.axb4, trade it on d2 and castle: you have won your pawn back with a good game.",
    safe: 'Nxe5',
    accept: ['e3'],
    idea: "8.Nxe5 takes a knight that could jump to d3. Still don't take on b4 next: the other knight can mate on d3.",
  },
];

const toUci = (chess, sans) =>
  sans.map((s) => {
    const m = chess.move(s);
    return m.from + m.to + (m.promotion || '');
  });

/**
 * The trap lines in the shape of other opening lines (id, eco, name, family, san, uci),
 * plus side, trap: { mistake, ifNot } and mateIn (the trapping side's moves). Shortest first.
 * Ids start at 900000 so they never clash with the openings file.
 */
export function cheeseLines() {
  return LINES.map((l, i) => {
    const chess = new Chess();
    const uci = toUci(chess, l.san);
    if (!chess.isCheckmate()) throw new Error(`${l.name} does not end in checkmate`);
    return {
      id: 900000 + i,
      eco: 'Trap',
      name: l.name,
      family: CHEESE_FAMILY,
      variation: '',
      san: l.san,
      uci,
      side: l.side,
      mateIn: Math.ceil(l.san.length / 2),
      trap: { mistake: l.mistake, ifNot: l.ifNot },
    };
  }).sort((a, b) => a.san.length - b.san.length);
}

/**
 * The "Defend it" side of each trap: you play the trapped side and the line ends
 * on the safe move, played instead of the blunder. Same order rules as
 * cheeseLines, with ids from 910000 (a trap's defend id is its id + 10000).
 */
export function defendLines() {
  return LINES.map((l, i) => {
    const san = [...l.san.slice(0, l.mistake), l.safe];
    return {
      id: 910000 + i,
      eco: 'Trap',
      name: l.name,
      family: CHEESE_FAMILY,
      variation: '',
      san,
      uci: toUci(new Chess(), san),
      side: l.side === 'white' ? 'black' : 'white',
      defend: { blunder: l.san[l.mistake], accept: l.accept, idea: l.idea },
    };
  });
}

/** A note when `san` at ply `ply` of a defend line is safe too, though not the move to learn; else null. */
export function alsoSafe(line, ply, san) {
  const last = line?.san.length - 1;
  if (!line?.defend || ply !== last || !line.defend.accept.includes(san)) return null;
  const n = `${Math.floor(ply / 2) + 1}${ply % 2 === 0 ? '.' : '...'}`;
  return `${n}${san} is also safe; the move to learn is ${n}${line.san[last]}.`;
}

/** "3...Nf6??" for the opponent's losing move. */
export function mistakeLabel(line) {
  const i = line.trap.mistake;
  const n = Math.floor(i / 2) + 1;
  return `${n}${i % 2 === 0 ? '.' : '...'}${line.san[i]}??`;
}

/** A note for ply `i` of a trap line (the mistake, the mate, or the safe move's idea), or null for an ordinary move. */
export function trapNote(line, i) {
  if (line?.defend) return i === line.san.length - 1 ? line.defend.idea : null;
  if (!line?.trap) return null;
  if (i === line.trap.mistake) return `This is the mistake you're hoping for. If they don't fall for it: ${line.trap.ifNot}`;
  if (i === line.san.length - 1) return 'Checkmate!';
  return null;
}
