// Move and result sounds, made with the Web Audio API (no sound files).
// Off unless the player turns on "Sounds" in Settings.
import { progress } from './progress.svelte.js';

/** Pieces on the board in a FEN's placement field. */
function pieceCount(fen) {
  return (fen.split(' ')[0].match(/[a-z]/gi) || []).length;
}

/**
 * What a change of position sounds like (pure, for tests):
 * null when the pieces did not move, 'capture' when one left the board, else 'move'.
 */
export function moveKind(prevFen, nextFen) {
  if (!prevFen || !nextFen) return null;
  const a = prevFen.split(' ')[0];
  const b = nextFen.split(' ')[0];
  if (a === b) return null;
  return pieceCount(nextFen) < pieceCount(prevFen) ? 'capture' : 'move';
}

// Each sound is a list of short notes: [start offset s, frequency Hz, length s, peak gain, wave].
export const SOUNDS = {
  move: [[0, 220, 0.06, 0.25, 'triangle']],
  capture: [[0, 160, 0.09, 0.35, 'triangle'], [0.01, 320, 0.05, 0.12, 'square']],
  good: [[0, 523.25, 0.1, 0.18, 'sine'], [0.09, 783.99, 0.16, 0.18, 'sine']],
  bad: [[0, 311.13, 0.12, 0.18, 'sine'], [0.1, 233.08, 0.2, 0.18, 'sine']],
};

let ctx = null;

function audio() {
  if (ctx) return ctx;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function soundsOn() {
  return progress.save.settings?.sounds === true;
}

/** Play one of SOUNDS by name, if sounds are on. Never throws. */
export function play(name) {
  if (!soundsOn() || !SOUNDS[name]) return;
  try {
    const ac = audio();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    const now = ac.currentTime;
    for (const [at, freq, len, peak, wave] of SOUNDS[name]) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      const t = now + at;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + len + 0.02);
    }
  } catch {
    // Audio is a nicety; ignore browsers that refuse it.
  }
}

/** Play the move or capture sound for a change of position. */
export function playMove(prevFen, nextFen) {
  const kind = moveKind(prevFen, nextFen);
  if (kind) play(kind);
}

/** Play the right or wrong answer sound. */
export function playResult(ok) {
  play(ok ? 'good' : 'bad');
}
