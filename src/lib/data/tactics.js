// Tactical themes for the Tactics card, keyed by their Lichess theme tag.
// Used by the puzzle build (one set per theme) and by the Tactics screen (lessons, labels).
// `tags` lists every Lichess tag that counts as the theme (defaults to [theme]).
export const TACTIC_THEMES = [
  { theme: 'fork', name: 'Fork', idea: 'One piece attacks two or more enemy pieces at once, so the opponent can only save one of them. Knights are the classic forking piece, but queens, pawns and kings fork too.' },
  { theme: 'pin', name: 'Pin', idea: 'A piece cannot move without exposing a more valuable piece (or the king) behind it. Attack the pinned piece again, or use the fact that it no longer defends anything.' },
  { theme: 'skewer', name: 'Skewer', idea: 'A reverse pin: a valuable piece is attacked along a line and has to step aside, leaving the piece behind it to be taken.' },
  { theme: 'discoveredAttack', name: 'Discovered attack', idea: 'Moving one piece uncovers an attack by another piece behind it. The moving piece is free to make a second threat, so the opponent faces two at once.' },
  { theme: 'doubleCheck', name: 'Double check', idea: 'A discovered check where the moving piece also gives check. The king must move, because nothing can block or capture two checking pieces at once.' },
  { theme: 'xRayAttack', name: 'X-ray attack', idea: 'A piece attacks or defends a square through an enemy piece in the way. Once that piece is exchanged or moves, the hidden power counts.' },
  { theme: 'deflection', name: 'Deflection', idea: 'Force a defender away from the square or piece it guards, often with a check or a capture it cannot refuse, then take what it was protecting.' },
  { theme: 'attraction', name: 'Attraction', idea: 'Lure an enemy piece, often the king, onto a square where it can be forked, checked or mated, usually with a sacrifice.' },
  { theme: 'clearance', name: 'Clearance', idea: 'Move a piece out of the way, often with tempo, to open a line or free a square for another piece to use.' },
  { theme: 'interference', name: 'Interference', idea: 'Put a piece between an enemy piece and the square or piece it defends, cutting the line of defence.' },
  { theme: 'capturingDefender', name: 'Removing the defender', idea: 'Capture the piece that guards something important. Once the defender is gone, the target falls.' },
  { theme: 'hangingPiece', name: 'Hanging piece', idea: 'An enemy piece is left undefended or under-defended. Spot it and take it, or attack it in a way that wins it.' },
  { theme: 'trappedPiece', name: 'Trapped piece', idea: 'A piece has no safe square to go to. Attack it and it is lost, often a bishop or queen that wandered too far.' },
  { theme: 'promotion', name: 'Promotion', tags: ['promotion', 'advancedPawn'], idea: 'An advanced pawn is close to queening. Push it, clear its path or win the piece that stops it.' },
  { theme: 'intermezzo', name: 'Zwischenzug', idea: 'Before making the expected move (often a recapture), play an in-between move with a stronger threat first, then come back to it.' },
  { theme: 'quietMove', name: 'Quiet move', idea: 'The winning move is not a check or a capture, but it creates a threat that cannot be met, or takes away the last defence.' },
  { theme: 'sacrifice', name: 'Sacrifice', idea: 'Give up material on purpose to open lines to the king, deflect a defender or win back more than you gave.' },
  { theme: 'defensiveMove', name: 'Defensive move', idea: 'The opponent has a strong threat. Find the precise move that parries it and keeps your position together, sometimes the only one.' },
];

export const tacticByTheme = Object.fromEntries(TACTIC_THEMES.map((t) => [t.theme, t]));

/** Whether a puzzle's themes contain a tactic theme (any of its tags). */
export function hasTactic(themes, t) {
  return (t.tags ?? [t.theme]).some((tag) => themes.includes(tag));
}

/** The tactic themes a puzzle's themes contain, in list order. */
export function tacticsOf(themes = []) {
  return TACTIC_THEMES.filter((t) => hasTactic(themes, t));
}

/** Puzzle set name for a tactic theme. */
export const tacticSet = (theme) => `tactic-${theme}`;
