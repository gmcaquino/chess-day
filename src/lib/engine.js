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

/** How long to wait for the engine to start before giving up on that build (ms). */
export const START_TIMEOUT = { threaded: 8000, single: 20000 };
/** Upper bound on one analysis (ms). Depth-limited searches normally take 1-3 s. */
export const ANALYSE_TIMEOUT = 30000;

export class EngineError extends Error {}

export class Engine {
  /**
   * Options: threaded (default: when cross-origin isolated), makeWorker (for tests),
   * startTimeout and analyseTimeout overrides.
   * If the threaded build errors or does not answer in time it falls back to the
   * single-threaded build, so a browser that half-supports threads still works.
   */
  constructor({ threaded = canUseThreads(), makeWorker = (url) => new Worker(url), startTimeout, analyseTimeout = ANALYSE_TIMEOUT } = {}) {
    this.makeWorker = makeWorker;
    this.startTimeout = startTimeout;
    this.analyseTimeout = analyseTimeout;
    this.listeners = new Set();
    this.failures = new Set();
    this.broken = false;
    this.queue = Promise.resolve();
    this.ready = this.start(threaded).catch((e) => {
      if (!threaded) throw e;
      return this.start(false);
    }).catch((e) => {
      this.broken = true;
      throw e;
    });
  }

  async start(threaded) {
    this.fail(new EngineError('Engine restarted'));
    this.worker?.terminate();
    this.threaded = threaded;
    let worker;
    try {
      worker = this.makeWorker(threaded ? ENGINE_FILES.threaded : ENGINE_FILES.single);
    } catch (e) {
      throw new EngineError(`Engine could not start: ${e?.message ?? e}`);
    }
    this.worker = worker;
    worker.onmessage = (e) => {
      if (worker !== this.worker) return;
      const line = typeof e.data === 'string' ? e.data : String(e.data);
      for (const fn of [...this.listeners]) fn(line);
    };
    worker.onerror = (e) => {
      if (worker !== this.worker) return;
      e?.preventDefault?.();
      this.fail(new EngineError(`Engine error: ${e?.message ?? 'worker failed'}`));
    };
    worker.onmessageerror = worker.onerror;
    const limit = this.startTimeout ?? START_TIMEOUT[threaded ? 'threaded' : 'single'];
    await this.withTimeout(this.init(threaded), limit, 'Engine did not start in time');
  }

  /** Reject everything waiting on the current worker. */
  fail(err) {
    this.listeners.clear();
    for (const reject of [...this.failures]) reject(err);
    this.failures.clear();
  }

  withTimeout(promise, ms, message) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new EngineError(message)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  send(cmd) {
    this.worker.postMessage(cmd);
  }

  /** Resolve with the first line matching `test`, collecting every line seen. Rejects if the worker fails. */
  waitFor(test) {
    return new Promise((resolve, reject) => {
      const seen = [];
      const fn = (line) => {
        seen.push(line);
        if (test(line)) {
          done();
          resolve({ line, seen });
        }
      };
      const onFail = (err) => {
        done();
        reject(err);
      };
      const done = () => {
        this.listeners.delete(fn);
        this.failures.delete(onFail);
      };
      this.listeners.add(fn);
      this.failures.add(onFail);
    });
  }

  async init(threaded) {
    const uciok = this.waitFor((l) => l === 'uciok');
    this.send('uci');
    await uciok;
    if (threaded) {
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
   * searchMoves (UCI moves to restrict the search to; multiPv defaults to their count),
   * skill (Stockfish Skill Level 0-20, default 20 = full strength).
   * Returns { bestMove, lines: [{ multipv, depth, score: {cp}|{mate}, pv }] }.
   * Scores are from the side to move's point of view.
   * Rejects with EngineError if the engine fails or the search runs past analyseTimeout.
   */
  analyse(fen, { depth = 14, movetime, multiPv, searchMoves, skill = 20 } = {}) {
    const run = async () => {
      await this.ready;
      const pvs = multiPv ?? (searchMoves?.length || 1);
      const search = async () => {
        this.send('ucinewgame');
        this.send(`setoption name MultiPV value ${pvs}`);
        this.send(`setoption name Skill Level value ${skill}`);
        await this.isReady();
        this.send(`position fen ${fen}`);
        const done = this.waitFor((l) => l.startsWith('bestmove'));
        const limit = movetime ? `movetime ${movetime}` : `depth ${depth}`;
        const restrict = searchMoves?.length ? ` searchmoves ${searchMoves.join(' ')}` : '';
        this.send(`go ${limit}${restrict}`);
        return done;
      };
      try {
        const { line, seen } = await this.withTimeout(search(), this.analyseTimeout, 'Engine took too long');
        const lines = collectLines(seen.map(parseInfo).filter(Boolean));
        return { bestMove: parseBestMove(line), lines };
      } catch (e) {
        // A stalled or crashed worker cannot be trusted for the next search.
        this.broken = true;
        this.fail(e);
        throw e;
      }
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => {});
    return result;
  }

  stop() {
    this.send('stop');
  }

  terminate() {
    this.worker?.terminate();
  }
}

let shared;
/** One engine for the whole app, created on first use and replaced after a failure. */
export function getEngine() {
  if (shared?.broken) {
    shared.terminate();
    shared = null;
  }
  shared ||= new Engine();
  return shared;
}
