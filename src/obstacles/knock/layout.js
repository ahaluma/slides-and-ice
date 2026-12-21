import { STAGE } from '../stage.js';

/**
 * Where everything of the knocking automat is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the automat (on
 * its left, behind a glass window, the mallet and the drum, and the flash lamp on top; on its right
 * the child's bell; under
 * each a panel of lamps in rows of five; the button), the door and the slide behind it.
 */
export { STAGE };

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  machine: { x: 360, y: 190, width: 480, height: 450 },
  flash: { x: 580, y: 236 },
  drum: { x: 480, y: 330, r: 56 }, // the automat's drum, behind glass: it cannot be tapped
  window: { x: 366, y: 214, width: 190, height: 190 }, // the glass window over the drum and the mallet
  hammer: { x: 378, y: 272 }, // where the mallet turns
  own: { x: 720, y: 330, r: 64 }, // the child's bell
  panels: { left: { x: 480, y: 460 }, right: { x: 720, y: 460 } }, // the middle of each panel of lamps
  button: { x: 600, y: 584, r: 42 },
  door: { x: 920, top: 436, width: 120 },
  lamp: { x: 920, y: 408 },
  sign: { x: 920, y: 352 },
  slide: { x: 944, y: 273 },
};

export const LAMP = { r: 14, step: 38 };

/** The lamps of a panel, in two rows of five, from the top left. */
export function lampSpots(side) {
  const c = AT.panels[side];
  return Array.from({ length: 10 }, (_, i) => ({
    x: c.x + ((i % 5) - 2) * LAMP.step,
    y: c.y - 20 + Math.floor(i / 5) * 40,
  }));
}
