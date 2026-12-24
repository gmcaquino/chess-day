# Chess Day

A chess puzzle trainer with three areas:

- **Openings**: learn the openings you pick move by move, then drill them from memory: play the line, quiz yourself on the best reply or review the moves that are due.
- **Midgame decisions**: choose the best of three candidate moves, with an engine explanation.
- **Checkmates**: learn named mating patterns, with difficulty that scales with your rating.

Each area keeps its own rating. A progress screen shows rating history and recent activity, with a daily streak and goal. Settings cover board colours, sounds and coordinates, and you can back up your progress to a file. Everything is stored in your browser; there are no accounts.

Built with Svelte, [chessground](https://github.com/lichess-org/chessground), [chess.js](https://github.com/jhlywa/chess.js) and Stockfish (WebAssembly). Puzzle and opening data come from the Lichess open databases (CC0).

## Branches and environments

| Branch | Purpose | Deploys to |
| --- | --- | --- |
| `main` | Released code only | Production |
| `develop` | Integration branch, default for PRs | QA / staging |

Work happens on short-lived branches and reaches `main` only through a release or hotfix. See [CONTRIBUTING.md](CONTRIBUTING.md) for the full flow.

## Licence

GPL-3.0. See [LICENSE](LICENSE). chessground is GPL-3.0, so this project is too.

The pieces and the knight in the app icon are the cburnett set by Colin M.L. Burnett (CC BY-SA 3.0 / GPL), as shipped with chessground.

The interface typeface is Instrument Sans (SIL Open Font License 1.1), bundled through Fontsource.

## Run locally

Requires Node 20 or newer.

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # static site in dist/
npm run preview  # serve dist/ with the same COOP/COEP headers as production
```

## Install on a phone

On iPhone, open the site in Safari, tap Share, then **Add to Home Screen**. On Android or desktop Chrome, use **Install app**. The installed app opens full screen, and screens and puzzles you have already loaded work offline (`public/sw.js`).

Routes are hash based (`#/openings`, `#/midgame`, `#/checkmate`), so the static build needs no server rewrites.
