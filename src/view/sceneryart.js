import { svg } from './svg.js';

/**
 * The scenery of the animal corners (core/corners.js): each corner's landmark and its animal
 * family, and the rainbow over the ice-cream shop. Everything is drawn here as SVG and only
 * placed by the scenes.
 *
 * Scenery is never a piece of a task, so it keeps away from the four task colours (red, dark
 * blue, yellow, turquoise; docs/ux-guide.md): soft, muted tones only, and a pastel rainbow.
 */

/** Sizes of the pictures in world pixels; every picture stands on the middle of its bottom edge. */
export const SCENERY = {
  rainbow: { width: 640, height: 330 },
  appletree: { width: 260, height: 300 },
  fence: { width: 150, height: 60 },
  hen: { width: 76, height: 72 },
  igloo: { width: 200, height: 124 },
  icerock: { width: 120, height: 92 },
  penguin: { width: 80, height: 112 },
  chick: { width: 58, height: 72 },
  dino: { width: 330, height: 262 },
  dinobaby: { width: 150, height: 120 },
  nest: { width: 110, height: 62 },
  fern: { width: 96, height: 72 },
  eucalyptus: { width: 230, height: 300 },
  rock: { width: 124, height: 82 },
  kangaroo: { width: 176, height: 206 },
  peak: { width: 320, height: 236 },
  rhodo: { width: 104, height: 74 },
  yak: { width: 196, height: 150 },
};

/** The texture key of a picture, and of its pale shape for the far layer of a close-up. */
export const sceneryKey = (name) => `sc-${name}`;
export const farKey = (name) => `sc-${name}-far`;

/** The pictures that also stand far away in a close-up, as one pale shape without a face. */
export const FAR = [
  'appletree',
  'igloo',
  'penguin',
  'chick',
  'dino',
  'dinobaby',
  'eucalyptus',
  'kangaroo',
  'yak',
  'hen',
];

/** The six bands of the rainbow, from the outside in: pastel, so none is a task colour. */
export const RAINBOW = ['#f7a3a8', '#fbc79a', '#fbeeaa', '#bfe6ae', '#a9d6f2', '#cbb9ee'];

const INK = '#4a3b36';
const shadow = (cx, cy, rx, ry = rx * 0.22) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#1d5a2a" opacity=".2" data-shadow="1"/>`;
const eye = (x, y, r = 3.4) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" data-face="1"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.35}" fill="#ffffff" data-face="1"/>`;

function rainbow() {
  const { width, height } = SCENERY.rainbow;
  const cx = width / 2;
  const base = height - 10;
  const band = 14;
  let s = `<defs><linearGradient id="rbfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".58" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="rbmask"><rect width="${width}" height="${height}" fill="url(#rbfade)"/></mask></defs><g mask="url(#rbmask)" opacity=".9">`;
  RAINBOW.forEach((c, i) => {
    const r = 300 - band / 2 - i * band;
    s += `<path d="M${cx - r} ${base} A${r} ${r} 0 0 1 ${cx + r} ${base}" fill="none" stroke="${c}" stroke-width="${band + 0.6}"/>`;
  });
  return svg(width, height, s + '</g>');
}

