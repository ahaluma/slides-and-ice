import { OK, RIM, TICK_POINTS } from '../stages/src/stage/marks.js';
import { FACE, FRIEND_FACE } from './face.js';

/**
 * The look of the game world, drawn in code: round shapes, strong colours, soft shadows.
 * Every function draws one thing around 0, 0 (its foot point) and returns a container, so a
 * scene only places things. Nothing here knows about rounds or tasks.
 */
export const C = {
  sand: 0xf6dfa8,
  sandDark: 0xb98f4e,
  sandLight: 0xfff6d8,
  water: 0x5bbcf0,
  waterDeep: 0x3fa9e6,
  bank: 0xe8d7a0,
  leaf: 0x4fae57,
  leafDark: 0x3d9349,
  leafLight: 0x8fdc79,
  hedge: 0x4fb05c,
  hedgeDark: 0x3f9a4e,
  pine: 0x3f9a63,
  trunk: 0xa8703f,
  wood: 0xc98a4c,
  woodLight: 0xe7b077,
  woodDark: 0x8a5a2f,
  frame: 0x2d5b6b,
  door: 0xf7764e,
  doorDark: 0xc94a2c,
  glass: 0xbfeaff,
  red: 0xff5348,
  green: 0x58d26a,
  roofs: [0xff6f61, 0x4e8fd9, 0xffb52e, 0x7a5bd0, 0xff8fb3],
  slideA: 0xb68cff,
  slideB: 0xff7fc2,
  cream: 0xfff8ec,
  wool: 0xfffdf7,
  woolShade: 0xf1ebe0,
  sheepFace: 0x5a4841,
  sheepDark: 0x4a3b36,
  shadow: 0x1d5a2a,
  flowers: [0xffffff, 0xffd84d, 0xff8fb3, 0xb79cff],
};

/** A soft shadow on the ground. */
function shade(g, x, y, rx, ry, alpha = 0.22) {
  g.fillStyle(C.shadow, alpha);
  g.fillEllipse(x, y, rx * 2, ry * 2, 32);
}

function triangleRoof(g, x, y, half, height, color) {
  g.fillStyle(color, 1);
  g.fillTriangle(x - half, y, x, y - height, x + half, y);
  g.fillRoundedRect(x - half - 4, y - 6, half * 2 + 8, 10, 5);
}

/** Points along a cubic curve. The four points may be [x, y] or { x, y }. */
export function curve(...four) {
  const n = typeof four[4] === 'number' ? four[4] : 28;
  const [p0, p1, p2, p3] = four.slice(0, 4).map((p) => (Array.isArray(p) ? p : [p.x, p.y]));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return {
      x: u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      y: u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    };
  });
}

/** A thick line with round ends through dense points. */
export function ribbon(g, points, width, color, alpha = 1, dx = 0, dy = 0) {
  g.fillStyle(color, alpha);
  for (const p of points) g.fillCircle(p.x + dx, p.y + dy, width / 2);
}

function slideRibbon(g, points, width) {
  ribbon(g, points, width + 2, 0x8a5fd6, 0.3, 0, 4);
  points.forEach((p, i) => {
    const t = i / (points.length - 1);
    const mix = (a, b) => Math.round(a + (b - a) * t);
    const color =
      (mix((C.slideA >> 16) & 255, (C.slideB >> 16) & 255) << 16) |
      (mix((C.slideA >> 8) & 255, (C.slideB >> 8) & 255) << 8) |
      mix(C.slideA & 255, C.slideB & 255);
    g.fillStyle(color, 1);
    g.fillCircle(p.x, p.y, width / 2);
  });
  ribbon(g, points, width * 0.4, 0xffffff, 0.28, 0, -1);
}

// ---------- landscape ----------

/**
 * Turns a finished drawing that never changes into one picture. A phone then paints one
 * picture per frame instead of working out every curve of the drawing again.
 * `box` is the part of the world the drawing covers.
 */
export function bake(scene, g, box, key) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const depth = g.depth;
  // Old phones cannot hold pictures wider or higher than 4096 pixels.
  const k = Math.min(1, 4096 / box.width, 4096 / box.height);
  g.setScale(k).setPosition(-box.x * k, -box.y * k);
  g.generateTexture(key, Math.floor(box.width * k), Math.floor(box.height * k));
  g.destroy();
  return scene.add
    .image(box.x, box.y, key)
    .setOrigin(0)
    .setScale(1 / k)
    .setDepth(depth);
}

