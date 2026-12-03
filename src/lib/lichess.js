// Links out to Lichess (free, no account needed).

/** Lichess analysis board for a position, seen from `color`'s side. */
export function analysisUrl(fen, color = 'white') {
  const side = color === 'black' ? 'black' : 'white';
  return `https://lichess.org/analysis/standard/${fen.trim().replace(/ /g, '_')}?color=${side}`;
}