function appletree() {
  const { width: w, height: h } = SCENERY.appletree;
  let s = shadow(w / 2 + 8, h - 12, 92);
  s += `<path d="M${w / 2 - 16} ${h - 10} C${w / 2 - 10} ${h - 70} ${w / 2 - 12} ${h - 110} ${w / 2 - 20} ${h - 150} H${w / 2 + 20} C${w / 2 + 12} ${h - 110} ${w / 2 + 10} ${h - 70} ${w / 2 + 18} ${h - 10}Z" fill="#a8703f"/>`;
  for (const [x, y, r, c] of [
    [130, 108, 86, '#5fb863'],
    [70, 140, 54, '#5fb863'],
    [192, 140, 56, '#5fb863'],
    [160, 118, 62, '#4ea556'],
    [104, 76, 34, '#8fdc79'],
  ])
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${c === '#4ea556' ? ' opacity=".6"' : c === '#8fdc79' ? ' opacity=".55"' : ''}/>`;
  for (const [x, y] of [
    [64, 132],
    [98, 168],
    [112, 104],
    [146, 150],
    [150, 62],
    [186, 108],
    [204, 160],
    [78, 88],
    [176, 176],
  ])
    s += `<circle cx="${x}" cy="${y}" r="10" fill="#e4695f" data-detail="1"/><circle cx="${x - 3}" cy="${y - 3}" r="3" fill="#f6b3a8" data-detail="1"/>`;
  return svg(w, h, s);
}

function fence() {
  const { width: w, height: h } = SCENERY.fence;
  let s = '';
  for (const y of [20, 38]) s += `<rect x="4" y="${y}" width="${w - 8}" height="9" rx="4" fill="#d9a56a"/>`;
  for (let x = 14; x < w; x += 40)
    s += `<rect x="${x - 6}" y="6" width="12" height="${h - 10}" rx="5" fill="#c98a4c"/>`;
  return svg(w, h, s);
}

function hen() {
  const { width: w, height: h } = SCENERY.hen;
  let s = shadow(36, h - 5, 26);
  s += `<path d="M30 ${h - 6} v-14 M42 ${h - 6} v-14" stroke="#e0a04a" stroke-width="4" stroke-linecap="round"/>`;
  s += `<path d="M8 30 Q2 14 16 18 Q14 8 26 16 L30 40Z" fill="#f1e2c6"/>`;
  s += `<ellipse cx="34" cy="40" rx="25" ry="19" fill="#fff4e0"/><ellipse cx="30" cy="42" rx="13" ry="9" fill="#f1e2c6"/>`;
  s += `<circle cx="55" cy="24" r="13" fill="#fff4e0"/>`;
  s += `<path d="M48 13 q3 -9 8 -2 q4 -7 7 2Z" fill="#e8847a" data-detail="1"/><path d="M67 24 l8 4 l-9 4Z" fill="#f2b24a" data-detail="1"/><circle cx="62" cy="33" r="3.5" fill="#e8847a" data-detail="1"/>`;
  return svg(w, h, s + eye(58, 22, 2.6));
}

function igloo() {
  const { width: w, height: h } = SCENERY.igloo;
  const b = h - 8;
  let s = shadow(w / 2, b, 96, 12);
  s += `<path d="M14 ${b} A86 92 0 0 1 186 ${b}Z" fill="#f4fbff" stroke="#c9dff0" stroke-width="3"/>`;
  s += `<path d="M24 ${b - 34} H176 M44 ${b - 64} H156 M70 ${b} v-34 M126 ${b} v-34 M100 ${b - 34} v-30 M150 ${b - 34} v-26 M52 ${b - 34} v-26 M100 ${b - 64} v-22" stroke="#c9dff0" stroke-width="3" fill="none" data-detail="1"/>`;
  s += `<path d="M78 ${b} v-26 a22 24 0 0 1 44 0 v26Z" fill="#7f97aa" data-detail="1"/><path d="M72 ${b} v-28 a28 30 0 0 1 56 0 v28" fill="none" stroke="#e3f0f9" stroke-width="8"/>`;
  return svg(w, h, s);
}

function icerock() {
  const { width: w, height: h } = SCENERY.icerock;
  let s = shadow(w / 2, h - 6, 52, 9);
  s += `<path d="M10 ${h - 8} L26 34 L46 16 L62 40 L80 26 L108 ${h - 8}Z" fill="#dfeffa" stroke="#dfeffa" stroke-width="8" stroke-linejoin="round"/>`;
  s += `<path d="M46 16 L62 40 L56 ${h - 8} L34 ${h - 8}Z" fill="#c4dcee" stroke="#c4dcee" stroke-width="4" stroke-linejoin="round" data-detail="1"/>`;
  return svg(w, h, s);
}

function penguinBody(cx, base, k) {
  let s = `<ellipse cx="${cx - 12 * k}" cy="${base - 3 * k}" rx="${11 * k}" ry="${5 * k}" fill="#f2b24a" data-detail="1"/><ellipse cx="${cx + 12 * k}" cy="${base - 3 * k}" rx="${11 * k}" ry="${5 * k}" fill="#f2b24a" data-detail="1"/>`;
  s += `<ellipse cx="${cx}" cy="${base - 48 * k}" rx="${30 * k}" ry="${46 * k}" fill="#46586a"/>`;
  s += `<ellipse cx="${cx - 30 * k}" cy="${base - 44 * k}" rx="${8 * k}" ry="${22 * k}" fill="#46586a" transform="rotate(14 ${cx - 30 * k} ${base - 44 * k})"/><ellipse cx="${cx + 30 * k}" cy="${base - 44 * k}" rx="${8 * k}" ry="${22 * k}" fill="#46586a" transform="rotate(-14 ${cx + 30 * k} ${base - 44 * k})"/>`;
  s += `<ellipse cx="${cx}" cy="${base - 38 * k}" rx="${21 * k}" ry="${33 * k}" fill="#fbfdff" data-detail="1"/>`;
  s += `<circle cx="${cx - 9 * k}" cy="${base - 72 * k}" r="${10 * k}" fill="#fbfdff" data-detail="1"/><circle cx="${cx + 9 * k}" cy="${base - 72 * k}" r="${10 * k}" fill="#fbfdff" data-detail="1"/>`;
  s += `<path d="M${cx - 7 * k} ${base - 64 * k} h${14 * k} l${-7 * k} ${9 * k}Z" fill="#f2b24a" data-detail="1"/>`;
  return s + eye(cx - 9 * k, base - 72 * k, 3 * k) + eye(cx + 9 * k, base - 72 * k, 3 * k);
}

function penguin() {
  const { width: w, height: h } = SCENERY.penguin;
  return svg(w, h, shadow(w / 2, h - 5, 30) + penguinBody(w / 2, h - 6, 1));
}

function chick() {
  const { width: w, height: h } = SCENERY.chick;
  const cx = w / 2;
  const b = h - 6;
  let s = shadow(cx, h - 4, 20);
  s += `<ellipse cx="${cx - 8}" cy="${b - 2}" rx="7" ry="3.5" fill="#8d99a6" data-detail="1"/><ellipse cx="${cx + 8}" cy="${b - 2}" rx="7" ry="3.5" fill="#8d99a6" data-detail="1"/>`;
  s += `<ellipse cx="${cx}" cy="${b - 24}" rx="21" ry="25" fill="#c3ccd6"/><circle cx="${cx}" cy="${b - 46}" r="17" fill="#46586a"/>`;
  s += `<ellipse cx="${cx}" cy="${b - 43}" rx="13" ry="11" fill="#fbfdff" data-detail="1"/><path d="M${cx - 4} ${b - 40} h8 l-4 5Z" fill="#6b7885" data-detail="1"/>`;
  return svg(w, h, s + eye(cx - 6, b - 45, 2.4) + eye(cx + 6, b - 45, 2.4));
}

/** A long-neck plant eater looking right: round, soft eyes, a small smile, no teeth. */
function dinoBody() {
  const fur = '#b7a0dc';
  const dark = '#9f86cb';
  let s = `<path d="M70 176 C30 176 14 206 6 232 C40 226 70 214 96 204Z" fill="${fur}"/>`;
  for (const x of [84, 172]) s += `<rect x="${x}" y="186" width="30" height="62" rx="14" fill="${dark}"/>`;
  s += `<ellipse cx="140" cy="172" rx="88" ry="54" fill="${fur}"/>`;
  s += `<path d="M196 150 C226 128 246 96 262 56" fill="none" stroke="${fur}" stroke-width="38" stroke-linecap="round"/>`;
  for (const x of [112, 198]) s += `<rect x="${x}" y="190" width="30" height="62" rx="14" fill="${fur}"/>`;
  s += `<ellipse cx="146" cy="194" rx="56" ry="24" fill="#e6dcf5" data-detail="1"/>`;
  s += `<ellipse cx="280" cy="44" rx="34" ry="24" fill="${fur}"/>`;
  for (const [x, y, r] of [
    [104, 140, 9],
    [136, 130, 7],
    [168, 142, 8],
    [226, 118, 6],
    [244, 92, 5],
  ])
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${dark}" data-detail="1"/>`;
  s += `<path d="M286 54 q10 6 20 -2" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" data-face="1"/><circle cx="270" cy="52" r="6" fill="#f2a9a0" opacity=".7" data-face="1"/><circle cx="304" cy="38" r="2" fill="${dark}" data-face="1"/>`;
  return s + eye(282, 36, 4.2);
}

