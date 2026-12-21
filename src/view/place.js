/**
 * An empty place where a piece goes (a plank of the pier bridge, a step of the stairs, ...): an
 * opaque light plate with a dark dashed edge. It is never see-through and never white on the
 * meadow, so it stands out the same over grass, water and sky (docs/ux-guide.md, "Colours";
 * test/colors.test.js measures PLATE and EDGE against the backgrounds).
 */
export const PLATE = 0xfffbe8;
export const EDGE = 0x12343b;
/** The backgrounds of the close-ups (CloseUp.js): the meadow, the river and the sky. */
export const BACKGROUNDS = {
  meadowLight: 0x86d060,
  meadowDark: 0x4ea84b,
  bank: 0x5fb552,
  waterLight: 0x7fd4f7,
  waterDark: 0x2f8fe0,
  skyTop: 0x8fd3f4,
  skyLow: 0xe4f6fb,
};

/** A dashed outline along the straight lines between `points` ([[x, y], ...], closed). */
export function dashedPath(g, points, color = EDGE, width = 4) {
  g.lineStyle(width, color, 1);
  const dash = 10;
  const gap = 7;
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length];
    const len = Math.hypot(x2 - x1, y2 - y1);
    for (let d = 0; d < len; d += dash + gap) {
      const e = Math.min(len, d + dash);
      g.lineBetween(
        x1 + ((x2 - x1) * d) / len,
        y1 + ((y2 - y1) * d) / len,
        x1 + ((x2 - x1) * e) / len,
        y1 + ((y2 - y1) * e) / len,
      );
    }
  });
}

/** An empty place: the plate, and its dashed dark edge. */
export function drawPlace(g, x, y, w, h, radius = 7) {
  g.fillStyle(PLATE, 1);
  g.fillRoundedRect(x, y, w, h, radius);
  dashedPath(g, [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
}
