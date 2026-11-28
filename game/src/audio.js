// Sound, synthesized only: no audio files, no network. Every effect is an
// oscillator or a short noise buffer through gain envelopes on one AudioContext,
// created lazily on the first user gesture (browsers block audio before that).
// The game calls these by name; with sound off they are no-ops.

function noiseBuffer(context, seconds) {
  const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * seconds)), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createAudio() {
  let context = null;
  let noise = null;
  let muted = false;
  let stepFlip = false;

  function ensure() {
    if (context !== null) return context;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (AudioContext === undefined) return null;
    context = new AudioContext();
    noise = noiseBuffer(context, 0.5);
    return context;
  }

  /** Call from any user gesture so later sounds are allowed to play. */
  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone({ type = 'sine', from = 440, to = null, at = 0, dur = 0.15, vol = 0.2 }) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function burst({ at = 0, dur = 0.2, vol = 0.25, from = 1200, to = 300 }) {
    const ctx = ensure();
    if (ctx === null || muted || noise === null) return;
    const t0 = ctx.currentTime + at;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t0);
    source.stop(t0 + dur + 0.05);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = value;
    },

    /** The turkey's gobble: two low square blips with a falling pitch. */
    gobble() {
      tone({ type: 'square', from: 320, to: 170, dur: 0.09, vol: 0.16 });
      tone({ type: 'square', from: 280, to: 140, at: 0.1, dur: 0.12, vol: 0.16 });
    },
    /** Soft footstep tick, alternating pitch as the legs swap. */
    footstep() {
      stepFlip = !stepFlip;
      tone({ type: 'triangle', from: stepFlip ? 190 : 150, to: 90, dur: 0.05, vol: 0.05 });
    },
    /** Spotted: a short dissonant sting when the farmer closes in. */
    alarm() {
      tone({ type: 'sawtooth', from: 660, to: 620, dur: 0.16, vol: 0.14 });
      tone({ type: 'sawtooth', from: 700, to: 660, dur: 0.16, vol: 0.14 });
    },
    /** A thrown or falling knife cutting the air. */
    whoosh() {
      burst({ dur: 0.22, vol: 0.2, from: 2400, to: 320 });
    },
    /** Corn pickup: two bright notes, up. */
    pickup() {
      tone({ from: 880, dur: 0.08, vol: 0.16 });
      tone({ from: 1318, at: 0.07, dur: 0.12, vol: 0.16 });
    },
    /** Golden corn: a little three-note sparkle. */
    golden() {
      tone({ from: 1046, dur: 0.09, vol: 0.18 });
      tone({ from: 1318, at: 0.08, dur: 0.09, vol: 0.18 });
      tone({ from: 1760, at: 0.16, dur: 0.16, vol: 0.18 });
    },
    /** Stumble thud: a low thump. */
    thud() {
      tone({ type: 'triangle', from: 140, to: 60, dur: 0.16, vol: 0.25 });
      burst({ dur: 0.1, vol: 0.12, from: 400, to: 120 });
    },
    /** Fire jet roar. */
    flame() {
      burst({ dur: 0.35, vol: 0.16, from: 900, to: 200 });
    },
    /** Caught: a sad descending line. */
    caught() {
      tone({ type: 'sawtooth', from: 392, dur: 0.18, vol: 0.16 });
      tone({ type: 'sawtooth', from: 330, at: 0.18, dur: 0.18, vol: 0.16 });
      tone({ type: 'sawtooth', from: 262, at: 0.36, dur: 0.3, vol: 0.16 });
    },
    /** Escaped: a rising victory arpeggio. */
    victory() {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((note, i) => tone({ from: note, at: i * 0.11, dur: 0.22, vol: 0.18 }));
    },
    click() {
      tone({ from: 660, dur: 0.05, vol: 0.1 });
    },
  };
}
