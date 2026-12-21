// A voice of its own for every character. It comes only from pitch and rate on top of the one device voice,
// so that it works on devices with a single English voice. The values live in content/characters.js.
// Pure: the device voices come in as an argument.
import { CHARACTERS } from '../../content/characters.js';

// All characters speak this much slower than the table (0.8 = 20 % slower). The gaps between voices stay.
// Why so slow: device voices speak at about 4.5 to 5 syllables a second, an adult's normal pace. Children of 5
// understand spoken sentences worse when the pace goes up and slightly better when it goes down (Haake et al.
// 2014, normal pace 4.2 syllables a second); slowed test speech for children sits near 3 to 3.5. With 0.8, a
// voice of rate 1 speaks at about 3.6 to 4 syllables a second, the little ones' pace (0.85) at about 3 to 3.4.
export const SPEECH_SPEED = 0.8;

// Below this, device voices drag and smear the words: no character in any group speaks slower.
export const MIN_RATE = 0.5;

// Eleven voices from one: any two characters are at least this far apart in pitch or in rate.
export const PITCH_GAP = 0.25;
export const RATE_GAP = 0.2;
const far = (a, b, gap) => Math.abs(a - b) > gap - 1e-9;

// A call without a character or with an unknown one is an error.
export function voiceOf(who) {
  const voice = CHARACTERS[who]?.voice;
  if (!voice) throw new Error(`No voice for the character: ${who}`);
  return voice;
}

// Speech pace by the child's age group (src/core/age-group.js): the little ones hear everybody a bit slower
// and get a pause after each sentence.
export const PACE = {
  little: { rate: 0.85, pause: 500 },
  middle: { rate: 1, pause: 0 },
  big: { rate: 1.04, pause: 0 },
  school: { rate: 1.1, pause: 0 },
};

// The rate the speech engine gets for a character's own rate in an age group.
export const speakingRate = (own, group) =>
  Math.max(MIN_RATE, Math.round(own * (PACE[group] ?? PACE.middle).rate * SPEECH_SPEED * 100) / 100);

// The device's voices in a language ('en'), regional ones first in the order the browser prefers.
function inLanguage(voices, code, preferred = []) {
  const all = (voices ?? []).filter((v) => new RegExp(`^${code}([-_]|$)`, 'i').test(v.lang ?? ''));
  const norm = (s) => String(s).toLowerCase().replace('_', '-');
  const region = preferred.map(norm).filter((p) => p.startsWith(`${code}-`));
  const front = all.filter((v) => region.includes(norm(v.lang)));
  return [...front, ...all.filter((v) => !front.includes(v))];
}

// The device's voices in a language ('de'), in any order.
export const voicesIn = (voices, code) => inLanguage(voices, code);

// The one device voice for all characters: the first local one in the language, otherwise the first one in
// the language. null without a fitting voice (then the browser's default speaks, in the right language).
export function chooseDeviceVoice(voices, code = 'en', preferred = []) {
  const list = inLanguage(voices, code, preferred);
  return list.find((v) => v.localService) ?? list[0] ?? null;
}

// ---------- The player's character speaks like a girl or a boy (the sex in the child's profile)
//
// Where the device has a voice in the child's language that sounds female or male (known by its name), the player's character
// takes it, with OWN_PITCH. Otherwise the one device voice stays and only the pitch makes the difference:
// PLAYER_PITCH, high for a girl, low for a boy. The rate stays the character's own. Without a sex in the
// profile the player's character speaks with its own voice like everybody else.
export const PLAYER_PITCH = { girl: 1.65, boy: 0.5 };
export const OWN_PITCH = { girl: 1.2, boy: 0.95 };

// Known voices (Apple, Microsoft, Google) and words for the sex in their names, English and German (the
// German names come from Eulentour).
const VOICE_NAMES = {
  girl: /(^|[^a-zäöü])(female|weiblich|frau|woman|anna|petra|helena|hedda|katja|marlene|vicki|sandy|shelley|louisa|seraphina|elke|klarissa|maja|tanja|gisela|ingrid|leni|amala|samantha|karen|moira|tessa|serena|kate|susan|zira|hazel|libby|sonia|jenny|aria|martha|emma|fiona|victoria|allison|ava|joanna|salli|kimberly|ivy|amy|veena|catherine|natasha|clara|michelle|heera)([^a-zäöü]|$)/i,
  boy: /(^|[^a-zäöü])(male|männlich|mann|man|markus|yannick|martin|viktor|hans|stefan|conrad|florian|killian|kasper|ralf|bernd|christoph|jonas|jan|klaus|daniel|alex|fred|arthur|oliver|thomas|guy|ryan|george|david|mark|james|aaron|rishi|tom|lee|gordon|matthew|joey|justin|brian|william|ravi|liam|eric|christopher|roger|steffan)([^a-zäöü]|$)/i,
};

// A device voice in the language that sounds like a girl or a boy, or null. Local voices first. "female"
// contains "male": a boy's voice must not say female.
export function choosePlayerVoice(voices, sex, code = 'en', preferred = []) {
  const pattern = VOICE_NAMES[sex];
  if (!pattern) return null;
  const name = (v) => `${v.name ?? ''} ${v.voiceURI ?? ''}`;
  const fits = inLanguage(voices, code, preferred).filter(
    (v) => pattern.test(name(v)) && !(sex === 'boy' && VOICE_NAMES.girl.test(name(v))),
  );
  return fits.find((v) => v.localService) ?? fits[0] ?? null;
}

// Pitch and rate of the player's character: its own rate; the pitch of a girl or a boy when the sex is known.
//   ownVoice: whether a fitting device voice was found (then the pitch is OWN_PITCH).
export function playerVoice(figure, sex, ownVoice = false) {
  const v = voiceOf(figure);
  if (!PLAYER_PITCH[sex]) return v;
  return { ...v, pitch: ownVoice ? OWN_PITCH[sex] : PLAYER_PITCH[sex] };
}

// Guests keep their distance in pitch from the child's voice too, so the two never sound alike.
export const soundsUnlikeChild = (figure, sex) =>
  !PLAYER_PITCH[sex] || far(voiceOf(figure).pitch, PLAYER_PITCH[sex], PITCH_GAP);
