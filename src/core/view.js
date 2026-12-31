/**
 * How a screen shows a stage: pure geometry, shared by the canvas (engine.js), the close-ups, the
 * playground and the map. The game runs in landscape and in portrait, and follows the device.
 */

/** The canvas is at least this big, in game pixels; the long side grows with the screen. */
export const SCREEN = { long: 1280, short: 720 };

/** Is a screen of this size held upright? A square one counts as landscape. */
export const isUpright = ({ width, height }) => height > width;

/** The smallest canvas for a screen: 1280 x 720 in landscape, 720 x 1280 in portrait. */
export const baseOf = (screen) =>
  isUpright(screen) ? { width: SCREEN.short, height: SCREEN.long } : { width: SCREEN.long, height: SCREEN.short };

const MAX_ZOOM = 1.3;

/**
 * The camera for a stage: { zoom, x, y }, `x` and `y` the middle of what it shows.
 *
 * In landscape the whole stage is on the screen. In portrait it would be a narrow strip with
 * things too small for a child's finger, so there the camera shows only `work`, the part of the
 * stage the child plays in ({ from, to }, left and right edge). Above and below it the sky and the
 * ground go on. Without `work` it shows the whole width.
 */
export function stageView(screen, stage, work = null) {
  const part = isUpright(screen) && work ? work : { from: 0, to: stage.width };
  const zoom = Math.min(screen.width / (part.to - part.from), screen.height / stage.height, MAX_ZOOM);
  return { zoom, x: (part.from + part.to) / 2, y: stage.height / 2 };
}
