// Minimal hash router. Hash routes need no server rewrites, so the static
// build works on any host (Amplify, previews, file servers) as-is.

export const routes = ['home', 'openings', 'repertoire', 'midgame', 'checkmate', 'tactics', 'endgames', 'vision', 'games', 'stats', 'settings'];

/** Turn a location hash like "#/midgame" into a known route name. */
export function parseHash(hash) {
  const name = (hash || '').replace(/^#\/?/, '').split(/[/?]/)[0].toLowerCase();
  return routes.includes(name) ? name : 'home';
}

/** Build the href for a route. */
export function href(route) {
  return route === 'home' ? '#/' : `#/${route}`;
}
