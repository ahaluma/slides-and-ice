import { UNIT, placeOf } from './maplayout.js';

/**
 * The animal corners of the map. Outside the way, in each of the four corners of the map, lies one quiet
 * area with its own ground, one landmark and one animal family: the orchard with the apple tree
 * and the hens, the ice corner with the igloo and the penguins, the dino valley with the long
 * neck and its baby, the outback with the eucalyptus and the kangaroo. An animal that always
 * lives in its own corner is a landmark a child of 4 to 6 finds the way by.
 *
 * Pure: the map draws what this says, and the tests check it.
 *
 * - The orchard is always on the side of the start and the ice corner on the side of the shop;
 *   which of them is at the top changes from round to round, as the side of the detour does.
 * - **The friend's own animal is never scenery** (so the friend stays special): for a child
 *   whose friend is a dino, a penguin or a kangaroo, the mountain corner with the yak takes that place.
 * - Every corner keeps away from the ways and the places (`CORNER.room`), so a tap on the way
 *   is never caught by an animal.
 */
export const CORNER = {
  out: 0.5, // how far outside the first and the last village a corner lies, in grid units
  y: 5.3, // how far above or below the middle
  side: 540, // held upright: how far beside the start and the shop, in world pixels
  rx: 330, // half the size of a corner's ground, in world pixels
  ry: 215,
  room: 100, // at least so far from every way and place, in world pixels
};

/** The corner each of the friend's animals would live in. */
const LIVES_IN = { dino: 'dino', penguin: 'ice', kangaroo: 'outback' };

/**
 * What stands in a corner, around its middle, in world pixels: [picture, dx, dy, scale, flip].
 * `animals` answer a tap with a hop and their voice (core/sfx.js, `voice`).
 */
export const CORNERS = {
  orchard: {
    things: [
      ['appletree', 0, 20, 1.25],
      ['fence', -200, 70, 1],
      ['fence', 205, 100, 1],
    ],
    animals: [
      ['hen', -110, 140, 1, false],
      ['hen', 110, 165, 0.9, true],
    ],
    voice: 'hen',
  },
  ice: {
    things: [
      ['igloo', -90, 10, 1.15],
      ['icerock', 170, -40, 1],
      ['icerock', -230, 110, 0.7],
    ],
    animals: [
      ['penguin', 80, 120, 1, false],
      ['chick', 150, 150, 1, true],
    ],
    voice: 'penguin',
  },
  dino: {
    things: [
      ['fern', -220, -20, 1.1],
      ['fern', 210, -60, 1],
      ['fern', 240, 120, 0.9],
      ['fern', -40, -110, 0.9],
      ['nest', -190, 130, 1],
    ],
    animals: [
      ['dino', -20, 110, 1, false],
      ['dinobaby', 170, 160, 1, true],
    ],
    voice: 'dino',
  },
  outback: {
    things: [
      ['eucalyptus', -130, 30, 1.1],
      ['rock', 190, -40, 1],
      ['rock', -230, 140, 0.75],
    ],
    animals: [['kangaroo', 90, 150, 1, false]],
    voice: 'kangaroo',
  },
  mountain: {
    things: [
      ['peak', -60, -10, 1.1],
      ['rhodo', -230, 90, 1],
      ['rhodo', 220, 40, 0.9],
      ['rhodo', 150, 170, 0.8],
    ],
    animals: [['yak', 0, 150, 1, false]],
    voice: 'yak',
  },
};

/** The scenery of a close-up that belongs to no corner (the middle of the way, the bridges). */
export const MEADOW = 'meadow';

/**
 * The four corners of a round: [{ kind, x, y, left, top, main }] in world pixels. The same seed gives
 * the same corners; `friendAnimal` is the animal that must not be scenery. Held upright (`upright`,
 * core/maplayout.js) two lie beside the start at the top and two beside the shop at the bottom;
 * `left` and `top` keep their meaning along the way: beside the start, and which side of the way.
 */
