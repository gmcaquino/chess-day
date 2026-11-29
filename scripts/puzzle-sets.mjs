// Which puzzle sets the site ships. Each puzzle can go into several sets.
export const SETS = [
  { name: 'mate', test: (p) => p.themes.includes('mate') },
  { name: 'middlegame', test: (p) => p.themes.includes('middlegame') && !p.themes.includes('mate') },
];

// Max puzzles kept per set per 100-point rating bucket.
export const CAP = 300;
