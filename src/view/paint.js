import { OK, RIM, TICK_POINTS } from '../stages/src/stage/marks.js';
import { FACE, FRIEND_FACE } from './face.js';
import { FIGURE, figureTexture } from './figureart.js';
import { FINE } from './svg.js';
import { NATURE, natureKey } from './natureart.js';
import { tentKey, VILLAGE, villageKey, villageDoorKey } from './placesart.js';

/**
 * The look of the game world, drawn in code: round shapes, strong colours, soft shadows.
 * Every function draws one thing around 0, 0 (its foot point) and returns a container, so a
 * scene only places things. Nothing here knows about rounds or tasks.
 */
export const C = {
  trunk: 0xa8703f,
  wood: 0xc98a4c,
  woodLight: 0xe7b077,
  woodDark: 0x8a5a2f,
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

/** A soft shadow on the ground, darker in its middle. */
function shade(g, x, y, rx, ry, alpha = 0.22) {
  g.fillStyle(C.shadow, alpha * 0.55);
  g.fillEllipse(x, y, rx * 2, ry * 2, 32);
  g.fillEllipse(x, y, rx * 1.5, ry * 1.4, 32);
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

/** A picture of view/natureart.js, standing with its foot at x, y. */
function nature(scene, name, x, y, s) {
  const [left, top, width, height] = NATURE[name].box;
  return scene.add
    .image(x, y, natureKey(name))
    .setOrigin(-left / width, -top / height)
    .setScale(s / FINE);
}

export const tree = (scene, x, y, s = 1) => nature(scene, 'tree', x, y, s);
export const slender = (scene, x, y, s = 1) => nature(scene, 'slender', x, y, s);
export const blossom = (scene, x, y, s = 1) => nature(scene, 'blossom', x, y, s);
export const pine = (scene, x, y, s = 1) => nature(scene, 'pine', x, y, s);
export const bush = (scene, x, y, s = 1) => nature(scene, 'bush', x, y, s);
export const cloud = (scene, x, y, s = 1) => nature(scene, 'cloud', x, y, s);
export const wisp = (scene, x, y, s = 1) => nature(scene, 'wisp', x, y, s);
export const sun = (scene, x, y, s = 1) => nature(scene, 'sun', x, y, s);

// ---------- places ----------

/**
 * A village as it shows on the map: a hedge ring with a little house and the slide tower, and
 * in front the door with its lamp. `setOpen(true)` opens the door and turns the lamp green.
 */
export function village(scene, x, y, { open = false, look = 0 } = {}) {
  const part = (key, [left, top, width, height]) =>
    scene.add
      .image(0, 0, key)
      .setOrigin(-left / width, -top / height)
      .setScale(1 / FINE);
  const door = part(villageDoorKey(open), VILLAGE.door);
  const c = scene.add.container(x, y, [part(villageKey(look), VILLAGE.box), door]);
  c.isOpen = open;
  c.setOpen = (isOpen) => {
    door.setTexture(villageDoorKey(isOpen));
    c.isOpen = isOpen;
  };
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

/**
 * The playground, a dead end off the start: a striped tent with a pennant, and in front of it a
 * round card and a square card with shapes, so it looks like a place for games, not for a task.
 * It has no door and no lamp: it is open until the child has played its games of the round, then
 * `setOpen(false)` shuts the cloth and puts the cards away.
 */
export function playground(scene, x, y) {
  const [left, top, width, height] = VILLAGE.tent;
  const tent = scene.add
    .image(x, y, tentKey(true))
    .setOrigin(-left / width, -top / height)
    .setScale(1 / FINE);
  tent.setOpen = (open) => tent.setTexture(tentKey(open));
  return tent;
}

/** The signpost where the round starts; `down`: the way leads down the screen, not to the right. */
export function signpost(scene, x, y, { down = false } = {}) {
  const g = scene.add.graphics();
  shade(g, 4, 34, 26, 7);
  g.fillStyle(C.trunk, 1);
  g.fillRoundedRect(-5, -40, 10, 74, 5);
  if (down) {
    g.fillStyle(0xb9783f, 1);
    g.fillRoundedRect(-22, -78, 44, 44, 6);
    g.fillStyle(C.cream, 1);
    g.fillRoundedRect(-18, -74, 36, 36, 4);
    g.lineStyle(5, 0xff6f61, 1);
    g.beginPath();
    g.moveTo(0, -69);
    g.lineTo(0, -44);
    g.moveTo(-9, -53);
    g.lineTo(0, -44);
    g.lineTo(9, -53);
    g.strokePath();
    return scene.add.container(x, y, [g]);
  }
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

/** The body both figures share (view/figureart.js), in the coordinates of the child's inner `body`. */
const figureBody = (scene, shirt, backpack) =>
  scene.add
    .image(FIGURE.x, FIGURE.y, figureTexture(scene.textures, shirt, backpack))
    .setOrigin(0)
    .setScale(1 / FIGURE.fine);

/** Where the big round eyes of these two lie (ui/avatars.js), so that sleeping lids cover them whole. */
const LIDS = {
  sheep: { dx: 13, y: 2.5, r: 11.5, color: 0x4e4a47 },
  dino: { dx: 20, y: -7, r: 14.5, color: 0x66bb6a },
};

/** The soles of both figures: this far below the middle of the head. They stand on the figure's point. */
const SOLES = 202;
/** The size of both figures where a scene sets none (the map): the friend is just as big as the child. */
const FIGURE_SCALE = 0.46;

/** A point of the friend's figure, given in the child's body coordinates, in the friend's own. */
export const friendPoint = (x, y) => ({ x, y: y - SOLES });

/**
 * The child's friend, chosen by the parents: it walks on two legs and looks like the child's
 * figure and is exactly as big (no backpack, a shirt in its animal's colour), with its animal's face
 * (the FRIEND_FACE texture) as the head. It stands on x, y like the child; the inner `body` hops.
 * Unlike the child's, its `body` rests at y 0.
 */
export function friend(scene, x, y, { animal = 'sheep', scale = FIGURE_SCALE, asleep = false } = {}) {
  const shirt = SHIRT[animal] ?? SHIRT.sheep;
  const ground = scene.add.graphics();
  shade(ground, 0, 0, 62, 12);
  const parts = [figureBody(scene, shirt, false)];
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
    // Closed eyes over the picture: two lids in the fur's colour, each with a dark arc.
    const { dx, y: ey, r, color } = LIDS[animal] ?? { dx: 16, y: -5, r: 12, color: shirt };
    const lids = scene.add.graphics();
    for (const ex of [-dx, dx]) {
      lids.fillStyle(color, 1);
      lids.fillCircle(ex, ey, r);
      lids.lineStyle(5, animal === 'sheep' ? 0xf1ebe0 : 0x2a1f1b, 1);
      lids.beginPath();
      lids.arc(ex, ey - 3, 9, 0.35, Math.PI - 0.35);
      lids.strokePath();
    }
    parts.push(lids);
  }
  const figure = scene.add.container(0, -SOLES, parts);
  const body = scene.add.container(0, 0, [figure]);
  const c = scene.add.container(x, y, [ground, body]).setScale(scale);
  c.body = body;
  return c;
}

/**
 * The child's figure: a small body with a backpack, and the profile picture as its head (the
 * FACE texture; a plain friendly head when there is none). The inner `body` hops.
 */
export function child(scene, x, y, { scale = FIGURE_SCALE, shirt = 0xffcf40 } = {}) {
  const ground = scene.add.graphics();
  shade(ground, 0, SOLES, 62, 12);
  const parts = [figureBody(scene, shirt, true)];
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
  const body = scene.add.container(0, -SOLES, parts);
  const c = scene.add.container(x, y, [ground.setY(-SOLES), body]).setScale(scale);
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
export function hand(scene, x, y, { edge = null } = {}) {
  const g = scene.add.graphics();
  if (edge !== null) {
    // On a light table: a dark rim, or the white glove would not show.
    g.fillStyle(edge, 1);
    g.fillRoundedRect(-15, -62, 30, 60, 15);
    g.fillRoundedRect(-32, -116, 64, 70, 22);
    g.fillRoundedRect(-44, -88, 26, 42, 13);
  }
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