export function tree(scene, x, y, s = 1) {
  const g = scene.add.graphics();
  shade(g, 6, 6, 40, 11);
  g.fillStyle(C.trunk, 1);
  g.fillRoundedRect(-7, -50, 14, 54, 6);
  g.fillStyle(C.leaf, 1);
  g.fillCircle(0, -88, 46);
  g.fillCircle(-30, -64, 30);
  g.fillCircle(30, -64, 30);
  g.fillStyle(C.leafDark, 0.55);
  g.fillCircle(14, -74, 34);
  g.fillStyle(C.leafLight, 0.6);
  g.fillCircle(-14, -104, 16);
  return scene.add.container(x, y, [g]).setScale(s);
}

export function pine(scene, x, y, s = 1) {
  const g = scene.add.graphics();
  shade(g, 6, 6, 36, 10);
  g.fillStyle(0x9a6336, 1);
  g.fillRoundedRect(-6, -24, 12, 28, 4);
  g.fillStyle(C.pine, 1);
  for (const [top, half, bottom] of [
    [-156, 44, -82],
    [-112, 56, -30],
  ]) {
    g.fillTriangle(-half, bottom, 0, top, half, bottom);
    g.fillRoundedRect(-half - 3, bottom - 8, half * 2 + 6, 12, 6);
  }
  return scene.add.container(x, y, [g]).setScale(s);
}

export function bush(scene, x, y, s = 1) {
  const g = scene.add.graphics();
  shade(g, 4, 8, 44, 10, 0.2);
  g.fillStyle(C.hedge, 1);
  g.fillCircle(-22, -8, 22);
  g.fillCircle(20, -10, 26);
  g.fillStyle(0x62c36b, 1);
  g.fillCircle(0, -24, 24);
  return scene.add.container(x, y, [g]).setScale(s);
}

/** The ground colours of the animal corners: soft and muted, never one of the task colours. */
export const CORNER_GROUND = {
  orchard: [0xc9efa0, 0xd8f4b4],
  ice: [0xeef7fb, 0xffffff],
  dino: [0x7cc47f, 0x8fd08f],
  outback: [0xefd3a2, 0xf5dfb8],
  mountain: [0xd9d6e3, 0xe6e3ee],
};

/**
 * The ground of an animal corner (core/corners.js): a quiet area with a soft edge, flat on the
 * meadow. The ice corner has a small frozen pond, the dino valley a low hill.
 */
export function cornerGround(g, kind, x, y, rx, ry) {
  const [outer, inner] = CORNER_GROUND[kind];
  // A soft edge: the same shape a little smaller each time, each one more solid.
  for (const [k, alpha] of [
    [1, 0.28],
    [0.93, 0.4],
    [0.86, 0.6],
    [0.79, 1],
  ]) {
    g.fillStyle(outer, alpha);
    g.fillEllipse(x, y, rx * 2 * k, ry * 2 * k, 48);
  }
  g.fillStyle(inner, 0.7);
  g.fillEllipse(x - rx * 0.12, y - ry * 0.1, rx * 1.0, ry * 0.9, 40);
  if (kind === 'ice') {
    g.fillStyle(0xbcd9ea, 1);
    g.fillEllipse(x + 110, y + 120, 250, 96, 36);
    g.fillStyle(0xd6eaf5, 1);
    g.fillEllipse(x + 104, y + 116, 220, 76, 36);
    g.fillStyle(0xffffff, 0.8);
    g.fillEllipse(x + 70, y + 104, 70, 12, 16);
  }
  if (kind === 'outback') {
    g.fillStyle(0xe2bf8a, 0.7);
    for (const [dx, dy, w] of [
      [-60, 60, 150],
      [120, 20, 110],
      [10, -70, 130],
    ])
      g.fillEllipse(x + dx, y + dy, w, w * 0.22, 24);
  }
}

export function flower(g, x, y, color) {
  g.fillStyle(color, 1);
  for (let k = 0; k < 5; k++) g.fillCircle(x + 5 * Math.cos(k * 1.256), y + 5 * Math.sin(k * 1.256), 4);
  g.fillStyle(0xffb52e, 1);
  g.fillCircle(x, y, 3);
}

