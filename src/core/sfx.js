/** Small synthesised sound effects, so the prototype needs no audio files. */
let ctx = null;

function audioCtx() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { at = 0, dur = 0.12, type = 'sine', vol = 0.15, slideTo = null } = {}) {
  const c = audioCtx();
  if (!c) return;
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** How each scenery animal answers a tap. Synthesised like every sound here, so only a hint of the real voice. */
const VOICES = {
  // "bok bok bo-kaak"
  hen: () =>
    [
      [620, 480, 0],
      [620, 480, 0.13],
      [600, 470, 0.26],
      [900, 520, 0.38, 0.22],
    ].forEach(([f, to, at, dur = 0.07]) => tone(f, { at, dur, type: 'square', vol: 0.045, slideTo: to })),
  // two nasal honks
  penguin: () =>
    [
      [430, 350, 0],
      [470, 340, 0.2],
    ].forEach(
      ([f, to, at]) => (
        tone(f, { at, dur: 0.16, type: 'sawtooth', vol: 0.05, slideTo: to }),
        tone(f * 1.5, { at, dur: 0.14, type: 'square', vol: 0.02, slideTo: to * 1.5 })
      ),
    ),
  // a long, low and friendly "mooh" that rises and falls
  dino: () => (
    tone(98, { dur: 0.45, type: 'triangle', vol: 0.3, slideTo: 150 }),
    tone(150, { at: 0.42, dur: 0.6, type: 'triangle', vol: 0.3, slideTo: 82 }),
    tone(196, { dur: 0.9, vol: 0.05, slideTo: 170 })
  ),
  // two soft clicks and the thump of a hop
  kangaroo: () => (
    tone(520, { dur: 0.05, type: 'triangle', vol: 0.1, slideTo: 380 }),
    tone(520, { at: 0.12, dur: 0.05, type: 'triangle', vol: 0.1, slideTo: 380 }),
    tone(210, { at: 0.26, dur: 0.22, type: 'triangle', vol: 0.2, slideTo: 110 })
  ),
  // a short, deep grunt
  yak: () => (
    tone(120, { dur: 0.32, type: 'sawtooth', vol: 0.07, slideTo: 84 }),
    tone(90, { dur: 0.36, type: 'triangle', vol: 0.28, slideTo: 70 })
  ),
};
export const VOICE_NAMES = Object.keys(VOICES);

export const sfx = {
  pop: () => tone(660, { dur: 0.08, slideTo: 880 }),
  // The bubbles of the playground: a shot, and the n-th bubble that pops, each a little higher.
  whoosh: () => tone(260, { dur: 0.16, type: 'triangle', vol: 0.09, slideTo: 620 }),
  bubble: (n) => tone(520 * 2 ** ((n * 2) / 12), { dur: 0.09, vol: 0.13, slideTo: 900 * 2 ** ((n * 2) / 12) }),
  tap: () => tone(520, { dur: 0.05, vol: 0.08 }),
  boing: () => tone(300, { dur: 0.25, type: 'triangle', slideTo: 150 }),
  step: () => tone(180, { dur: 0.04, vol: 0.05, type: 'triangle' }),
  chime: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.09, dur: 0.25 })),
  whee: () => tone(900, { dur: 1.1, type: 'triangle', vol: 0.12, slideTo: 300 }),
  magic: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.18, vol: 0.08 })),
  bell: () => (tone(1320, { dur: 0.4, vol: 0.12 }), tone(1980, { dur: 0.25, vol: 0.04 })),
  // Phone speakers give back hardly anything below about 300 Hz, so the drum carries its beat in the
  // middle range; the low tone only adds body on better speakers.
  drum: () => (
    tone(400, { dur: 0.3, type: 'triangle', vol: 0.5, slideTo: 200 }),
    tone(600, { dur: 0.14, type: 'triangle', vol: 0.25, slideTo: 350 }),
    tone(150, { dur: 0.35, type: 'triangle', vol: 0.25, slideTo: 70 })
  ),
  bellLow: () => (tone(880, { dur: 0.4, vol: 0.12 }), tone(1320, { dur: 0.25, vol: 0.04 })),
  horn: () => (
    tone(392, { dur: 0.28, type: 'square', vol: 0.05 }),
    tone(330, { at: 0.32, dur: 0.4, type: 'square', vol: 0.05 })
  ),
  spark: () => tone(1800, { dur: 0.09, type: 'sawtooth', vol: 0.05, slideTo: 300 }),
  // The voices of the animals in the corners of the map (core/corners.js): short and soft.
  voice: (animal) => VOICES[animal]?.(),
  fanfare: () =>
    [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.12, dur: 0.3, type: 'triangle' })),
};

/**
 * Browsers block sound until the user taps. Call this from a tap handler:
 * it starts the audio context with a silent sound (needed on iPhone).
 */
export function unlockAudio() {
  const c = audioCtx();
  if (!c) return;
  try {
    const buffer = c.createBuffer(1, 1, 22050);
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.connect(c.destination);
    src.start(0);
  } catch {
    // ignore
  }
}
