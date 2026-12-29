import { STAGE } from '../../obstacles/stage.js';

/**
 * Where the magic machine and its parts are in a close-up, without pictures. The machine stands
 * on the ground; `x` and `y` are its body's left and top edge. Above the body is the funnel, on
 * its roof the test stone, on its face the picture of what it does (before -> after) and the
 * window with its tool, and low down the mouth, where a changed piece comes out and waits in
 * front of the machine. Two machines one behind the other are stacked in one body: the upper one
 * drops into the lower one.
 */
export function magicLayout({ x = 180, width = 172, stacked = false } = {}) {
  const bottom = STAGE.ground;
  const height = stacked ? 300 : 250;
  const y = bottom - height;
  const cx = x + width / 2;
  const half = stacked ? height / 2 : height;
  const parts = (stacked ? [0, 1] : [0]).map((k) => {
    const top = y + k * half;
    // Stacked, each part has its picture and its tool side by side, so both fit with the mouth.
    if (stacked)
      return {
        sign: { x: x + 66, y: top + 48, width: 116, height: 60 },
        tool: { x: x + width - 26, y: top + 48, r: 18 },
      };
    return { sign: { x: cx, y: top + 48, width: width - 24, height: 74 }, tool: { x: cx, y: top + 128, r: 32 } };
  });
  return {
    x,
    y,
    width,
    height,
    bottom,
    funnel: { x: cx + 18, top: y - 62, bottom: y, width: 104 },
    tester: { x: x + 26, y: y - 26 },
    parts,
    mouth: { x: cx, y: bottom - 44 },
    out: { x: cx + 12, y: bottom - 46 },
    // A piece let go anywhere here goes in (a finger is not precise).
    drop: { left: x - 12, right: x + width + 12, top: y - 90, bottom },
  };
}

/** Is the point (x, y) over the machine, where a piece let go goes in? */
export const overMachine = (lay, x, y) =>
  x >= lay.drop.left && x <= lay.drop.right && y >= lay.drop.top && y <= lay.drop.bottom;

/** Where a tapped piece flies into the machine, and how big that place glows. */
export const magicSpot = (lay) => ({ x: lay.funnel.x, y: lay.funnel.top + 20, r: lay.funnel.width / 2 + 6 });