/** A sand way through dense points, with its shadow and a dotted middle. */
export function road(g, points, width = 58) {
  ribbon(g, points, width + 6, C.sandDark, 0.28, 0, 7);
  ribbon(g, points, width, C.sand);
  g.fillStyle(C.sandLight, 0.9);
  for (let i = 3; i < points.length; i += 5) g.fillCircle(points[i].x, points[i].y, 2.5);
}

/** A round open place: the start, a crossing, where ways meet. */
export function plaza(g, x, y, rx = 54, ry = 42) {
  g.fillStyle(C.sandDark, 0.28);
  g.fillEllipse(x, y + 6, rx * 2 + 4, ry * 2 + 4, 32);
  g.fillStyle(C.sand, 1);
  g.fillEllipse(x, y, rx * 2, ry * 2, 32);
}

/** A stretch of river between two points, ending in a pond at `to`. */
export function river(g, from, to, width) {
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6);
  const side = { x: -(to.y - from.y) / (n * 6), y: (to.x - from.x) / (n * 6) };
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const wave = Math.sin(t * Math.PI * 3) * width * 0.12 * Math.sin(t * Math.PI);
    return { x: from.x + (to.x - from.x) * t + side.x * wave, y: from.y + (to.y - from.y) * t + side.y * wave };
  });
  ribbon(g, points, width + 22, C.bank);
  g.fillStyle(C.bank, 1);
  g.fillEllipse(to.x, to.y, width * 1.75 + 22, width * 1.15 + 18, 32);
  ribbon(g, points, width, C.water);
  g.fillStyle(C.water, 1);
  g.fillEllipse(to.x, to.y, width * 1.75, width * 1.15, 32);
  ribbon(
    g,
    points.filter((_, i) => i % 2 === 0),
    width * 0.5,
    C.waterDeep,
    0.35,
  );
  g.lineStyle(5, 0xffffff, 0.75);
  for (let i = 8; i < points.length - 4; i += 22) {
    const p = points[i];
    g.beginPath();
    g.arc(p.x + (i % 44 ? -10 : 12), p.y, 13, Math.PI * 1.15, Math.PI * 1.85);
    g.strokePath();
  }
  g.fillStyle(0x58b85a, 1);
  g.fillCircle(to.x + width * 0.4, to.y - 8, 13);
  g.fillStyle(0xff9fc6, 1);
  g.fillCircle(to.x + width * 0.4, to.y - 8, 5);
}

// ---------- places ----------

/**
 * A village as it shows on the map: a hedge ring with a little house and the slide tower, and
 * in front the door with its lamp. `setOpen(true)` opens the door and turns the lamp green.
 */
export function village(scene, x, y, { open = false, look = 0 } = {}) {
  const back = scene.add.graphics();
  shade(back, 0, 26, 118, 30);
  back.fillStyle(C.hedgeDark, 1);
  back.fillEllipse(0, -6, 216, 92, 40);
  back.fillStyle(C.sand, 1);
  back.fillEllipse(0, -14, 200, 80, 40);
  // a little house
  back.fillStyle(C.cream, 1);
  back.fillRoundedRect(-86, -62, 48, 40, 8);
  triangleRoof(back, -62, -58, 34, 32, C.roofs[(look + 1) % C.roofs.length]);
  back.fillStyle(0xb9783f, 1);
  back.fillRoundedRect(-69, -44, 14, 22, 5);
  // the slide tower
  back.fillStyle(C.wood, 1);
  back.fillRoundedRect(28, -90, 8, 72, 4);
  back.fillRoundedRect(64, -90, 8, 72, 4);
  back.fillRoundedRect(24, -76, 52, 9, 4);
  triangleRoof(back, 50, -92, 30, 30, C.roofs[look % C.roofs.length]);
  slideRibbon(
    back,
    [
      ...curve([74, -72], [112, -74], [112, -48], [86, -42], 14),
      ...curve([86, -42], [64, -36], [80, -18], [112, -16], 14),
    ],
    17,
  );
  // the hedge in front
  const front = scene.add.graphics();
  front.fillStyle(C.hedge, 1);
  for (const [bx, by, r] of [
    [-98, 6, 20],
    [-74, 18, 21],
    [-50, 24, 20],
    [50, 24, 20],
    [74, 18, 21],
    [98, 6, 20],
  ])
    front.fillCircle(bx, by, r);
  front.fillStyle(0x62c36b, 1);
  for (const [bx, by] of [
    [-80, 10],
    [-54, 16],
    [48, 16],
    [72, 10],
  ])
    front.fillCircle(bx, by, 9);
  const door = scene.add.graphics();
  const c = scene.add.container(x, y, [back, front, door]);
  c.setOpen = (isOpen) => {
    door.clear();
    door.fillStyle(C.frame, 1);
    door.fillRoundedRect(-34, -36, 68, 80, { tl: 34, tr: 34, bl: 0, br: 0 });
    if (isOpen) {
      door.fillStyle(C.sand, 1);
      door.fillRoundedRect(-26, -28, 52, 72, { tl: 26, tr: 26, bl: 0, br: 0 });
      door.fillStyle(C.door, 1);
      door.fillRoundedRect(-26, -24, 11, 68, { tl: 11, tr: 0, bl: 0, br: 0 });
      door.fillRoundedRect(15, -24, 11, 68, { tl: 0, tr: 11, bl: 0, br: 0 });
    } else {
      door.fillStyle(C.door, 1);
      door.fillRoundedRect(-26, -28, 52, 72, { tl: 26, tr: 26, bl: 0, br: 0 });
      door.fillStyle(C.doorDark, 1);
      door.fillRect(-1.5, -28, 3, 72);
      for (const wx of [-11, 11]) {
        door.fillStyle(C.frame, 1);
        door.fillCircle(wx, 4, 8);
        door.fillStyle(C.glass, 1);
        door.fillCircle(wx, 4, 5);
      }
    }
    door.fillStyle(C.frame, 1);
    door.fillCircle(0, -46, 13);
    door.fillStyle(isOpen ? C.green : C.red, 1);
    door.fillCircle(0, -46, 9);
    door.fillStyle(0xffffff, 0.8);
    door.fillCircle(-3, -49, 3);
    c.isOpen = isOpen;
  };
  c.setOpen(open);
  return c;
}

