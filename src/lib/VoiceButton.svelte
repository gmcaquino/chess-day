<script>
  import { onDestroy } from 'svelte';
  import { progress } from './progress.svelte.js';
  import { voiceOn, voiceListenOn } from './settings.js';
  import { bestMove, listen, parseSquare, quickMove, quickSquare, speechSupported } from './voice.js';

  /**
   * Microphone button for saying a move (or, with mode 'square', a square).
   * Props:
   *   position  () => { fen, dests? } when a move can be played now, else null (mode 'move')
   *   onmove    (from, to, promotion?) for a recognised legal move
   *   active    can a square be answered now (mode 'square')
   *   onsquare  (square) for a recognised square
   *   keepListening  true/false overrides the Keep listening setting
   * Hidden when the browser has no speech recognition or voice moves are off in Settings.
   */
  let { mode = 'move', position = () => null, onmove = () => {}, active = true, onsquare = () => {}, keepListening = null } = $props();

  const supported = speechSupported();
  const shown = $derived(supported && voiceOn(progress.save.settings));
  const keep = $derived(keepListening ?? voiceListenOn(progress.save.settings));

  let listening = $state(false);
  let note = $state('');
  let choices = $state([]);
  let stop = null;
  let wanted = false; // keep listening until the player taps again

  function heard(alternatives) {
    choices = [];
    if (mode === 'square') {
      if (!active) return;
      const sq = alternatives.map(parseSquare).find(Boolean);
      if (sq) {
        note = '';
        onsquare(sq);
      } else note = `Heard “${alternatives[0] ?? ''}”. Say a square, like e4.`;
      return;
    }
    const pos = position();
    if (!pos) {
      note = 'Wait for your turn.';
      return;
    }
    const r = bestMove(alternatives, pos.fen);
    const allowed = (m) => !pos.dests || pos.dests.get(m.from)?.includes(m.to);
    if (r.move && allowed(r.move)) {
      note = `${r.move.san}`;
      onmove(r.move.from, r.move.to, r.move.promotion);
    } else if (r.ambiguous) {
      choices = r.ambiguous.filter(allowed);
      note = choices.length ? `Heard “${r.heard}”. Which one?` : `Heard “${r.heard}”. That move can't be played here.`;
    } else note = `Heard “${r.heard}”. That isn't a legal move here.`;
  }

  // Partial speech: answer as soon as the words so far name exactly one answer, without
  // waiting for the pause that ends the phrase. Returns true when it acted.
  function early(alternatives) {
    if (mode === 'square') {
      if (!active) return false;
      const sq = quickSquare(alternatives);
      if (!sq) return false;
      choices = [];
      note = '';
      onsquare(sq);
      return true;
    }
    const pos = position();
    if (!pos) return false;
    const m = quickMove(alternatives, pos.fen);
    if (!m || (pos.dests && !pos.dests.get(m.from)?.includes(m.to))) return false;
    choices = [];
    note = m.san;
    onmove(m.from, m.to, m.promotion);
    if (!keep) stop?.(); // one tap = one move; the rest of the phrase isn't needed
    return true;
  }

  function pick(m) {
    choices = [];
    const pos = position();
    if (!pos) return;
    note = m.san;
    onmove(m.from, m.to, m.promotion);
  }

  function start() {
    note = '';
    choices = [];
    listening = true;
    stop = listen({
      continuous: keep,
      onresult: heard,
      oninterim: early,
      onerror: (code) => {
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          wanted = false;
          note = 'Microphone access is blocked. Allow it in your browser to use voice moves.';
        } else if (code === 'no-speech') {
          if (!keep) note = "Didn't hear anything. Tap the mic and try again.";
        } else if (code !== 'aborted') note = 'Voice input stopped. Tap the mic to try again.';
      },
      onend: () => {
        stop = null;
        // Keep listening restarts after each pause; one tap = one phrase otherwise.
        if (wanted && keep) start();
        else {
          listening = false;
          wanted = false;
        }
      },
    });
  }

  function toggle() {
    if (listening) {
      wanted = false;
      stop?.();
      listening = false;
      return;
    }
    wanted = true;
    try {
      start();
    } catch {
      listening = false;
      wanted = false;
      note = 'Voice input could not start in this browser.';
    }
  }

  onDestroy(() => {
    wanted = false;
    stop?.();
  });
</script>

{#if shown}
  <div class="voice">
    <span class="note" aria-live="polite">
      {#if listening && !note}Listening...{:else}{note}{/if}
    </span>
    {#each choices as c (c.from + c.to)}
      <button class="choice" onclick={() => pick(c)}>{c.san}</button>
    {/each}
    <button class="mic" class:on={listening} onclick={toggle} aria-pressed={listening} aria-label={listening ? 'Stop listening' : mode === 'square' ? 'Say a square' : 'Say a move'} title={mode === 'square' ? 'Say a square' : 'Say a move'}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" /></svg>
    </button>
  </div>
{/if}

<style>
  .voice { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-top: 6px; min-height: 44px; }
  .note { flex: 1; min-width: 0; font-size: 0.85rem; color: var(--muted); text-align: right; }
  .mic { width: 44px; padding: 0; display: grid; place-items: center; border-radius: 999px; flex: none; }
  .mic.on { color: var(--on-accent, #fff); background: var(--bad); border-color: var(--bad); animation: pulse 1.2s ease-in-out infinite; }
  .choice { padding: 0 0.8rem; font-variant-numeric: tabular-nums; }
  @keyframes pulse { 50% { box-shadow: 0 0 0 6px color-mix(in srgb, var(--bad) 25%, transparent); } }
  @media (prefers-reduced-motion: reduce) { .mic.on { animation: none; } }
</style>
