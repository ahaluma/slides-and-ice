/**
 * Who says a line, and how that voice sounds. The device has one voice per language, so the
 * characters differ by pitch (1 = the device's normal height, 0..2) and tempo (rate, 1 = normal).
 * Rates stay at or below normal: the listeners are 3 to 6 years old.
 *
 * - narrator: any line without a speaker of its own. Calm, normal height.
 * - piko: the child's friend (an animal the parents chose; in the code still called Piko). High
 *   and lively.
 * - child: the player, should the child ever say something. A little lower and slower than the
 *   friend, so the two are told apart.
 * - bear: the polar bear of the ice-cream shop. Deep and slow (today it says nothing).
 * - machine: an automat that talks (the speaker of the locker wall, the board of the funnels).
 *   A bit low, even and slow.
 */
export const VOICES = {
  narrator: { rate: 0.9, pitch: 1.0 },
  piko: { rate: 1.0, pitch: 1.6 },
  child: { rate: 0.92, pitch: 1.25 },
  bear: { rate: 0.78, pitch: 0.5 },
  machine: { rate: 0.82, pitch: 0.8 },
};

/**
 * Who says a key. The first match wins: an exact key, then a prefix ending in '.'.
 * Numbers are counted by the friend when it shows how (a talking automat names its own voice).
 */
const SPEAKERS = [
  ['piko.', 'piko'],
  ['friend.', 'piko'],
  ['lockers.where', 'piko'],
  ['jars.', 'piko'],
  ['knock.', 'piko'],
  ['number.', 'piko'],
  ['funnels.', 'machine'],
];

export function speakerOf(key) {
  const k = String(key ?? '');
  const hit = SPEAKERS.find(([p]) => (p.endsWith('.') ? k.startsWith(p) : k === p));
  return hit ? hit[1] : 'narrator';
}

/** Rate and pitch of a speaker; an unknown name sounds like the narrator. */
export function voiceOf(speaker) {
  return VOICES[speaker] ?? VOICES.narrator;
}
