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
