# Stockfish engine files

Stockfish 19 "lite" builds from [stockfish.js](https://github.com/nmrugg/stockfish.js) v19.0.1 (npm package `stockfish@19.0.1`, `bin/`), GPL-3.0 (see COPYING.txt).

- `stockfish-19-lite.js` + `.wasm`: multi-threaded, used when the page is cross-origin isolated.
- `stockfish-19-lite-single.js` + `.wasm`: single-threaded fallback.

Files are copied unmodified and served from the same origin, so they load under COEP. To update, replace them with the same files from a newer package version and update `ENGINE_FILES` in `src/lib/engine.js`.
