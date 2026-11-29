# Chess Day

A chess puzzle trainer with three areas:

- **Openings**: walk through and drill the openings you pick, or quiz yourself on the best reply.
- **Midgame decisions**: choose the best of three candidate moves, with an engine explanation.
- **Checkmates**: learn named mating patterns, with difficulty that scales with your rating.

Built with Svelte, [chessground](https://github.com/lichess-org/chessground), [chess.js](https://github.com/jhlywa/chess.js) and Stockfish (WebAssembly). Puzzle and opening data come from the Lichess open databases (CC0).

## Branches and environments

| Branch | Purpose | Deploys to |
| --- | --- | --- |
| `main` | Released code only | Production |
| `develop` | Integration branch, default for PRs | QA / staging |

Work happens on short-lived branches and reaches `main` only through a release or hotfix. See [CONTRIBUTING.md](CONTRIBUTING.md) for the full flow.

## Licence

GPL-3.0. See [LICENSE](LICENSE). chessground is GPL-3.0, so this project is too.

## Run locally

Requires Node 20 or newer.

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # static site in dist/
npm run preview  # serve dist/ with the same COOP/COEP headers as production
```

Routes are hash based (`#/openings`, `#/midgame`, `#/checkmate`), so the static build needs no server rewrites.
