/**
 * The sun on the map shows how much of the day's play time is used. It rises at the top left
 * when the child starts to play, stands high in the middle of the play time, and goes down at the
 * top right as the minutes run out. In the last part of the play time the sun turns orange and the
 * map takes on a warm evening light, so the end of play never comes as a surprise: the round that
 * ends at sunset ends with the good-night picture (scenes/GoodNightScene.js).
 *
 * The sun stands in the sky of the map's far horizon (scenes/MapScene.js, `drawHorizon`), behind
 * the hills, so it never hides a place, and a tap there goes through to the map.
 *
 * Children of 4 to 6 cannot read a clock; they can see that it is getting evening. The sun is no
 * timer: it shows only on the map, never in a close-up, it cannot be tapped, and it moves too
 * slowly to watch.
 *
 * Pure: the map draws what this says, and the tests check it.
 */
export const SUN = {
  left: 150, // where the sun rises, from the left edge of the screen, in screen pixels
  right: 250, // where it goes down, from the right edge (the Home button stands right of it)
  low: 104, // its height at rising and setting (the map fits both heights into the horizon's sky)
  high: 50, // its height at noon
  r: 26, // the sun's disc
  evening: 0.75, // from this part of the play time on, the light turns warm
};

const DAY = { sun: 0xffd54f, light: 0xffffff }; // a yellow sun, no tint
const DUSK = { sun: 0xff8a50, light: 0xffe2bd }; // an orange sun, a warm evening light

/** How much of today's play time is used: 0 at the start, 1 when the minutes are used up. */
export function dayPart(seconds, dailyMinutes) {
  if (!(dailyMinutes > 0)) return 0;
  return Math.min(1, Math.max(0, seconds / (dailyMinutes * 60)));
}

/** How warm the light is: 0 by day, rising to 1 between the evening and the end of play time. */
export function warmth(part) {
  return Math.min(1, Math.max(0, (part - SUN.evening) / (1 - SUN.evening)));
}

/** Mixes two colours 0xRRGGBB: t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a, b, t) {
  const ch = (c, s) => (c >> s) & 0xff;
  const one = (s) => Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t) << s;
  return one(16) | one(8) | one(0);
}

/**
 * The sun for a part of the play time on a screen of `width` pixels: where it stands (screen
 * pixels), the colour of its disc and the colour the map is multiplied with (white = no change).
 */
export function sunOf(part, width) {
  const p = Math.min(1, Math.max(0, part));
  const x = SUN.left + (width - SUN.right - SUN.left) * p;
  const y = SUN.low - (SUN.low - SUN.high) * Math.sin(Math.PI * p);
  const w = warmth(p);
  return { x, y, r: SUN.r, sun: mix(DAY.sun, DUSK.sun, w), light: mix(DAY.light, DUSK.light, w), warmth: w };
}