function dino() {
  const { width: w, height: h } = SCENERY.dino;
  return svg(w, h, shadow(150, h - 12, 120, 14) + dinoBody());
}

function dinobaby() {
  const { width: w, height: h } = SCENERY.dinobaby;
  return svg(w, h, shadow(70, h - 6, 54, 7) + `<g transform="scale(.45)">${dinoBody()}</g>`);
}

function nest() {
  const { width: w, height: h } = SCENERY.nest;
  let s = shadow(w / 2, h - 6, 50, 8);
  for (const x of [38, 56, 73]) s += `<ellipse cx="${x}" cy="${x === 56 ? 22 : 27}" rx="11" ry="14" fill="#f6efdf"/>`;
  s += `<path d="M10 30 Q${w / 2} 50 ${w - 10} 30 Q${w - 8} 56 ${w / 2} 56 Q8 56 10 30Z" fill="#b98a55"/><path d="M18 40 Q${w / 2} 54 ${w - 18} 40" fill="none" stroke="#9c7040" stroke-width="3" data-detail="1"/>`;
  return svg(w, h, s);
}

function fern() {
  const { width: w, height: h } = SCENERY.fern;
  let s = shadow(w / 2, h - 5, 36, 7);
  for (const [a, c] of [
    [-62, '#4f9f5c'],
    [-28, '#5bb069'],
    [0, '#4f9f5c'],
    [28, '#5bb069'],
    [62, '#4f9f5c'],
  ])
    s += `<ellipse cx="${w / 2}" cy="${h - 38}" rx="9" ry="32" fill="${c}" transform="rotate(${a} ${w / 2} ${h - 8})"/>`;
  return svg(w, h, s);
}

