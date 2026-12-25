// Popularity of book moves and lines (master games), shared by the build script
// and the app. Positions are keyed like learned moves: the UCI moves that lead
// to them, space-separated ('' for the starting position). A line's popularity
// is the number of games in which its last move was played.

/** Every branch point of the openings data: Map(key -> Set of book moves), for positions with 2+ book moves. */
export function branchPositions(openings) {
  const kids = new Map();
  for (const o of openings) {
    for (let i = 0; i < o.uci.length; i++) {
      const key = o.uci.slice(0, i).join(' ');
      if (!kids.has(key)) kids.set(key, new Set());
      kids.get(key).add(o.uci[i]);
    }
  }
  for (const [k, s] of kids) if (s.size < 2) kids.delete(k);
  return kids;
}

/**
 * Share of games for a move from a position, in percent (0-100), or null when
 * the position has no data. `data` is popularity.json's `positions`.
 */
export function moveShare(data, key, uci) {
  const p = data?.[key];
  if (!p || !p.total) return null;
  return (100 * (p.moves[uci] ?? 0)) / p.total;
}

/** "83%", "7%", "0.6%" or "rare" (under 0.5%, or never played by masters). */
export function shareText(pct) {
  if (pct === null || pct === undefined) return '';
  if (pct < 0.5) return 'rare';
  return pct < 1 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
}

// The explorer writes castling as king-takes-rook (e1h1); the openings data as e1g1.
const CASTLE = { e1h1: 'e1g1', e1a1: 'e1c1', e8h8: 'e8g8', e8a8: 'e8c8' };

/** An explorer response as a position: its games, and the games of each move in `book`. */
export function explorerPosition(json, book) {
  const games = (m) => m.white + m.draws + m.black;
  const moves = {};
  for (const m of json.moves ?? []) {
    const uci = book.has(m.uci) ? m.uci : CASTLE[m.uci];
    if (book.has(uci)) moves[uci] = games(m);
  }
  return { total: games(json), moves };
}

/** The position a line's last move is played from, as a popularity key. */
export function lineParent(opening) {
  return opening.uci.slice(0, -1).join(' ');
}

/** Games of every line that ends at a branch position, read from `positions`: { id: games }. */
export function branchLineGames(openings, positions) {
  const branches = branchPositions(openings);
  const lines = {};
  for (const o of openings) {
    const key = lineParent(o);
    if (branches.has(key) && positions[key]) lines[o.id] = positions[key].moves[o.uci.at(-1)] ?? 0;
  }
  return lines;
}

/**
 * The other lines still without a count in `lines` (0 is a count), by the
 * position to fetch: Map(key -> { book: Set of their last moves, lines }).
 */
export function unfetchedLines(openings, lines) {
  const branches = branchPositions(openings);
  const todo = new Map();
  for (const o of openings) {
    const key = lineParent(o);
    if (branches.has(key) || lines[o.id] !== undefined) continue;
    if (!todo.has(key)) todo.set(key, { book: new Set(), lines: [] });
    todo.get(key).book.add(o.uci.at(-1));
    todo.get(key).lines.push(o);
  }
  return todo;
}

/** Load popularity.json in the browser, once; both parts are {} when missing, so the app works without it. */
let cached;
function fetchPopularity(fetchImpl) {
  // ?v=2: the first file had no `lines`, and the service worker would serve it once more.
  cached ??= fetchImpl('/data/popularity.json?v=2')
    .then((r) => (r.ok ? r.json() : {}))
    .then((j) => ({ positions: j.positions ?? {}, lines: j.lines ?? {} }))
    .catch(() => ((cached = undefined), { positions: {}, lines: {} }));
  return cached;
}

/** The file's `positions`. */
export function loadPopularity(fetchImpl = fetch) {
  return fetchPopularity(fetchImpl).then((p) => p.positions);
}

/** The file's `lines` ({ opening id: games }); {} if it hasn't arrived within `timeout` ms. */
export function loadLineGames(fetchImpl = fetch, timeout = 5000) {
  const request = fetchPopularity(fetchImpl);
  let timer;
  const gaveUp = new Promise((resolve) => {
    timer = setTimeout(() => {
      if (cached === request) cached = undefined; // ask again next time
      resolve({});
    }, timeout);
  });
  return Promise.race([request.then((p) => p.lines), gaveUp]).finally(() => clearTimeout(timer));
}