/**
 * A bridge as it shows on the map, lying along the x axis (the scene turns it). Broken, the
 * planks in the middle are missing; `setWhole(true)` lays them.
 */
export function bridge(scene, x, y, { whole = false, length = 180 } = {}) {
  const g = scene.add.graphics();
  const c = scene.add.container(x, y, [g]);
  const half = length / 2;
  c.setWhole = (isWhole) => {
    g.clear();
    g.fillStyle(0x1b5f8f, 0.3);
    g.fillEllipse(0, 34, length + 12, 28, 32);
    const planks = Math.floor(length / 22);
    for (let i = 0; i < planks; i++) {
      const px = -half + 11 + i * ((length - 22) / (planks - 1));
      const missing = !isWhole && Math.abs(px) < half * 0.5;
      if (missing) continue;
      g.fillStyle(0xa06a36, 1);
      g.fillRoundedRect(px - 10, -35, 20, 70, 6);
      g.fillStyle(C.wood, 1);
      g.fillRoundedRect(px - 9, -34, 18, 68, 6);
      g.fillStyle(C.woodLight, 0.7);
      g.fillRoundedRect(px - 6, -30, 5, 60, 2);
    }
    if (!isWhole) {
      // one plank hangs loose
      g.fillStyle(C.wood, 0.9);
      for (let k = 0; k < 6; k++) g.fillCircle(-half * 0.3 + k * 4, -4 + k * 8, 8);
    }
    g.fillStyle(C.woodDark, 1);
    g.fillRoundedRect(-half - 4, -36, length + 8, 7, 3);
    g.fillRoundedRect(-half - 4, 29, length + 8, 7, 3);
    for (const px of [-half - 2, half + 2])
      for (const py of [-32, 32]) {
        g.fillStyle(C.trunk, 1);
        g.fillRoundedRect(px - 6, py - 22, 12, 30, 5);
        g.fillStyle(0xd99a5b, 1);
        g.fillCircle(px, py - 22, 8);
      }
    c.isWhole = isWhole;
  };
  c.setWhole(whole);
  return c;
}

/** The little slide that waits on the far bank of a bridge. */
export function bankSlide(scene, x, y, look = 0) {
  const g = scene.add.graphics();
  shade(g, 6, 30, 46, 10, 0.2);
  g.fillStyle(C.wood, 1);
  g.fillRoundedRect(-20, -36, 7, 62, 3);
  g.fillRoundedRect(6, -36, 7, 62, 3);
  g.fillRoundedRect(-24, -24, 42, 8, 4);
  triangleRoof(g, -3, -38, 26, 24, C.roofs[(look + 2) % C.roofs.length]);
  slideRibbon(g, curve([16, -20], [40, -14], [34, 12], [58, 24], 16), 15);
  return scene.add.container(x, y, [g]);
}