function eucalyptus() {
  const { width: w, height: h } = SCENERY.eucalyptus;
  let s = shadow(w / 2 + 6, h - 10, 70);
  s += `<path d="M${w / 2 - 4} ${h - 10} C${w / 2 + 2} ${h - 90} ${w / 2 - 10} ${h - 140} ${w / 2 - 44} ${h - 200} M${w / 2 - 2} ${h - 120} C${w / 2 + 8} ${h - 160} ${w / 2 + 30} ${h - 176} ${w / 2 + 52} ${h - 196}" fill="none" stroke="#dccbb2" stroke-width="15" stroke-linecap="round"/>`;
  for (const [x, y, rx, ry, c] of [
    [66, 88, 58, 36, '#9fc29c'],
    [164, 86, 58, 38, '#9fc29c'],
    [112, 50, 62, 38, '#aecdaa'],
    [100, 104, 44, 26, '#88b08a'],
    [182, 112, 36, 22, '#88b08a'],
  ])
    s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
  return svg(w, h, s);
}

function rock() {
  const { width: w, height: h } = SCENERY.rock;
  let s = shadow(w / 2, h - 6, 54, 9);
  s += `<path d="M14 ${h - 10} Q10 34 44 22 Q62 6 86 24 Q114 36 110 ${h - 10}Z" fill="#cfa277"/><path d="M60 ${h - 10} Q58 40 86 24 Q114 36 110 ${h - 10}Z" fill="#b98c62" data-detail="1"/>`;
  return svg(w, h, s);
}

