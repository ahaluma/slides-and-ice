import { createRng } from '../core/random.js';
import { BACKGROUNDS } from './place.js';

/**
 * The land of the game, painted once onto a canvas with a brush (Canvas 2D): the ground of the
 * map, the horizon, and the hills, meadow and river of the close-ups. A canvas can do what
 * Phaser's shapes cannot: soft light, haze between the layers, thousands of blades of grass. The
 * result is one still picture, which costs a phone nothing more than any other picture.
 *
 * Nothing here can be counted, moves or carries a task's colour (docs/ux-guide.md, "Scenery").
 * No Phaser: every function gets the 2D context `c` and world coordinates.
 */

const GRASS = { light: BACKGROUNDS.meadowLight, dark: BACKGROUNDS.meadowDark };
const TAU = Math.PI * 2;
const css = (v) => (typeof v === 'string' ? v : '#' + v.toString(16).padStart(6, '0'));
const parts = (v) => {
  const n = typeof v === 'string' ? parseInt(v.slice(1), 16) : v;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** `color` mixed with `other`: t = 0 is `color`, 1 is `other`. */
const mix = (color, other, t) => {
  const b = parts(other);
  return `rgb(${parts(color).map((x, i) => Math.round(x + (b[i] - x) * t))})`;
};
const alpha = (color, a) => `rgba(${parts(color)},${a})`;

function down(c, y0, y1, ...stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) =>
    g.addColorStop(Array.isArray(s) ? s[0] : i / (stops.length - 1), Array.isArray(s) ? s[1] : s),
  );
  return g;
}

function oval(c, x, y, rx, ry, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

/** A soft pool of light or shade without an edge. */
function pool(c, x, y, rx, ry, color, a) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(0.5, alpha(color, a * 0.6));
  g.addColorStop(1, alpha(color, 0));
  c.fillStyle = g;
  c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
  c.restore();
}

/** A tuft of grass, added to the path: a few curved blades from one root. */
function blades(c, rng, x, y, size, count = 3) {
  for (let i = 0; i < count; i++) {
    const lean = (i - (count - 1) / 2) * size * 0.34 + rng.range(-1, 1) * size * 0.1;
    const high = size * rng.range(0.7, 1.1);
    c.moveTo(x + lean * 0.25, y);
    c.quadraticCurveTo(x + lean * 0.3, y - high * 0.6, x + lean, y - high);
  }
}

function tuft(c, rng, x, y, size, color, count = 3) {
  c.strokeStyle = color;
  c.beginPath();
  blades(c, rng, x, y, size, count);
  c.stroke();
}

/** `count` tufts of one colour, painted in one stroke; `place` gives [x, y, size] of each. */
function grass(c, rng, count, color, width, place) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (let i = 0; i < count; i++) blades(c, rng, ...place());
  c.stroke();
}

function line(c, points, width, color, dx = 0, dy = 0) {
  if (points.length < 2) return;
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  points.forEach((p, i) => (i ? c.lineTo(p.x + dx, p.y + dy) : c.moveTo(p.x + dx, p.y + dy)));
  c.stroke();
}

/** Turns what `paint` draws into a texture of the box { x, y, width, height }, and shows it. */
export function paintPicture(scene, key, box, depth, paint, k = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(box.width * k);
  canvas.height = Math.ceil(box.height * k);
  const c = canvas.getContext('2d');
  c.scale(k, k);
  c.translate(-box.x, -box.y);
  c.lineCap = c.lineJoin = 'round';
  paint(c);
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
  return scene.add
    .image(box.x, box.y, key)
    .setOrigin(0)
    .setScale(1 / k)
    .setDepth(depth);
}

// ---------- the map ----------

export const MEADOW_TONE = 0x92d26f; // the map's meadow in the middle of its colour run