/** Home: the house where mum and dad wait, on its own sand place. */
export function home(scene, x, y) {
  const g = scene.add.graphics();
  plaza(g, 30, 52, 118, 48);
  shade(g, 0, 56, 86, 16, 0.2);
  g.fillStyle(C.cream, 1);
  g.fillRoundedRect(-64, -34, 128, 88, 14);
  triangleRoof(g, 0, -26, 86, 80, 0xff6f61);
  g.fillStyle(0xe2574c, 1);
  g.fillTriangle(0, -106, 86, -26, 0, -26);
  g.fillStyle(0xc94a2c, 1);
  g.fillRoundedRect(34, -98, 18, 34, 5);
  g.fillStyle(0xb9783f, 1);
  g.fillRoundedRect(-16, 4, 32, 50, 12);
  g.fillStyle(0xffd84d, 1);
  g.fillCircle(8, 30, 3);
  for (const wx of [-52, 28]) {
    g.fillStyle(C.frame, 1);
    g.fillRoundedRect(wx - 2, -14, 30, 30, 8);
    g.fillStyle(C.glass, 1);
    g.fillRoundedRect(wx + 2, -10, 22, 22, 6);
  }
  return scene.add.container(x, y, [g]);
}

/**
 * The playground, a dead end off the start: a striped tent with a pennant, and in front of it a
 * round card and a square card with shapes, so it looks like a place for games, not for a task.
 * It has no door and no lamp: it is always open.
 */
export function playground(scene, x, y) {
  const g = scene.add.graphics();
  g.fillStyle(C.hedgeDark, 1);
  g.fillEllipse(0, -6, 216, 92, 40);
  g.fillStyle(C.sand, 1);
  g.fillEllipse(0, -14, 200, 80, 40);
  shade(g, 0, 14, 80, 14, 0.18);
  // The tent: stripes in red and cream, round at the foot.
  const stripes = 6;
  for (let i = 0; i < stripes; i++) {
    const x0 = -72 + (144 * i) / stripes;
    const x1 = -72 + (144 * (i + 1)) / stripes;
    g.fillStyle(i % 2 ? C.cream : 0xff6f61, 1);
    g.fillTriangle(0, -120, x0, 4, x1, 4);
  }
  g.fillStyle(0x7a5bd0, 1);
  g.fillTriangle(-26, 4, 0, -56, 26, 4);
  g.fillStyle(C.wood, 1);
  g.fillRoundedRect(-3, -152, 6, 36, 3);
  g.fillStyle(0xffb52e, 1);
  g.fillTriangle(3, -152, 40, -142, 3, -132);
  // Two cards on the sand: a round one with a star, a square one with a triangle and a dot.
  g.fillStyle(0x12343b, 0.25);
  g.fillCircle(-78, 24, 28);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(-80, 20, 28);
  g.lineStyle(3, 0x12343b, 1);
  g.strokeCircle(-80, 20, 28);
  starPoints(g, -80, 20, 15, 7, 0xffc21a);
  g.fillStyle(0x12343b, 0.25);
  g.fillRoundedRect(54, -4, 50, 56, 8);
  g.fillStyle(0xffffff, 1);
  g.fillRoundedRect(50, -8, 50, 56, 8);
  g.lineStyle(3, 0x12343b, 1);
  g.strokeRoundedRect(50, -8, 50, 56, 8);
  g.fillStyle(0x3f8fe6, 1);
  g.fillTriangle(62, 14, 75, -2, 88, 14);
  g.fillStyle(0xef3b2f, 1);
  g.fillCircle(75, 32, 9);
  return scene.add.container(x, y, [g]);
}

function starPoints(g, x, y, outer, inner, color) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r });
  }
  g.fillStyle(color, 1);
  g.fillPoints(pts, true);
}

