// Speech output: every character with its own voice (src/stage/voices.js), all with the same device voice.
// Everything the game says is spoken; children do not read (docs/ux-guide.md, section 4).
import {
  voiceOf,
  SPEECH_SPEED,
  PACE,
  speakingRate,
  chooseDeviceVoice,
  choosePlayerVoice,
  playerVoice,
  voicesIn,
} from './voices.js';
import { language as current, bcp } from '../core/languages.js';
import { PACKS } from '../../content/lang/index.js';

// What the speech engine gets: no quotation marks or ellipses, single spaces.
export const forEar = (text) =>
  String(text)
    .replace(/[“”"…]/g, '')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

// The sentence the way the engine should say it in a language: the language's `grammar.ear` rules (words some
// device voices say wrongly, written the way they should sound). The caption keeps the real spelling.
export const sayAs = (text, code = current()) =>
  (PACKS[code]?.grammar?.ear ?? []).reduce((t, [pattern, to]) => t.replace(pattern, to), forEar(text));

// About how long a sentence takes. Without sound, the stage waits this long so it can be read.
export const speakingTime = (text) => Math.max(800, text.length * 62 + 400);

export class Speaker {
  // synth: window.speechSynthesis or a fake. tempo: 1, or 0.03 in a fast run. mute: never use the engine.
  // player: the drawing of the player's character; sex: 'girl', 'boy' or null, from the child's profile. With
  // both, the player's character speaks like a girl or a boy (playerVoice in src/stage/voices.js).
  // language: the code the voices speak ('en', 'de'); by default the language that holds when the speaker
  // is made (src/core/languages.js), so the frame sets the child's language before a visit starts.
  constructor({
    synth = globalThis.speechSynthesis,
    Utterance = globalThis.SpeechSynthesisUtterance,
    mute = false,
    tempo = 1,
    group = 'middle',
    player = null,
    sex = null,
    language = current(),
  } = {}) {
    Object.assign(this, {
      synth,
      Utterance,
      mute,
      tempo,
      group,
      player,
      sex,
      language,
      on: true,
      voice: undefined,
      childVoice: undefined,
      failed: false,
      log: [],
    });
  }

  // The device's voices. Android Chrome often lists none at first and loads them a moment later: a choice made
  // from an empty list is not kept, so the next sentence chooses again.
  voices() {
    try {
      return this.synth?.getVoices?.() ?? [];
    } catch {
      return [];
    }
  }

  // The device voice for the player's character when it sounds like a girl or a boy, chosen once; else null.
  playerDeviceVoice() {
    if (this.childVoice !== undefined) return this.childVoice;
    const voices = this.voices();
    const v = choosePlayerVoice(voices, this.sex, this.language, globalThis.navigator?.languages ?? []);
    if (voices.length) this.childVoice = v;
    return v;
  }

  // Which device voice and which pitch and rate a character speaks with.
  voiceFor(who) {
    if (who !== this.player || !this.sex) return { voice: this.deviceVoice(), ...voiceOf(who) };
    const own = this.playerDeviceVoice();
    return { voice: own ?? this.deviceVoice(), ...playerVoice(who, this.sex, Boolean(own)) };
  }

  get audible() {
    return Boolean(this.on && !this.mute && this.tempo === 1 && this.synth && this.Utterance);
  }

  // Whether the stage shows what is said as a caption: with ?mute, and by itself where the child would hear
  // nothing: the browser has no speech output (an app's built-in browser on Android), the device lists voices
  // but none in the language, or the engine reported that it cannot speak.
  get captions() {
    if (this.mute || !this.synth || !this.Utterance || this.failed) return true;
    const voices = this.voices();
    return voices.length > 0 && voicesIn(voices, this.language).length === 0;
  }

  // The one device voice, chosen once per session (not from an empty list, see voices()).
  deviceVoice() {
    if (this.voice !== undefined) return this.voice;
    const voices = this.voices();
    const v = chooseDeviceVoice(voices, this.language, globalThis.navigator?.languages ?? []);
    if (voices.length) this.voice = v;
    return v;
  }

  // On some devices speech only works after a touch: nudge it once, empty, at the start.
  wake() {
    try {
      this.synth?.getVoices?.();
      if (this.audible) this.synth.speak(new this.Utterance(''));
    } catch {
      // No speech output: the game still shows the sentences in the caption.
    }
  }

  switchOn(on) {
    this.on = on;
    if (!on) this.hush();
  }

  hush() {
    try {
      this.synth?.cancel?.();
    } catch {
      // nothing to stop
    }
  }

  // Speaks the sentence in the character's voice. Without a character it is an error. Ends when the sentence
  // has ended. The age group makes all voices equally slower or faster and leaves its pause after a sentence.
  speak(who, text) {
    const pace = PACE[this.group] ?? PACE.middle,
      { voice, pitch, rate: own } = this.voiceFor(who);
    const rate = speakingRate(own, this.group);
    const sentence = forEar(text);
    this.log.push({ who, text: sentence, pitch, rate });
    if (this.log.length > 200) this.log.shift();
    const ms = speakingTime(sentence) / pace.rate / SPEECH_SPEED;
    const pause = (pace.pause * this.tempo) / SPEECH_SPEED;
    return new Promise((spoken) => {
      const done = () => (pause ? setTimeout(spoken, pause) : spoken());
      if (!this.audible) {
        setTimeout(done, ms * this.tempo);
        return;
      }
      try {
        const u = new this.Utterance(sayAs(sentence, this.language));
        u.lang = voice?.lang ?? bcp(this.language);
        if (voice) u.voice = voice;
        u.pitch = pitch;
        u.rate = rate;
        let finished = false,
          started = false,
          timer = null;
        const end = () => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          if (this.current === u) this.current = null;
          done();
        };
        // Some engines never report the end: go on after a generous time, counted again from the first word,
        // because a voice that wakes slowly (Android after a restart) may start a second or two late.
        const fallback = () => {
          clearTimeout(timer);
          timer = setTimeout(end, ms * 2.4);
        };
        const t0 = Date.now();
        u.onstart = () => {
          started = true;
          fallback();
        };
        // An end that comes before the sentence started and long before it could be over is not believed: some
        // engines report it at once when speak follows cancel, and the picture would run ahead of the voice.
        u.onend = () => {
          if (started || Date.now() - t0 >= ms * 0.5) end();
        };
        // Stopped by the game (cancel) is no failure; anything else means the engine cannot speak here.
        u.onerror = (e) => {
          if (!['interrupted', 'canceled'].includes(e?.error)) this.failed = true;
          end();
        };
        fallback();
        // Kept, so the browser does not throw the sentence away while it speaks (Chrome then never reports its
        // end). Only a sentence still speaking or waiting is stopped: cancel right before speak can swallow the
        // new sentence on Android.
        this.current = u;
        if (this.synth.speaking || this.synth.pending) this.synth.cancel();
        this.synth.speak(u);
      } catch {
        setTimeout(done, ms);
      }
    });
  }
}