export function cornersOf(mission, friendAnimal = null, upright = false) {
  const villages = mission.nodes.filter((n) => n.type === 'village');
  // A parent practising one obstacle walks a short way with no corners.
  if (mission.practice || villages.length < 2) return [];
  const xs = villages.map((n) => n.x);
  const left = Math.min(...xs) - CORNER.out;
  const right = Math.max(...xs) + CORNER.out;
  const bits = Math.abs(Math.floor(Number(mission.seed) || 0));
  const orchardTop = bits % 2 === 0;
  const iceTop = Math.floor(bits / 2) % 2 === 0;
  const free = (kind) => (LIVES_IN[friendAnimal] === kind ? 'mountain' : kind);
  // `main`: the corner beside the way in (the orchard) and beside the way out (at the shop).
  const at = (kind, x, top, main) => ({
    kind: free(kind),
    ...(upright
      ? {
          x: (top ? 1 : -1) * CORNER.side,
          y: placeOf(mission.nodes.find((n) => n.id === (x === left ? mission.start : mission.goal))).x,
        }
      : { x: x * UNIT, y: (top ? -1 : 1) * CORNER.y * UNIT }),
    left: x === left,
    top,
    main,
  });
  return [
    at('orchard', left, orchardTop, true),
    at('dino', left, !orchardTop, false),
    at('ice', right, iceTop, true),
    at('outback', right, !iceTop, false),
  ];
}

/**
 * The scenery behind the close-up of a place: the corner the place lies in. The first village
 * belongs to the orchard and the last one to the corner beside the shop; the villages in the
 * middle of the way, and every bridge, keep the plain meadow.
 */
export function sceneryOf(mission, nodeId, corners) {
  const node = mission.nodes.find((n) => n.id === nodeId);
  if (!node || node.type !== 'village') return MEADOW;
  const xs = mission.nodes.filter((n) => n.type === 'village').map((n) => n.x);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  if (Math.abs(node.x - mid) < 1.2) return MEADOW;
  const side = corners.filter((c) => c.left === node.x < mid);
  if (Math.abs(node.y) < 1) return side.find((c) => c.main)?.kind ?? MEADOW;
  return side.find((c) => c.top === node.y < 0)?.kind ?? MEADOW;
}

/** The animals of the corners with where they stand: [{ picture, x, y, scale, flip, voice }]. */
export function animalsOf(corners) {
  return corners.flatMap((c) =>
    CORNERS[c.kind].animals.map(([picture, dx, dy, scale, flip]) => ({
      picture,
      x: c.x + dx,
      y: c.y + dy,
      scale,
      flip,
      voice: CORNERS[c.kind].voice,
    })),
  );
}

/**
 * The background of a close-up, by the corner of the map its place lies in (drawn by
 * `drawLandscape` in scenes/CloseUp.js).
 * Back to front: the sky, a far layer (pale hills and the corner's landmark and animals as pale
 * shapes without faces), the middle hills with a few trees, then the obstacle's own ground.
 * The farther back, the paler and the plainer, so only the task and the two figures are sharp.
 *
 * The far shapes stand on the far hill at the left edge and beyond the stage, never behind the pieces, and
 * they show nothing that could be counted (the apple tree has no apples here).
 * `far`: [picture, x, y of its foot, scale, flip]; `trees`: are the meadow's trees on the left kept?
 */
export const BACKDROP = {
  [MEADOW]: { hill: 0xc6e9cc, mid: [0xa6dd7c, 0x93d86f], far: [], trees: true },
  orchard: {
    hill: 0xc6e9cc,
    mid: [0xa6dd7c, 0x93d86f],
    far: [
      ['appletree', 205, 448, 0.56],
      ['hen', 78, 452, 0.7],
      ['appletree', 1530, 470, 0.6],
    ],
  },
  ice: {
    hill: 0xeaf4fa,
    mid: [0xd3ecd6, 0xc2e4c7],
    far: [
      ['igloo', 215, 446, 0.72],
      ['penguin', 68, 452, 0.5],
      ['chick', 108, 454, 0.5, true],
      ['igloo', 1540, 470, 0.7],
    ],
  },
  dino: {
    hill: 0xbfe3c8,
    mid: [0x97d47f, 0x84ca70],
    far: [
      ['dino', 205, 454, 0.56],
      ['dinobaby', 62, 452, 0.6],
      ['dinobaby', 1520, 474, 0.8, true],
    ],
  },
  outback: {
    hill: 0xf2e2c8,
    mid: [0xcfdc90, 0xc0d382],
    far: [
      ['eucalyptus', 225, 448, 0.56],
      ['kangaroo', 80, 452, 0.5],
      ['eucalyptus', 1540, 472, 0.7],
    ],
  },
  mountain: { hill: 0xd3e6d6, mid: [0xa6dd7c, 0x93d86f], peaks: true, far: [['yak', 105, 452, 0.5]] },
};