/** A kangaroo looking right, with its joey looking out of the pouch. */
function kangaroo() {
  const { width: w, height: h } = SCENERY.kangaroo;
  const fur = '#c08d5f';
  const dark = '#a87748';
  const belly = '#f3e2c8';
  let s = shadow(82, h - 8, 74, 10);
  s += `<path d="M52 150 C28 168 20 186 6 ${h - 12}" fill="none" stroke="${fur}" stroke-width="20" stroke-linecap="round"/>`;
  s += `<rect x="62" y="${h - 26}" width="74" height="17" rx="8.5" fill="${dark}"/>`;
  s += `<ellipse cx="78" cy="132" rx="50" ry="56" fill="${fur}"/><ellipse cx="72" cy="156" rx="30" ry="34" fill="${dark}"/>`;
  s += `<ellipse cx="104" cy="88" rx="30" ry="42" fill="${fur}" transform="rotate(16 104 88)"/>`;
  s += `<ellipse cx="108" cy="128" rx="24" ry="32" fill="${belly}" data-detail="1"/>`;
  // The joey: a small head with two ears over the rim of the pouch.
  s += `<ellipse cx="103" cy="104" rx="4.5" ry="10" fill="${fur}" data-detail="1"/><ellipse cx="117" cy="104" rx="4.5" ry="10" fill="${fur}" data-detail="1"/><circle cx="110" cy="118" r="13" fill="${fur}" data-detail="1"/>`;
  s += eye(106, 116, 2) + eye(115, 116, 2);
  s += `<path d="M88 132 Q110 142 130 130 L128 150 Q110 160 90 150Z" fill="${belly}" data-detail="1"/><path d="M88 132 Q110 142 130 130" fill="none" stroke="${dark}" stroke-width="3" data-detail="1"/>`;
  s += `<path d="M120 86 q16 8 22 22" fill="none" stroke="${dark}" stroke-width="10" stroke-linecap="round"/>`;
  s += `<ellipse cx="112" cy="18" rx="7" ry="18" fill="${fur}" transform="rotate(-14 112 18)"/><ellipse cx="130" cy="18" rx="7" ry="18" fill="${fur}" transform="rotate(10 130 18)"/>`;
  s += `<ellipse cx="128" cy="46" rx="25" ry="20" fill="${fur}"/><ellipse cx="148" cy="52" rx="15" ry="12" fill="${fur}"/>`;
  s += `<circle cx="160" cy="49" r="3.4" fill="${INK}" data-face="1"/><path d="M146 58 q7 5 13 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" data-face="1"/><circle cx="126" cy="54" r="5" fill="#f2a9a0" opacity=".7" data-face="1"/>`;
  return svg(w, h, s + eye(136, 42, 3.6));
}

function peak() {
  const { width: w, height: h } = SCENERY.peak;
  let s = `<path d="M6 ${h} L92 70 Q104 54 116 70 L170 150 L214 34 Q228 14 242 34 L${w - 6} ${h}Z" fill="#c9c4dc"/>`;
  s += `<path d="M228 20 Q236 22 242 34 L${w - 6} ${h} H210Z" fill="#b6b0cd" data-detail="1"/>`;
  s += `<path d="M72 100 L92 70 Q104 54 116 70 L134 98 L118 90 L104 104 L90 92Z" fill="#ffffff" data-detail="1"/><path d="M194 88 L214 34 Q228 14 242 34 L262 80 L244 70 L228 88 L212 74Z" fill="#ffffff" data-detail="1"/>`;
  return svg(w, h, s);
}

