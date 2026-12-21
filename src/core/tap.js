/**
 * Was a touch a real tap? A hand that holds a phone rests a thumb or a finger on the screen
 * edge, often right on a button. Such a touch is long, or slides. A tap is short and stays put.
 * The buttons at the edge of the game (Home, the way back) only answer real taps.
 *
 * down, up: { time (ms), x, y }
 */
// A small child presses longer and less still than an adult: up to a little more than a second, and the finger
// may roll a little (in game pixels, which are about half a screen pixel on a phone).
export const TAP = { maxMs: 1200, slop: 60 };

export function isTap(down, up, { maxMs = TAP.maxMs, slop = TAP.slop } = {}) {
  if (!down || !up) return false;
  const ms = up.time - down.time;
  if (!(ms >= 0 && ms <= maxMs)) return false;
  return Math.hypot(up.x - down.x, up.y - down.y) <= slop;
}

/** The same for a Phaser pointer that was just let go. */
export function pointerTapped(pointer, options) {
  return isTap(
    { time: pointer.downTime, x: pointer.downX, y: pointer.downY },
    { time: pointer.upTime, x: pointer.upX, y: pointer.upY },
    options,
  );
}
