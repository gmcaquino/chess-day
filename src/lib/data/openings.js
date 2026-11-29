// Shared by the build script (Node) and the app: shapes of the openings data.

/** Parse one Lichess openings TSV file (columns: eco, name, pgn). */
export function parseOpeningsTsv(text) {
  const [header, ...lines] = text.trim().split('\n');
  const cols = header.split('\t');
  const at = (name) => cols.indexOf(name);
  const [iEco, iName, iPgn] = [at('eco'), at('name'), at('pgn')];
  return lines
    .filter((l) => l.trim())
    .map((l) => {
      const c = l.split('\t');
      return { eco: c[iEco], name: c[iName], pgn: c[iPgn] };
    });
}

/** "Sicilian Defense: Najdorf Variation, English Attack" -> family + variation. */
export function splitName(name) {
  const i = name.indexOf(':');
  if (i < 0) return { family: name.trim(), variation: '' };
  return { family: name.slice(0, i).trim(), variation: name.slice(i + 1).trim() };
}

/** Turn "1. e4 c5 2. Nf3" into ['e4', 'c5', 'Nf3']. */
export function pgnToSan(pgn) {
  return pgn
    .replace(/\d+\.(\.\.)?/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Build the static openings file.
 * Output: { families: [{ name, count }], openings: [{ id, eco, name, family, variation, san, uci }] }
 * Moves are validated with chess.js; any line that fails to replay is dropped.
 */
export function buildOpenings(rows, Chess) {
  const openings = [];
  const seen = new Set();
  for (const row of rows) {
    const san = pgnToSan(row.pgn);
    const chess = new Chess();
    const uci = [];
    try {
      for (const m of san) {
        const mv = chess.move(m);
        uci.push(mv.from + mv.to + (mv.promotion || ''));
      }
    } catch {
      continue;
    }
    const key = uci.join(' ');
    if (seen.has(key)) continue;
    seen.add(key);
    const { family, variation } = splitName(row.name);
    openings.push({ id: openings.length, eco: row.eco, name: row.name, family, variation, san, uci });
  }

  const counts = new Map();
  for (const o of openings) counts.set(o.family, (counts.get(o.family) || 0) + 1);
  const families = [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return { source: 'lichess-org/chess-openings (CC0)', families, openings };
}

/** Load the openings file in the browser. */
export async function loadOpenings(fetchImpl = fetch) {
  const res = await fetchImpl('/data/openings.json');
  if (!res.ok) throw new Error(`openings.json: HTTP ${res.status}`);
  return res.json();
}