function rhodo() {
  const { width: w, height: h } = SCENERY.rhodo;
  let s = shadow(w / 2, h - 5, 44, 8);
  for (const [x, y, r, c] of [
    [30, 46, 24, '#4f9f5c'],
    [72, 44, 27, '#4f9f5c'],
    [52, 30, 26, '#5bb069'],
  ])
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  for (const [x, y] of [
    [22, 40],
    [36, 24],
    [50, 44],
    [58, 18],
    [70, 34],
    [84, 48],
    [44, 34],
    [80, 28],
    [30, 56],
    [64, 54],
  ])
    s += `<circle cx="${x}" cy="${y}" r="6" fill="#e895b4" data-detail="1"/><circle cx="${x}" cy="${y}" r="2" fill="#f8d4e0" data-detail="1"/>`;
  return svg(w, h, s);
}

/** A yak looking right: shaggy and round, with small curved horns. */
function yak() {
  const { width: w, height: h } = SCENERY.yak;
  const fur = '#7a5d4c';
  const dark = '#644a3c';
  let s = shadow(92, h - 8, 80, 10);
  for (const x of [38, 64, 112, 136])
    s += `<rect x="${x}" y="${h - 46}" width="18" height="38" rx="8" fill="${dark}"/>`;
  s += `<path d="M22 52 Q24 26 70 26 Q96 12 124 28 Q160 30 160 66 V98 q-9 12 -18 0 q-9 12 -18 0 q-9 12 -18 0 q-9 12 -18 0 q-9 12 -18 0 q-9 12 -18 0 q-9 12 -18 0 q-8 10 -12 -4Z" fill="${fur}"/>`;
  s += `<path d="M22 56 q-12 18 -6 40" fill="none" stroke="${dark}" stroke-width="9" stroke-linecap="round"/>`;
  s += `<path d="M136 44 q-8 -22 8 -30 M176 44 q8 -22 -8 -30" fill="none" stroke="#efe3cc" stroke-width="7" stroke-linecap="round" data-detail="1"/>`;
  s += `<ellipse cx="156" cy="70" rx="29" ry="31" fill="${dark}"/><path d="M134 50 q22 -16 44 0 q-8 10 -22 10 q-14 0 -22 -10Z" fill="${fur}"/>`;
  s += `<ellipse cx="158" cy="88" rx="17" ry="12" fill="#d9c3a8" data-detail="1"/><circle cx="152" cy="88" r="2" fill="${INK}" data-face="1"/><circle cx="164" cy="88" r="2" fill="${INK}" data-face="1"/>`;
  return svg(w, h, s + eye(145, 68, 3.2) + eye(169, 68, 3.2));
}

const DRAW = {
  rainbow,
  appletree,
  fence,
  hen,
  igloo,
  icerock,
  penguin,
  chick,
  dino,
  dinobaby,
  nest,
  fern,
  eucalyptus,
  rock,
  kangaroo,
  peak,
  rhodo,
  yak,
};

/**
 * A picture as one pale shape, for the far layer of a close-up: no face (a face pulls the eye
 * away from the task), no small parts that could be counted, no shadow, one colour.
 */
export function farShape(text, color) {
  return text
    .replace(/<[a-z]+ [^>]*data-(face|detail|shadow)="1"[^>]*\/>/g, '')
    .replace(/ opacity="[^"]*"/g, '')
    .replace(/(fill|stroke)="#[0-9a-fA-F]{3,8}"/g, `$1="${color}"`);
}

/** The colour of the far shapes: a soft blue-grey, as things far away look. */
export const FAR_COLOR = '#a9c7c9';

/** All scenery pictures, as { key: svg } for makeTextures. */
export function sceneryTextures() {
  const out = {};
  for (const [name, draw] of Object.entries(DRAW)) out[sceneryKey(name)] = draw();
  for (const name of FAR) out[farKey(name)] = farShape(DRAW[name](), FAR_COLOR);
  return out;
}
