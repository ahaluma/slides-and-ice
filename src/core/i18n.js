/**
 * Language layer. The child never sees written text: child-facing strings are only spoken.
 * Written text is used in the parent area only.
 *
 * Every string lives in a language file (src/data/lang/<code>.json). Recorded audio can
 * be added later per key in `audio`; until then the browser's speech synthesis is used.
 */
import { speakerOf, voiceOf } from './voices.js';

let dict = {};
let voiceLang = 'de-DE';
let audio = {};
let pick = (n) => Math.floor(Math.random() * n);

/**
 * A language entry is one text: every line is said in one way (concept rule 8). A list of
 * texts still works (one is chosen at random), but the language files do not use it.
 */
export function setVariantPicker(fn) {
  pick = fn;
}

export function setLanguage(data, audioFiles = {}) {
  dict = data;
  voiceLang = data.meta?.voice ?? 'de-DE';
  audio = audioFiles;
  checkVoice(voiceLang);
}

/**
 * Can Piko be heard in this language? false when the browser has no speech output or the device
 * has no voice for the language; true while that is not known yet. The device's own volume and a
 * mute switch cannot be read by a web page, so a muted phone still counts as speaking.
 */
let speaks = null;
export function canSpeak() {
  // An iPhone may list its voices only after the first check gave up, so a "no" is looked at again.
  if (speaks === false && findVoice(voiceLang)) speaks = true;
  return speaks !== false;
}

/**
 * Must be called from a tap, before anything waits. An iPhone or iPad says nothing at all, and
 * reports no error, until a tap itself has started a line; the game's first line often comes
 * later by itself (the question gate). An empty, silent line in the tap opens speech for the page.
 */
export function unlockSpeech() {
  try {
    const synth = globalThis.speechSynthesis;
    if (!synth || !globalThis.SpeechSynthesisUtterance || current) return;
    const u = new SpeechSynthesisUtterance('');
    u.volume = 0;
    synth.speak(u);
  } catch {
    // no speech output
  }
}

function checkVoice(lang) {
  speaks = null;
  hasVoice(lang).then((ok) => {
    if (lang === voiceLang) speaks = ok === true;
  });
}

const DEVANAGARI = '०१२३४५६७८९';

/** A number written with the digits of the current language (Nepali: ०१२...). */
export function digits(n) {
  const s = String(n);
  return dict.meta?.digits === 'devanagari' ? s.replace(/[0-9]/g, (d) => DEVANAGARI[d]) : s;
}

/**
 * The device voice for a language such as 'ne-NP': an exact match first, then the same
 * language in another region. null when there is none (or no list of voices yet).
 */
export function findVoice(lang) {
  try {
    const voices = globalThis.speechSynthesis?.getVoices?.() ?? [];
    const norm = (l) => String(l).toLowerCase().replace('_', '-');
    const want = norm(lang);
    return (
      voices.find((v) => norm(v.lang) === want) ??
      voices.find((v) => norm(v.lang).split('-')[0] === want.split('-')[0]) ??
      null
    );
  } catch {
    return null;
  }
}

/**
 * Whether the device has a voice for `lang`. Resolves true or false, or null when the
 * browser has no speech output at all. Browsers load the list of voices late, so this waits
 * a moment for it.
 */
export function hasVoice(lang, waitMs = 1500) {
  const synth = globalThis.speechSynthesis;
  if (!synth?.getVoices) return Promise.resolve(null);
  if (synth.getVoices().length) return Promise.resolve(Boolean(findVoice(lang)));
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener?.('voiceschanged', done);
      clearTimeout(timer);
      resolve(Boolean(findVoice(lang)));
    };
    const timer = setTimeout(done, waitMs);
    synth.addEventListener?.('voiceschanged', done);
  });
}

/**
 * Text of a key. A param is a plain value, or { key } for a word from the language file,
 * for example t('piko.helloName', { name: 'Mia' }) or t(key, { n: { key: 'number.5' } }).
 */
export function t(key, params = {}) {
  const entry = dict[key] ?? key;
  const s = Array.isArray(entry) ? (entry[pick(entry.length)] ?? entry[0]) : entry;
  return s.replace(/\{(\w+)\}/g, (_, k) => {
    const v = params[k];
    if (v && typeof v === 'object' && v.key) return t(v.key, v.params);
    return String(v ?? '');
  });
}

/** True when the current language has this key. */
export function hasKey(key) {
  return Object.prototype.hasOwnProperty.call(dict, key);
}

/**
 * Speech queue. Every line waits until the line before it has ended, so two lines never
 * overlap and never cut each other off. A line that is already waiting is not queued twice
 * (a child tapping three times hears the line once).
 * A watchdog moves on when a device never reports the end of a line.
 */