/** The signpost where the round starts. */
export function signpost(scene, x, y) {
  const g = scene.add.graphics();
  shade(g, 4, 34, 26, 7);
  g.fillStyle(C.trunk, 1);
  g.fillRoundedRect(-5, -40, 10, 74, 5);
  g.fillStyle(0xb9783f, 1);
  g.fillRoundedRect(-9, -47, 58, 32, 6);
  g.fillTriangle(49, -47, 64, -31, 49, -15);
  g.fillStyle(C.cream, 1);
  g.fillRoundedRect(-5, -43, 52, 24, 4);
  g.fillTriangle(47, -43, 58, -31, 47, -19);
  g.lineStyle(5, 0xff6f61, 1);
  g.beginPath();
  g.moveTo(8, -31);
  g.lineTo(34, -31);
  g.moveTo(26, -38);
  g.lineTo(34, -31);
  g.lineTo(26, -24);
  g.strokePath();
  return scene.add.container(x, y, [g]);
}

// ---------- figures ----------

/**
 * A sheep, looking right (flip the container to look left). `bow` gives mum her bow, `collar`
 * the colour of the band with the bell (Piko's is red). The inner `body` hops.
 */
export function sheep(scene, x, y, { scale = 0.5, bow = null, collar = 0xff6f61, asleep = false } = {}) {
  const ground = scene.add.graphics();
  shade(ground, 6, 56, 70, 12);
  const g = scene.add.graphics();
  g.fillStyle(C.sheepDark, 1);
  for (const dx of [-30, -8, 18, 38]) g.fillRoundedRect(dx - 7, 10, 14, 44, 7);
  g.fillStyle(C.wool, 1);
  for (const [dx, dy, r] of [
    [-40, -6, 30],
    [-10, -22, 34],
    [26, -18, 32],
    [46, 2, 26],
    [-22, 12, 30],
    [14, 14, 32],
    [-52, 10, 20],
  ])
    g.fillCircle(dx, dy, r);
  g.fillStyle(C.woolShade, 0.8);
  for (const [dx, dy, r] of [
    [-14, -26, 14],
    [20, -20, 12],
    [-30, 6, 10],
  ])
    g.fillCircle(dx, dy, r);
  const fx = 62;
  const fy = -34;
  g.fillStyle(C.sheepDark, 1);
  g.fillEllipse(fx - 32, fy - 2, 38, 20, 16);
  g.fillEllipse(fx + 34, fy - 6, 38, 20, 16);
  g.fillStyle(C.sheepFace, 1);
  g.fillEllipse(fx, fy, 68, 76, 32);
  g.fillStyle(C.wool, 1);
  for (const [dx, dy, r] of [
    [-18, -34, 15],
    [2, -40, 17],
    [20, -32, 14],
  ])
    g.fillCircle(fx + dx, fy + dy, r);
  if (asleep) {
    // Closed eyes: two small arcs that hang down, and a small calm mouth.
    g.lineStyle(3.5, 0x2a1f1b, 1);
    for (const ex of [fx - 11, fx + 15]) {
      g.beginPath();
      g.arc(ex, fy - 6, 7, 0.35, Math.PI - 0.35);
      g.strokePath();
    }
    g.fillStyle(0xff9fb0, 1);
    g.fillEllipse(fx + 2, fy + 14, 12, 8, 12);
    g.beginPath();
    g.arc(fx + 2, fy + 20, 5, 0.6, Math.PI - 0.6);
    g.strokePath();
  } else {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(fx - 12, fy - 4, 8);
    g.fillCircle(fx + 14, fy - 4, 8);
    g.fillStyle(0x2a1f1b, 1);
    g.fillCircle(fx - 10, fy - 3, 4.5);
    g.fillCircle(fx + 16, fy - 3, 4.5);
    g.fillStyle(0xff9fb0, 1);
    g.fillEllipse(fx + 2, fy + 14, 12, 8, 12);
    g.lineStyle(3.5, 0x2a1f1b, 1);
    g.beginPath();
    g.arc(fx + 2, fy + 18, 10, 0.5, Math.PI - 0.5);
    g.strokePath();
  }
  if (collar != null) {
    g.fillStyle(collar, 1);
    g.fillRoundedRect(fx - 24, fy + 31, 52, 10, 5);
    g.fillStyle(0xffd84d, 1);
    g.fillCircle(fx + 2, fy + 46, 8);
  }
  if (bow != null) {
    g.fillStyle(bow, 1);
    g.fillTriangle(fx - 4, fy - 52, fx - 26, fy - 64, fx - 26, fy - 40);
    g.fillTriangle(fx - 4, fy - 52, fx + 18, fy - 64, fx + 18, fy - 40);
    g.fillCircle(fx - 4, fy - 52, 6);
  }
  const body = scene.add.container(0, 0, [g]);
  const c = scene.add.container(x, y, [ground, body]).setScale(scale);
  c.body = body;
  return c;
}

