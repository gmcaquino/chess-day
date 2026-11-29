// Stockfish in a web worker. Multi-threaded when the page is cross-origin
// isolated (COOP/COEP headers), single-threaded otherwise.
//
//   const engine = getEngine();
//   const { bestMove, lines } = await engine.analyse(fen, { depth: 14, multiPv: 3 });
//   const graded = await engine.analyse(fen, { depth: 14, searchMoves: ['e2e4', 'd2d4', 'g1f3'] });
import { collectLines, parseBestMove, parseInfo } from './uci.js';

export const ENGINE_FILES = {
  threaded: '/engine/stockfish-19-lite.js',
  single: '/engine/stockfish-19-lite-single.js',
};

export function canUseThreads() {
  return typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined';
}

export class Engine {
  constructor({ threaded = canUseThreads() } = {}) {
    this.threaded = threaded;
    this.worker = new Worker(threaded ? ENGINE_FILES.threaded : ENGINE_FILES.single);
    this.listeners = new Set();
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data);
      for (const fn of this.listeners) fn(line);
    };
    this.queue = Promise.resolve();
    this.ready = this.init();
  }

  send(cmd) {
    this.worker.postMessage(cmd);
  }

  /** Resolve with the first line matching `test`, collecting every line seen. */
  waitFor(test) {
    return new Promise((resolve) => {
      const seen = [];
      const fn = (line) => {
        seen.push(line);
        if (test(line)) {
          this.listeners.delete(fn);
          resolve({ line, seen });
        }
      };
      this.listeners.add(fn);
    });
  }

  async init() {
    const uciok = this.waitFor((l) => l === 'uciok');
    this.send('uci');
    await uciok;
    if (this.threaded) {
      const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2;
      this.send(`setoption name Threads value ${Math.max(1, Math.min(4, cores - 1))}`);
    }
    this.send('setoption name Hash value 32');
    await this.isReady();
  }

  async isReady() {
    const ok = this.waitFor((l) => l === 'readyok');
    this.send('isready');
    await ok;
  }

  /**
   * Analyse a position. Calls are queued, so concurrent callers never mix output.
   * Options: depth (default 14), movetime (ms, overrides depth), multiPv (default 1),
   * searchMoves (UCI moves to restrict the search to; multiPv defaults to their count).
   * Returns { bestMove, lines: [{ multipv, depth, score: {cp}|{mate}, pv }] }.
   * Scores are from the side to move's point of view.
   */
  analyse(fen, { depth = 14, movetime, multiPv, searchMoves } = {}) {
    const run = async () => {
      await this.ready;
      const pvs = multiPv ?? (searchMoves?.length || 1);
      this.send('ucinewgame');
      this.send(`setoption name MultiPV value ${pvs}`);
      await this.isReady();
      this.send(`position fen ${fen}`);
      const done = this.waitFor((l) => l.startsWith('bestmove'));
      const limit = movetime ? `movetime ${movetime}` : `depth ${depth}`;
      const restrict = searchMoves?.length ? ` searchmoves ${searchMoves.join(' ')}` : '';
      this.send(`go ${limit}${restrict}`);
      const { line, seen } = await done;
      const lines = collectLines(seen.map(parseInfo).filter(Boolean));
      return { bestMove: parseBestMove(line), lines };
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  stop() {
    this.send('stop');
  }

  terminate() {
    this.worker.terminate();
  }
}

let shared;
/** One engine for the whole app, created on first use. */
export function getEngine() {
  shared ||= new Engine();
  return shared;
}
