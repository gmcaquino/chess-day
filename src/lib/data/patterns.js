// Named mating patterns, keyed by their Lichess theme tag.
// Used by the puzzle build (set names) and by the Checkmate card (lessons, labels).
export const MATING_PATTERNS = [
  { theme: 'backRankMate', name: 'Back-rank mate', idea: 'The king is trapped on its first rank by its own pawns and a rook or queen mates along that rank.' },
  { theme: 'smotheredMate', name: 'Smothered mate', idea: 'A knight mates a king that is boxed in by its own pieces.' },
  { theme: 'anastasiaMate', name: "Anastasia's mate", idea: 'A knight and a rook or queen trap the king against the side of the board.' },
  { theme: 'arabianMate', name: 'Arabian mate', idea: 'A rook and a knight mate the king in the corner.' },
  { theme: 'bodenMate', name: "Boden's mate", idea: 'Two bishops on criss-crossing diagonals mate a king blocked by its own pieces.' },
  { theme: 'doubleBishopMate', name: 'Double bishop mate', idea: 'Two bishops on neighbouring diagonals deliver mate together.' },
  { theme: 'dovetailMate', name: 'Dovetail mate', idea: 'A queen mates diagonally next to the king while its own pieces block the escape squares.' },
  { theme: 'hookMate', name: 'Hook mate', idea: 'A rook, a knight and a pawn combine, with the knight guarding the rook.' },
  { theme: 'operaMate', name: 'Opera mate', idea: 'A rook mates on the back rank, protected by a bishop.' },
  { theme: 'pillsburysMate', name: "Pillsbury's mate", idea: 'A rook and a bishop mate a castled king on the g- or h-file.' },
  { theme: 'epauletteMate', name: 'Epaulette mate', idea: 'The king is flanked by its own pieces on both sides, like shoulder pads, and mated head on.' },
  { theme: 'cornerMate', name: 'Corner mate', idea: 'A rook or queen and a knight trap the king in the corner.' },
  { theme: 'triangleMate', name: 'Triangle mate', idea: 'A queen and a rook form a triangle around the king.' },
  { theme: 'swallowstailMate', name: "Swallow's tail mate", idea: 'A queen mates directly in front of the king, whose diagonal retreats are blocked by its own pieces.' },
  { theme: 'morphysMate', name: "Morphy's mate", idea: 'A bishop mates the cornered king while a rook cuts off the escape file.' },
  { theme: 'blindSwineMate', name: 'Blind swine mate', idea: 'Two rooks on the seventh rank mate the king.' },
  { theme: 'killBoxMate', name: 'Kill box mate', idea: 'A rook and a queen build a box the king cannot leave.' },
  { theme: 'vukovicMate', name: 'Vukovic mate', idea: 'A rook mates with the help of a knight, with the king on the edge.' },
  { theme: 'balestraMate', name: 'Balestra mate', idea: 'A bishop mates from a distance while a queen covers the escape squares.' },
];

export const patternByTheme = Object.fromEntries(MATING_PATTERNS.map((p) => [p.theme, p]));

/** The named patterns a puzzle's themes contain. */
export function patternsOf(themes) {
  return themes.filter((t) => patternByTheme[t]).map((t) => patternByTheme[t]);
}

/** Mate length from a puzzle's themes: 1..5, or null if it is not a mate puzzle. */
export function mateLength(themes) {
  for (let n = 1; n <= 5; n++) if (themes.includes(`mateIn${n}`)) return n;
  return themes.includes('mate') ? 5 : null;
}