/**
 * Shirt colours of the friend: its animal's colour, so the friend never wears the same shirt as a
 * child who chose the same animal (the child's shirt is in ui/avatars.js, BODY_COLORS).
 */
const SHIRT = {
  sheep: 0xa1c4d8,
  monkey: 0x8d5a3b,
  fox: 0xe67e22,
  rabbit: 0xb39ddb,
  hedgehog: 0x795548,
  bear: 0xa1887f,
  dino: 0x9ccc65,
  panda: 0x455a64,
  pig: 0xec407a,
  penguin: 0x37474f,
  elephant: 0x90a4ae,
  giraffe: 0xd4a017,
  hippo: 0x9fa8da,
  parrot: 0x43a047,
  snake: 0x7cb342,
  kangaroo: 0xc68642,
  unicorn: 0xce93d8,
  cat: 0xffa726,
  dog: 0xd7a86e,
  lion: 0xf9a825,
  koala: 0x9e9e9e,
};

/**
 * The body both figures share: legs, shoes, shirt, arms and hands (and the backpack, for the
 * child). Coordinates are those of the child's inner `body`: the head sits at (0, -4), the soles
 * at about +205.
 */
function figureBody(g, shirt, backpack) {
  g.fillStyle(0x3d6fb6, 1);
  g.fillRoundedRect(-30, 146, 22, 50, 11);
  g.fillRoundedRect(8, 146, 22, 50, 11);
  g.fillStyle(0xe2574c, 1);
  g.fillEllipse(-19, 196, 36, 18, 16);
  g.fillEllipse(21, 196, 36, 18, 16);
  if (backpack) {
    g.fillStyle(0x7a5bd0, 1);
    g.fillRoundedRect(-62, 70, 44, 74, 18);
  }
  g.fillStyle(shirt, 1);
  g.fillRoundedRect(-40, 62, 80, 98, 34);
  g.fillRoundedRect(-58, 84, 22, 62, 11);
  g.fillRoundedRect(36, 84, 22, 62, 11);
  g.fillStyle(0x000000, 0.12);
  g.fillRect(-40, 112, 80, 14);
  g.fillStyle(0xf6c9a0, 1);
  g.fillCircle(-47, 146, 12);
  g.fillCircle(47, 146, 12);
}

/** The friend is the child's figure, a little smaller. */
const FRIEND_SIZE = 0.9;
/** Where the friend's figure (in the child's body coordinates) starts: its soles stand at +54. */
const FRIEND_TOP = 54 - 202 * FRIEND_SIZE;

/** A point of the friend's figure, given in the child's body coordinates, in the friend's own. */
export function friendPoint(x, y) {
  return { x: x * FRIEND_SIZE, y: FRIEND_TOP + y * FRIEND_SIZE };
}

/**
 * The child's friend, chosen by the parents: it walks on two legs and looks like the child's
 * figure (no backpack, a shirt in its animal's colour), with its animal's face (the FRIEND_FACE
 * texture) as the head. Its frame: feet at +54, the inner `body` hops; so every scene places it alike.
 */
export function friend(scene, x, y, { animal = 'sheep', scale = 0.5, asleep = false } = {}) {
  const shirt = SHIRT[animal] ?? SHIRT.sheep;
  const ground = scene.add.graphics();
  shade(ground, 0, 54, 56, 11);
  const g = scene.add.graphics();
  figureBody(g, shirt, false);
  const parts = [g];
  if (scene.textures.exists(FRIEND_FACE)) parts.push(scene.add.image(0, -4, FRIEND_FACE).setDisplaySize(164, 164));
  else {
    const h = scene.add.graphics();
    h.fillStyle(0xffffff, 1);
    h.fillCircle(0, -4, 82);
    h.fillStyle(shirt, 1);
    h.fillCircle(0, -4, 72);
    parts.push(h);
  }
  if (asleep) {
    // Closed eyes over the picture: two lids in the shirt's colour with a dark arc.
    const lids = scene.add.graphics();
    for (const ex of [-16, 16]) {
      lids.fillStyle(shirt, 1);
      lids.fillCircle(ex, -5, 12);
      lids.lineStyle(5, 0x2a1f1b, 1);
      lids.beginPath();
      lids.arc(ex, -8, 9, 0.35, Math.PI - 0.35);
      lids.strokePath();
    }
    parts.push(lids);
  }
  const figure = scene.add.container(0, FRIEND_TOP, parts).setScale(FRIEND_SIZE);
  const body = scene.add.container(0, 0, [figure]);
  const c = scene.add.container(x, y, [ground, body]).setScale(scale);
  c.body = body;
  return c;
}

