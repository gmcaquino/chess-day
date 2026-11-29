import { afterEach, describe, expect, it, vi } from 'vitest';
import { Engine, EngineError, ENGINE_FILES } from './engine.js';

// A stand-in for the Stockfish worker that answers the UCI commands the Engine sends.
function fakeWorker(url, { silent = false, crashOn = null } = {}) {
  const w = {
    url,
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage(cmd) {
      if (silent || w.terminated) return;
      const say = (data) => queueMicrotask(() => !w.terminated && w.onmessage?.({ data }));
      if (crashOn && cmd.startsWith(crashOn)) return queueMicrotask(() => w.onerror?.({ message: 'boom', preventDefault() {} }));
      if (cmd === 'uci') say('uciok');
      else if (cmd === 'isready') say('readyok');
      else if (cmd.startsWith('go')) {
        say('info depth 10 multipv 1 score cp 25 pv e2e4 e7e5');
        say('bestmove e2e4');
      }
    },
    terminate() {
      w.terminated = true;
    },
  };
  return w;
}

afterEach(() => vi.useRealTimers());

describe('Engine', () => {
  it('analyses with the threaded build when it works', async () => {
    const made = [];
    const e = new Engine({ threaded: true, makeWorker: (u) => (made.push(u), fakeWorker(u)) });
    const r = await e.analyse('8/8/8/8/8/8/8/K6k w - - 0 1', { depth: 10 });
    expect(r.bestMove).toBe('e2e4');
    expect(made).toEqual([ENGINE_FILES.threaded]);
    expect(e.threaded).toBe(true);
  });

  it('falls back to the single-threaded build when the threaded one never answers', async () => {
    vi.useFakeTimers();
    const made = [];
    const e = new Engine({
      threaded: true,
      makeWorker: (u) => (made.push(u), fakeWorker(u, { silent: u === ENGINE_FILES.threaded })),
    });
    const r = e.analyse('fen', { depth: 10 });
    await vi.advanceTimersByTimeAsync(9000);
    expect((await r).bestMove).toBe('e2e4');
    expect(made).toEqual([ENGINE_FILES.threaded, ENGINE_FILES.single]);
    expect(e.threaded).toBe(false);
  });

  it('falls back when the threaded worker raises an error', async () => {
    const e = new Engine({
      threaded: true,
      makeWorker: (u) => fakeWorker(u, { crashOn: u === ENGINE_FILES.threaded ? 'uci' : null }),
    });
    expect((await e.analyse('fen')).bestMove).toBe('e2e4');
    expect(e.threaded).toBe(false);
  });

  it('rejects instead of hanging when a search stalls, and marks itself broken', async () => {
    vi.useFakeTimers();
    let stall = false;
    const e = new Engine({
      threaded: false,
      analyseTimeout: 1000,
      makeWorker: (u) => {
        const w = fakeWorker(u);
        const post = w.postMessage;
        w.postMessage = (cmd) => (stall && cmd.startsWith('go') ? undefined : post(cmd));
        return w;
      },
    });
    await e.analyse('fen');
    stall = true;
    const r = e.analyse('fen');
    const check = expect(r).rejects.toBeInstanceOf(EngineError);
    await vi.advanceTimersByTimeAsync(1500);
    await check;
    expect(e.broken).toBe(true);
  });

  it('rejects when neither build starts', async () => {
    vi.useFakeTimers();
    const e = new Engine({ threaded: true, makeWorker: (u) => fakeWorker(u, { silent: true }) });
    const r = e.analyse('fen');
    const check = expect(r).rejects.toBeInstanceOf(EngineError);
    await vi.advanceTimersByTimeAsync(30000);
    await check;
    expect(e.broken).toBe(true);
  });
});