const GAP_MS = 120;
const MAX_LINE_MS = 30000;
const queue = [];
let current = null;

/**
 * Speaks a key, or a list of keys as one line. An entry can be { key, params }.
 * Every character has a voice of its own (core/voices.js): `voice` names the speaker
 * ('piko', 'narrator', 'child', 'bear', 'machine'); without it the speaker of the first key is
 * used. `rate` and `pitch` still override the voice.
 * The line is queued behind whatever is being said. onEnd is called when the line ended
 * (or right away when there is no speech). onStart is called when the line starts (for pointing
 * at things while they are named). Never throws.
 * `flush`: lines that are still waiting are dropped (their onEnd is called), so this line
 * comes right after the one being spoken. The line being spoken is never cut off.
 */
export function speak(keys, { voice, rate, pitch, onEnd, onStart, flush = false } = {}) {
  const list = (Array.isArray(keys) ? keys : [keys]).map((k) => (typeof k === 'string' ? { key: k } : k));
  const text = list.map((k) => t(k.key, k.params)).join(' ');
  const speaker = voice ?? speakerOf(list[0]?.key);
  const sound = voiceOf(speaker);
  rate ??= sound.rate;
  pitch ??= sound.pitch;
  const file = list.length === 1 && !list[0].params ? audio[list[0].key] : null;
  if (flush) for (const item of queue.splice(0)) item.onEnd.forEach(safeCall);
  const waiting = queue.find((q) => q.text === text && q.speaker === speaker);
  if (waiting) {
    if (onEnd) waiting.onEnd.push(onEnd);
    if (onStart) waiting.onStart.push(onStart);
    return;
  }
  queue.push({
    text,
    file,
    speaker,
    rate,
    pitch,
    lang: voiceLang,
    onEnd: onEnd ? [onEnd] : [],
    onStart: onStart ? [onStart] : [],
  });
  if (!current) playNext();
}

/** Stops speaking and forgets every waiting line (leaving the game). */
export function stopSpeech() {
  const dropped = [current, ...queue.splice(0)].filter(Boolean);
  current = null;
  try {
    globalThis.speechSynthesis?.cancel();
  } catch {
    // ignore
  }
  for (const item of dropped) {
    item.audio?.pause?.();
    clearTimeout(item.watchdog);
    item.done = true;
    item.onEnd.forEach(safeCall);
  }
}

/** True while a line is spoken or waiting. */
export function isSpeaking() {
  return Boolean(current) || queue.length > 0;
}

function safeCall(fn) {
  try {
    fn();
  } catch {
    // a callback must not stop the queue
  }
}

function playNext() {
  const item = queue.shift();
  current = item ?? null;
  if (!item) return;
  item.onStart.forEach(safeCall);
  const finish = () => {
    if (item.done) return;
    item.done = true;
    clearTimeout(item.watchdog);
    item.onEnd.forEach(safeCall);
    if (current === item) {
      // `current` stays set during the short pause, so a new line waits for it too.
      setTimeout(() => {
        if (current === item) playNext();
      }, GAP_MS);
    }
  };
  // About 80 ms per character at normal rate, plus a margin.
  // Watchdog for devices that never report the end of a line. Phone voices can be slow, so
  // while the device still says it is speaking, it waits longer (up to MAX_LINE_MS) instead of
  // cutting the line off.
  const started = Date.now();
  const check = () => {
    const synth = globalThis.speechSynthesis;
    const stillSpeaking = item.utterance ? synth?.speaking : item.audio && !item.audio.paused && !item.audio.ended;
    if (stillSpeaking && Date.now() - started < MAX_LINE_MS) {
      item.watchdog = setTimeout(check, 500);
      return;
    }
    try {
      if (item.utterance) synth?.cancel(); // clears a stuck line; harmless when nothing is spoken
      item.audio?.pause?.();
    } catch {
      // ignore
    }
    finish();
  };
  item.watchdog = setTimeout(check, 3000 + (item.text.length * 120) / item.rate);
  try {
    if (item.file) {
      const a = new Audio(item.file);
      item.audio = a;
      a.onended = finish;
      a.onerror = finish;
      a.play()?.catch?.(finish);
      return;
    }
    const synth = globalThis.speechSynthesis;
    if (!synth || !globalThis.SpeechSynthesisUtterance) return finish();
    const u = new SpeechSynthesisUtterance(item.text);
    u.lang = item.lang;
    const voice = findVoice(item.lang);
    if (voice) u.voice = voice;
    u.rate = item.rate;
    u.pitch = item.pitch;
    u.onend = finish;
    u.onerror = finish;
    item.utterance = u; // keeps a reference, some browsers drop the end event otherwise
    synth.speak(u);
  } catch {
    finish();
  }
}

export function speakNumber(n, opts) {
  speak(`number.${n}`, opts);
}