/**
 * The child's figure: a small body with a backpack, and the profile picture as its head (the
 * FACE texture; a plain friendly head when there is none). The inner `body` hops.
 */
export function child(scene, x, y, { scale = 0.46, shirt = 0xffcf40 } = {}) {
  const ground = scene.add.graphics();
  shade(ground, 0, 202, 62, 12);
  const g = scene.add.graphics();
  figureBody(g, shirt, true);
  const parts = [g];
  if (scene.textures.exists(FACE)) parts.push(scene.add.image(0, -4, FACE).setDisplaySize(164, 164));
  else {
    const h = scene.add.graphics();
    h.fillStyle(0xffffff, 1);
    h.fillCircle(0, -4, 82);
    h.fillStyle(0xf6c9a0, 1);
    h.fillCircle(0, -4, 72);
    h.fillStyle(0x3a2a22, 1);
    h.fillCircle(-26, -12, 10);
    h.fillCircle(26, -12, 10);
    h.lineStyle(6, 0x3a2a22, 1);
    h.beginPath();
    h.arc(0, 8, 26, 0.4, Math.PI - 0.4);
    h.strokePath();
    parts.push(h);
  }
  const body = scene.add.container(0, -202, parts);
  const c = scene.add.container(x, y, [ground.setY(-202), body]).setScale(scale);
  c.body = body;
  return c;
}

// ---------- signs for the child ----------

/** A warm glow that breathes: "look here". Returns the graphics; destroy it to end. */
export function glow(scene, x, y, r = 200) {
  const g = scene.add.graphics();
  for (let i = 6; i >= 1; i--) {
    g.fillStyle(0xffe476, 0.09);
    g.fillCircle(0, 0, (r * i) / 6);
  }
  g.setPosition(x, y);
  scene.tweens.add({
    targets: g,
    scale: 1.12,
    alpha: 0.75,
    duration: 900,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  return g;
}

/** Piko's hand: a white glove that points down at x, y and taps. Destroy it to end. */
export function hand(scene, x, y) {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(4, 8, 30, 12, 16);
  g.fillStyle(0xffffff, 1);
  g.fillRoundedRect(-11, -58, 22, 52, 11);
  g.fillRoundedRect(-28, -100, 56, 50, 20);
  g.fillRoundedRect(-40, -84, 18, 34, 9);
  g.fillStyle(0xff6f61, 1);
  g.fillRoundedRect(-26, -112, 52, 16, 8);
  g.lineStyle(3, 0xd9d2c5, 1);
  g.beginPath();
  g.moveTo(-4, -92);
  g.lineTo(-4, -62);
  g.moveTo(12, -92);
  g.lineTo(12, -62);
  g.strokePath();
  const c = scene.add.container(x, y - 18, [g]);
  scene.tweens.add({ targets: c, y: y - 2, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return c;
}

/** The round green "next" button with an arrow, no text. */
export function nextButton(scene, x, y) {
  // The game's "done, go on" mark (src/stages/src/stage/marks.js): a green circle with a white tick.
  const g = scene.add.graphics();
  const ok = parseInt(OK.slice(1), 16);
  const rim = parseInt(RIM.slice(1), 16);
  g.fillStyle(0x000000, 0.18);
  g.fillCircle(4, 8, 72);
  g.fillStyle(rim, 1);
  g.fillCircle(0, 0, 72);
  g.fillStyle(ok, 1);
  g.fillCircle(0, 0, 65);
  // The tick of the 100 x 100 box, drawn 1.44 times as big around the centre, with round ends and corner.
  const pts = TICK_POINTS.map(([px, py]) => [(px - 50) * 1.44, (py - 50) * 1.44]);
  g.lineStyle(19, 0xffffff, 1);
  g.beginPath();
  g.moveTo(...pts[0]);
  pts.slice(1).forEach((p) => g.lineTo(...p));
  g.strokePath();
  g.fillStyle(0xffffff, 1);
  pts.forEach((p) => g.fillCircle(...p, 9.5));
  return scene.add.container(x, y, [g]);
}