/** Light and shade on the meadow, and its grass. `box` is the painted part of the world. */
export function meadow(c, box, seed) {
  const rng = createRng(seed);
  const spots = Math.round((box.width * box.height) / 150000);
  for (let i = 0; i < spots; i++) {
    const lit = i % 2 === 0;
    pool(
      c,
      rng.range(box.x, box.x + box.width),
      rng.range(box.y, box.y + box.height),
      rng.range(260, 520),
      rng.range(110, 210),
      lit ? 0xd6f59a : 0x46a552,
      lit ? 0.5 : 0.3,
    );
  }
  const tufts = Math.min(3200, Math.round((box.width * box.height) / 1500));
  for (const color of ['rgba(63,150,74,.24)', 'rgba(214,245,154,.45)'])
    grass(c, rng, tufts / 2, color, 2, () => [
      rng.range(box.x, box.x + box.width),
      rng.range(box.y, box.y + box.height),
      rng.range(7, 13),
    ]);
}

/** Takes away what is painted at the upper and lower edge of `box`, little by little over `by` pixels. */
export function fadeOut(c, box, by) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  const bottom = box.y + box.height;
  for (const [edge, inside] of [
    [box.y, box.y + by],
    [bottom, bottom - by],
  ]) {
    const g = c.createLinearGradient(0, edge, 0, inside);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(box.x, Math.min(edge, inside), box.width, by);
  }
  c.restore();
}

/** A sand way through dense points: a worn edge, light in the middle, grass that leans over its rim. */
export function road(c, points, width = 58) {
  if (points.length < 2) return;
  line(c, points, width + 12, 'rgba(38,100,48,.16)', 3, 8);
  line(c, points, width + 5, '#cba564', 0, 4);
  line(c, points, width, '#f0d497');
  line(c, points, width * 0.74, '#f7e2ae', 0, -2);
  line(c, points, width * 0.4, 'rgba(255,246,216,.6)', 0, -3);
}

/** A round open place where ways meet or start. */
export function plaza(c, x, y, rx = 54, ry = 42) {
  oval(c, x + 3, y + 9, rx + 5, ry + 4, 'rgba(38,100,48,.16)');
  oval(c, x, y + 4, rx + 2.5, ry + 2.5, '#cba564');
  oval(c, x, y, rx, ry, '#f0d497');
  oval(c, x, y - 2, rx * 0.82, ry * 0.78, '#f7e2ae');
  oval(c, x, y - 3, rx * 0.5, ry * 0.45, 'rgba(255,246,216,.6)');
}

/** What lies on the finished ways: grains of sand in them, and tufts along both rims. */
export function wayDetails(c, ways, seed, width = 58) {
  const rng = createRng(seed);
  for (const points of ways)
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      const q = points[i - 1];
      const d = Math.hypot(p.x - q.x, p.y - q.y) || 1;
      const side = { x: -(p.y - q.y) / d, y: (p.x - q.x) / d };
      if (rng.range(0, 1) < 0.5) {
        const o = rng.range(-0.36, 0.36) * width;
        const r = rng.range(1.2, 2.8);
        oval(c, p.x + side.x * o, p.y + side.y * o, r * 1.3, r, i % 3 ? 'rgba(190,146,80,.4)' : 'rgba(255,252,236,.9)');
      }
      if (rng.range(0, 1) < 0.34) {
        const o = (rng.range(0, 1) < 0.5 ? -1 : 1) * (width / 2 + rng.range(-1, 5));
        c.lineWidth = 2.6;
        tuft(c, rng, p.x + side.x * o, p.y + side.y * o + 5, rng.range(8, 13), i % 2 ? '#5fb457' : '#86cc62');
      }
    }
}

/** A stretch of river between two points, ending in a pond at `to`. */
export function river(c, from, to, width, seed) {
  const rng = createRng(seed);
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 6);
  const side = { x: -(to.y - from.y) / (n * 6), y: (to.x - from.x) / (n * 6) };
  const points = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const wave = Math.sin(t * Math.PI * 3) * width * 0.12 * Math.sin(t * Math.PI);
    return { x: from.x + (to.x - from.x) * t + side.x * wave, y: from.y + (to.y - from.y) * t + side.y * wave };
  });
  const water = (grow, color, dy = 0) => {
    line(c, points, width + grow, color, 0, dy);
    oval(c, to.x, to.y + dy, width * 0.875 + grow / 2, width * 0.575 + grow / 2, color);
  };
  water(34, 'rgba(38,100,48,.14)', 4);
  water(24, '#d9bf82');
  water(18, '#f1dfae', -2);
  water(2, '#3f9fd8');
  water(-4, '#6cc8f3', 3);
  water(-width * 0.34, '#55b6ec', 3);
  water(-width * 0.62, '#469fe0', 3);
  // Light on the water: thin lens shapes, close together.
  const glint = (x, y, w, a) => oval(c, x, y, w, 1.8, `rgba(255,255,255,${a})`);
  for (let i = 3; i < points.length - 3; i++)
    if (rng.range(0, 1) < 0.6)
      glint(points[i].x + rng.range(-0.34, 0.34) * width, points[i].y, rng.range(5, 15), rng.range(0.3, 0.75));
  for (let i = 0; i < 14; i++)
    glint(to.x + rng.range(-0.6, 0.6) * width, to.y + rng.range(-0.34, 0.4) * width, rng.range(6, 16), 0.5);
  // Water lilies in the pond, and reeds on its shore.
  for (const [dx, dy, r] of [
    [0.42, -0.06, 14],
    [0.27, 0.14, 10],
  ]) {
    const x = to.x + dx * width;
    const y = to.y + dy * width;
    oval(c, x + 1, y + 3, r, r * 0.62, 'rgba(20,80,130,.3)');
    c.fillStyle = '#62b95f';
    c.beginPath();
    c.moveTo(x, y);
    c.ellipse(x, y, r, r * 0.62, 0, 0.35, TAU - 0.25);
    c.fill();
  }
  const [fx, fy] = [to.x + 0.42 * width - 2, to.y - 0.06 * width - 3];
  for (let k = 0; k < 5; k++) oval(c, fx + 5 * Math.cos(k * 1.256), fy + 3 * Math.sin(k * 1.256), 4, 3, '#ffc4dc');
  oval(c, fx, fy, 2.6, 2, '#fff3c4');
  c.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.62 + (i / 9) * 0.5);
    const x = to.x + Math.cos(a) * (width * 0.92);
    const y = to.y + Math.sin(a) * (width * 0.62);
    tuft(c, rng, x, y + 6, rng.range(20, 32), i % 2 ? '#4aa257' : '#7cc562', 3);
  }
}

/** The ground colours of the animal corners: soft and muted, never one of the task colours. */
export const CORNER_GROUND = {
  orchard: [0xc9efa0, 0xe0f7bd],
  ice: [0xe3f1f9, 0xffffff],
  dino: [0x7cc47f, 0x9ad899],
  outback: [0xefd3a2, 0xf9e6c2],
  mountain: [0xd3d0df, 0xe9e6f1],
};

/** The ground of an animal corner (core/corners.js): it melts into the meadow all around. */
export function cornerGround(c, kind, x, y, rx, ry) {
  const [outer, inner] = CORNER_GROUND[kind];
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(-rx * 0.1, -rx * 0.1, 0, 0, 0, rx);
  g.addColorStop(0, css(inner));
  g.addColorStop(0.45, mix(inner, outer, 0.5));
  g.addColorStop(0.74, alpha(outer, 0.92));
  g.addColorStop(1, alpha(outer, 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, rx, 0, TAU);
  c.fill();
  c.restore();
  if (kind === 'ice') {
    // A frozen pond.
    oval(c, x + 110, y + 122, 126, 49, '#c9dfec');
    oval(c, x + 108, y + 119, 118, 43, '#b7d9ec');
    oval(c, x + 100, y + 114, 100, 33, '#d3eaf6');
    oval(c, x + 66, y + 104, 38, 6, 'rgba(255,255,255,.9)');
    oval(c, x + 140, y + 128, 26, 4, 'rgba(255,255,255,.7)');
  }
  if (kind === 'outback')
    for (const [dx, dy, w] of [
      [-60, 60, 150],
      [120, 20, 110],
      [10, -70, 130],
    ]) {
      oval(c, x + dx, y + dy, w / 2, w * 0.1, 'rgba(218,176,116,.55)');
      oval(c, x + dx - 6, y + dy - 4, w * 0.44, w * 0.07, 'rgba(255,240,210,.7)');
    }
}

/** A flower on the map, seen from above. */
export function flower(c, x, y, color, r = 4) {
  oval(c, x + 1.5, y + 4, r * 2, r * 1.3, 'rgba(29,90,42,.18)');
  for (let k = 0; k < 5; k++)
    oval(c, x + r * 1.2 * Math.cos(k * 1.256), y + r * 1.2 * Math.sin(k * 1.256), r, r, css(color));
  oval(c, x, y, r * 0.75, r * 0.75, '#ffc04a');
}

// ---------- hills ----------

/** The line of a range of hills: waves [[length, height, shift], ...] around `y`. */
const range = (y, waves) => (x) => y + waves.reduce((s, [len, h, at]) => s - h * Math.cos(((x - at) / len) * TAU), 0);

/** One layer of land under the line `top`, lit along its crest and hazy at its foot. */
function layer(c, box, top, color, { rim = 0.4, haze = 0.3, deep = 110, foot = 0xffffff } = {}) {
  const y0 = Math.min(...Array.from({ length: 60 }, (_, i) => top(box.x + (i / 59) * box.width)));
  c.beginPath();
  c.moveTo(box.x, box.y + box.height);
  for (let x = box.x; x <= box.x + box.width; x += 8) c.lineTo(x, top(x));
  c.lineTo(box.x + box.width, box.y + box.height);
  c.closePath();
  c.fillStyle = down(c, y0, y0 + deep, mix(color, 0xffffff, rim), css(color), mix(color, foot, haze));
  c.fill();
}

/** Woods far away along a crest: one soft line of crowns that run together, so none can be counted. */
function woods(c, rng, top, from, to, r, color) {
  c.fillStyle = css(color);
  for (let x = from; x < to; x += r * 0.55) {
    // The wood is low at both ends.
    const t = Math.sin(((x - from) / (to - from)) * Math.PI);
    const s = r * (0.12 + 0.88 * Math.sqrt(t)) * rng.range(0.75, 1.1);
    c.beginPath();
    c.ellipse(x, top(x) - s * 0.4, s, s * 1.05, 0, 0, TAU);
    c.fill();
  }
}

/** How far the painted land of a close-up reaches: wider than any screen, and below the stage. */
export const LAND = { x: -640, width: 2560, back: 330, mid: 430, ground: 526, low: 920 };

const FAR = range(446, [
  [2048, 30, 160],
  [690, 5, 120],
]);
const NEAR_HILL = range(484, [
  [1010, 12, 250],
  [430, 4, 60],
]);
const LAST_HILL = range(520, [
  [1300, 12, 900],
  [510, 4, 200],
]);

/** The far layer of a close-up: blue mountains in the haze, and the far hill in front of them. */
export function farLand(c, hill) {
  const box = { x: LAND.x, y: LAND.back, width: LAND.width, height: 270 };
  const rng = createRng(7);
  const ridge = range(404, [
    [1180, 26, 900],
    [470, 15, 560],
    [213, 5, 40],
  ]);
  layer(c, box, ridge, mix2(hill, 0x9cc8ea, 0.62), { rim: 0.12, haze: 0.75, deep: 95 });
  layer(c, box, FAR, hill, { rim: 0.32, haze: 0.45 });
  woods(c, rng, FAR, 560, 860, 11, mix2(hill, 0x5fa884, 0.34));
  woods(c, rng, FAR, 1180, 1420, 12, mix2(hill, 0x5fa884, 0.34));
  woods(c, rng, FAR, -520, -260, 12, mix2(hill, 0x5fa884, 0.34));
}

/** As `mix`, but gives a number again, for a colour that is mixed further. */
function mix2(a, b, t) {
  const [x, y] = [parts(a), parts(b)];
  return x.reduce((n, v, i) => (n << 8) | Math.round(v + (y[i] - v) * t), 0);
}

/** The middle layer: two rolls of meadow with sunny slopes. `mid` holds their colours. */
export function midLand(c, mid) {
  const box = { x: LAND.x, y: LAND.mid, width: LAND.width, height: LAND.low - LAND.mid };
  const rng = createRng(11);
  woods(c, rng, NEAR_HILL, 640, 1010, 14, mix2(mid[0], 0x3f9a63, 0.42));
  woods(c, rng, NEAR_HILL, -420, -120, 15, mix2(mid[0], 0x3f9a63, 0.42));
  layer(c, box, NEAR_HILL, mid[0], { rim: 0.42, haze: 0.16, deep: 80 });
  layer(c, box, LAST_HILL, mid[1], { rim: 0.36, haze: 0.6, deep: 260, foot: GRASS.dark });
}

/** The horizon of the map in its own strip, `width` wide around 0: solid down to `line`, gone at `height`. */
export function horizonLand(c, width, line, height) {
  const box = { x: -width / 2, y: 0, width, height };
  const rng = createRng(5);
  const ridge = range(line - 38, [
    [640, 10, 90],
    [270, 6, 210],
    [118, 2.5, 20],
  ]);
  const far = range(line - 27, [
    [760, 6, -240],
    [310, 3, 90],
  ]);
  const near = range(line - 16, [
    [900, 4, 330],
    [350, 2.5, 10],
  ]);
  layer(c, box, ridge, 0xa9d3ea, { rim: 0.15, haze: 0.7, deep: 44 });
  layer(c, box, far, 0xb9e2bf, { rim: 0.35, haze: 0.35, deep: 34 });
  for (let x = -width / 2; x < width / 2; x += 520) woods(c, rng, far, x + 60, x + 330, 5, 0x9ccfa8);
  layer(c, box, near, MEADOW_TONE, { rim: 0.42, haze: 0, deep: 26 });
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = down(c, line, height, 'rgba(0,0,0,0)', 'rgba(0,0,0,1)');
  c.fillRect(box.x, line, width, height - line);
  c.globalCompositeOperation = 'source-over';
}

// ---------- the ground of a close-up ----------

/** The meadow in front: its rim of blades before the hills, light and shade, tufts. */
function frontMeadow(c, rng, bottom) {
  const { x, width } = LAND;
  const top = 540;
  c.lineWidth = 3;
  for (let i = x; i < x + width; i += 7) tuft(c, rng, i, top + 6, rng.range(6, 13), i % 2 ? '#8fd669' : '#7fca5c', 2);
  c.fillStyle = down(c, top, LAND.low, [0, '#93da6b'], [0.3, css(GRASS.light)], [1, css(GRASS.dark)]);
  c.fillRect(x, top, width, bottom - top);
  for (let i = 0; i < 16; i++)
    pool(
      c,
      x + (i + rng.range(0, 1)) * (width / 16),
      rng.range(top + 30, bottom - 10),
      rng.range(110, 220),
      rng.range(14, 26),
      i % 2 ? 0xd3f59b : 0x3f9d4b,
      i % 2 ? 0.55 : 0.3,
    );
}

const tufts = (c, rng, n, y0, y1, size) => {
  for (const color of ['rgba(58,146,70,.38)', 'rgba(200,240,140,.6)'])
    grass(c, rng, n / 2, color, 2.4, () => [
      rng.range(LAND.x, LAND.x + LAND.width),
      rng.range(y0, y1),
      rng.range(0.7, 1.2) * size,
    ]);
};

/** The sandy way from `from` to `to`, its top edge at `y`. */
function sand(c, rng, from, to, y, height) {
  const radius = Math.min(height / 2, 24);
  const slab = (dx, dy, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(from + dx, y + dy, to - from - 2 * dx, height, radius);
    c.fill();
  };
  slab(-4, 5, 'rgba(40,104,50,.2)');
  slab(0, 3, '#d3ab69');
  c.save();
  c.beginPath();
  c.roundRect(from, y, to - from, height, radius);
  c.clip();
  c.fillStyle = down(c, y, y + height, '#fbebc2', '#f2d7a0', '#eaca8c');
  c.fillRect(from, y, to - from, height);
  for (let i = 0; i < (to - from) / 9; i++) {
    const r = rng.range(1, 2.4);
    oval(
      c,
      rng.range(from, to),
      rng.range(y + 5, y + height - 4),
      r * 1.6,
      r,
      i % 3 ? 'rgba(184,140,78,.32)' : 'rgba(255,253,240,.85)',
    );
  }
  c.restore();
}

/** Grass that leans over the edge of a way or a bank. */
function fringe(c, rng, from, to, y, size) {
  c.lineWidth = 3;
  for (let x = from; x < to; x += rng.range(6, 17))
    tuft(c, rng, x, y, rng.range(0.6, 1.1) * size, ['#6cbf57', '#58b050', '#8bd264'][Math.floor(rng.range(0, 3))], 3);
}

/** The meadow before an automat or the shop, with the way from the left edge to `to`. */
export function meadowGround(c, to, { y, height }) {
  const rng = createRng(23);
  frontMeadow(c, rng, LAND.low);
  tufts(c, rng, 260, 560, y - 6, 9);
  tufts(c, rng, 420, y + height + 14, LAND.low, 14);
  sand(c, rng, LAND.x - 60, to, y, height);
  fringe(c, rng, LAND.x, Math.min(to - 14, LAND.x + LAND.width), y + height + 6, 12);
}

/** Water between `left` and `right`, its surface at `y`: light on top, deep blue below. */
function water(c, rng, left, right, y) {
  c.fillStyle = down(c, y, y + 260, [0, '#9be2fb'], [0.24, '#63c0f2'], [1, '#2f8fe0']);
  c.fillRect(left, y, right - left, LAND.low - y);
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.fillRect(left, y, right - left, 3);
  for (let i = 0; i < (right - left) / 7; i++) {
    const at = y + 9 + rng.range(0, 1) ** 1.4 * 130;
    const w = rng.range(8, 26) * (1 + (at - y) / 160);
    oval(c, rng.range(left, right), at, w, 1.7, `rgba(255,255,255,${rng.range(0.14, 0.5)})`);
  }
}

/** A bank from `from` to `to` with its grass at `y`: earth under it, and blades over its edge. */
function bank(c, rng, from, to, y) {
  c.save();
  c.beginPath();
  c.roundRect(from, y, to - from, LAND.low - y + 40, 16);
  c.clip();
  c.fillStyle = down(c, y + 20, y + 270, '#c89159', '#a87343', '#8a5a2f');
  c.fillRect(from, y, to - from, LAND.low - y);
  // Layers in the earth.
  for (let k = 0; k < 4; k++) {
    const at = y + 58 + k * 34;
    c.strokeStyle = k % 2 ? 'rgba(255,224,170,.16)' : 'rgba(84,48,20,.16)';
    c.lineWidth = 6;
    c.beginPath();
    for (let x = from; x <= to; x += 24) c.lineTo(x, at + Math.sin(x / 70 + k * 2) * 6);
    c.stroke();
  }
  c.fillStyle = 'rgba(70,40,18,.2)';
  c.fillRect(from, y + 28, to - from, 9);
  c.fillStyle = down(c, y, y + 32, '#7fce5e', '#5fb552', '#4a9f49');
  c.fillRect(from, y, to - from, 30);
  // The turf hangs over the earth in short points.
  c.fillStyle = '#4a9f49';
  for (let x = from; x < to; x += 11) {
    const h = rng.range(5, 14);
    c.beginPath();
    c.moveTo(x - 1, y + 29);
    c.quadraticCurveTo(x + 5, y + 31 + h * 1.6, x + 12, y + 29);
    c.fill();
  }
  c.restore();
}

/** The meadow with a river across it, between the banks `left` and `right`; the way leads to its bridge. */
export function riverGround(c, { left, right }, ground) {
  const rng = createRng(29);
  const top = ground - 12;
  const end = LAND.x + LAND.width;
  frontMeadow(c, rng, top + 30);
  tufts(c, rng, 260, 560, top - 8, 9);
  water(c, rng, left - 30, right + 30, top + 10);
  bank(c, rng, LAND.x - 60, left + 8, top);
  bank(c, rng, right - 8, end + 60, top);
  sand(c, rng, LAND.x - 60, left - 22, ground - 22, 40);
  sand(c, rng, right + 22, right + 172, ground - 22, 40);
}

/** The gorge of the slope: the near bank at `near`, the far bank at `beyond`, the river between them. */
export function gorgeGround(c, { edge, far, near, beyond, surface }) {
  const rng = createRng(31);
  water(c, rng, edge - 20, far + 20, surface);
  bank(c, rng, LAND.x - 60, edge, near);
  bank(c, rng, far, LAND.x + LAND.width + 60, beyond);
}
