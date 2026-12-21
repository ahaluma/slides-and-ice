import { CELL, pathPoints, pathText } from '../playthings/slide/shapes.js';
import { RAINBOW } from './sceneryart.js';

/**
 * The ten slides of nature: a waterfall, a rainbow, a leaf, a flower, a mushroom, a hollow trunk, a
 * snail shell, an iceberg, a honeycomb and a feather. Each is one thing of the landscape that
 * happens to be a slide, painted in the same light as the trees (view/natureart.js): light at the
 * upper left, shade at the lower right, shadows to the right. Soft colours, no face, nothing that
 * moves and nothing small to count beside a task.
 *
 * The chutes follow the paths in playthings/slide/shapes.js, so a rider is always exactly on them.
 */

/** The colours of the chutes for the sign over the door: light, strong, shadow. */
export const NATURE_COLORS = {
  water: ['#a5def5', '#4fa9dc', '#3a86b8'],
  rainbow: ['#f7a3a8', '#a9d6f2', '#9a88c8'],
  leaf: ['#a9dd70', '#46a35a', '#2f7a4c'],
  petal: ['#ffc4d8', '#ec7fa9', '#b9557f'],
  cream: ['#ffe6bd', '#e8a869', '#a8703f'],
  wood: ['#c99763', '#8a5a34', '#5d3a20'],
  pearl: ['#fff0d6', '#e2ad78', '#a8703f'],
  ice: ['#d6f1fb', '#7fc0e2', '#5b93bd'],
  honey: ['#ffd76a', '#eb9d1f', '#b36c10'],
  feather: ['#dccdf2', '#8d86c9', '#5f5a9c'],
};

const G = CELL.ground;
const lin = (id, [x1, y1, x2, y2], stops) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${colours(stops)}</linearGradient>`;
const rad = (id, [x, y, r], stops) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}">${colours(stops)}</radialGradient>`;
const colours = (stops) => stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('');
const defs = (...list) => `<defs>${list.join('')}</defs>`;

const fill = (d, color, more = '') => `<path d="${d}" fill="${color}" ${more}/>`;
const line = (d, color, width, more = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const oval = (x, y, rx, ry, color, more = '') =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" ${more}/>`;

/** The soft shadow on the grass, a little to the right. */
const shade = (x, rx, ry = 12) =>
  oval(x + 8, G + 6, rx, ry, '#1d5a2a', 'opacity=".13"') +
  oval(x, G + 6, rx * 0.74, ry * 0.7, '#1d5a2a', 'opacity=".16"');

const sand = ({ x, y, rx }) =>
  oval(x, y, rx, 14, '#f3dfae') + oval(x - 12, y - 3, rx * 0.45, 5, '#fff3cf', 'opacity=".8"');

const r1 = (n) => Math.round(n * 10) / 10;
const poly = (points, close = false) => 'M' + points.map((p) => `${r1(p.x)} ${r1(p.y)}`).join('L') + (close ? 'Z' : '');

/** A chute's points with the direction across them (to its lower left side) and the share of the way, 0 to 1. */
function track(path) {
  const points = pathPoints(path);
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { ...p, nx: -(b.y - a.y) / d, ny: (b.x - a.x) / d, t: i / (points.length - 1) };
  });
}
/** A line beside the chute's middle: `off` pixels across it, or a function of the share of the way. */
const beside = (points, off) =>
  points.map((p) => {
    const o = typeof off === 'function' ? off(p.t) : off;
    return { x: p.x + p.nx * o, y: p.y + p.ny * o };
  });
/** The blade of a leaf, a petal or a feather: a shape along the chute, `half(t)` wide to each side. */
const blade = (points, half) => poly([...beside(points, half), ...beside(points, (t) => -half(t)).reverse()], true);
/** How a blade closes at its end: full until shortly before it, then round. */
const tip = (t) => (t < 0.9 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 2)));
const part = (points, from, to) => points.filter((p) => p.t >= from && p.t <= to);

/** A rounded groove to slide in: its shadow, the edge, the run and the light along it. */
function groove(path, width, run, edge, gleam = '#ffffff') {
  const d = pathText(path);
  return (
    line(d, '#1f3a33', width + 6, 'opacity=".16" transform="translate(5,8)"') +
    line(d, edge, width + 4) +
    line(d, run, width - 4) +
    line(poly(beside(track(path), -width * 0.24)), gleam, width * 0.16, 'opacity=".55"')
  );
}

/** Rope ladder: two ropes and wooden rungs, from the ground to `top`. */
function ropeLadder(x, top, width = 32) {
  const n = Math.round((G - top) / 27);
  let s = line(`M${x - width / 2} ${top} V${G} M${x + width / 2} ${top} V${G}`, '#a8753f', 4);
  for (let i = 1; i <= n; i++) {
    const y = top + ((G - top) * i) / (n + 1);
    s += line(
      `M${x - width / 2 - 3} ${y} H${x + width / 2 + 3}`,
      '#8a5a2f',
      8,
      'transform="translate(1,2)" opacity=".4"',
    );
    s += line(`M${x - width / 2 - 3} ${y} H${x + width / 2 + 3}`, '#e8bd84', 7);
  }
  return s;
}

/** Tufts of grass that let a thing grow out of the meadow. */
const tufts = (xs) =>
  xs
    .map(
      (x) =>
        line(`M${x - 9} ${G + 5}q-3 -10 -8 -15M${x} ${G + 6}q0 -13 -1 -21M${x + 8} ${G + 5}q3 -9 9 -14`, '#4c9d4e', 4) +
        line(`M${x - 4} ${G + 5}q-1 -9 -5 -15M${x + 4} ${G + 5}q1 -9 4 -16`, '#8ccf62', 3),
    )
    .join('');

/** A cloud with one light over all of it. */
const cloud = (puffs, id) =>
  puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`).join('');

/** One leaf from its foot (x, y): `w` long to the right (negative: left), `h` high. */
const sprig = (x, y, w, h, color, vein = '#2f7a4c') =>
  fill(
    `M${x} ${y}C${x + w * 0.2} ${y - h * 1.3} ${x + w * 0.75} ${y - h * 1.2} ${x + w} ${y - h * 0.45}C${x + w * 0.7} ${y + h * 0.25} ${x + w * 0.3} ${y + h * 0.3} ${x} ${y}Z`,
    color,
  ) +
  line(
    `M${x + w * 0.08} ${y - h * 0.08}Q${x + w * 0.45} ${y - h * 0.55} ${x + w * 0.86} ${y - h * 0.46}`,
    vein,
    2.5,
    'opacity=".45"',
  );

const GREENS = lin('ns-green', [60, 60, 330, 380], ['#c3ea86', '#6cbd5e', '#2f8450']);
const STEM = lin('ns-stem', [100, 0, 142, 0], ['#a5da72', '#5cae56', '#2f7a4c']);

// ---------- the ten ----------

function waterfall(s) {
  const path = s.chutes[0].path;
  const way = track(path);
  const under = `M44 ${G + 4}C30 330 58 300 48 250C42 200 62 176 58 146Q70 122 108 124L160 126${pathText(path).replace('M156 130', '')}L330 ${G + 6}Z`;
  const stream = (off, from, to, w, o) => line(poly(beside(part(way, from, to), off)), '#ffffff', w, `opacity="${o}"`);
  const back =
    defs(
      lin('ns-rock', [50, 120, 290, 400], ['#d9d3c8', '#a9a59f', '#6f7580']),
      lin('ns-water', [150, 120, 350, 380], ['#c4ecfa', '#6fc0ea', '#3f94cf']),
      lin('ns-moss', [50, 100, 190, 150], ['#c6ec86', '#63b45a']),
    ) +
    shade(180, 158, 14) +
    fill(under, 'url(#ns-rock)') +
    // broad faces of the rock: light on the left ones, shade on the right ones
    fill('M58 150L92 138L86 206L50 236Z', '#f1ece2', 'opacity=".55"') +
    fill('M50 250L88 220L98 300L42 336Z', '#ece7dd', 'opacity=".38"') +
    fill('M150 176L196 210L186 288L146 262Z', '#5d6574', 'opacity=".2"') +
    fill(`M196 296L236 318L262 ${G + 4}H176Z`, '#5d6574', 'opacity=".22"') +
    // steps cut into the rock
    [0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const y = 158 + i * 31;
        return line(`M100 ${y + 5} H136`, '#565d6b', 8, 'opacity=".45"') + line(`M100 ${y} H136`, '#f4efe5', 8);
      })
      .join('') +
    line(poly(part(way, 0, 0.94)), '#5d6574', 58, 'opacity=".35" transform="translate(2,6)"') +
    line(poly(part(way, 0, 0.94)), '#efe9dd', 56) +
    line(poly(part(way, 0, 0.94)), 'url(#ns-water)', 48) +
    stream(-14, 0.04, 0.42, 4, 0.75) +
    stream(-15, 0.5, 0.86, 4, 0.75) +
    stream(-4, 0.16, 0.62, 3, 0.5) +
    stream(6, 0.02, 0.3, 3, 0.45) +
    stream(8, 0.42, 0.9, 3.5, 0.55) +
    stream(15, 0.24, 0.52, 3, 0.4) +
    // the grass on top hangs over the edge
    fill(
      'M46 154C44 112 92 104 116 112C146 104 172 112 170 124C160 134 150 128 142 134C130 142 122 132 110 138C98 148 90 138 80 146C70 156 56 164 46 154Z',
      'url(#ns-moss)',
    ) +
    fill(
      'M56 126C74 110 100 112 116 116',
      'none',
      'stroke="#e4f8b6" stroke-width="4" stroke-linecap="round" opacity=".8"',
    ) +
    sprig(62, 124, -34, 26, '#5fb55c') +
    sprig(66, 120, 26, 40, '#79c763') +
    // the pool it falls into
    oval(s.sand.x - 8, s.sand.y - 2, 50, 15, '#efe9dd') +
    oval(s.sand.x - 8, s.sand.y - 3, 44, 12, '#7cc8ec') +
    oval(s.sand.x - 16, s.sand.y - 7, 28, 6, '#ffffff', 'opacity=".75"') +
    tufts([60, 214, 270]);
  return { back };
}

function rainbow(s) {
  const way = track(s.chutes[0].path);
  const band = 10;
  const back =
    defs(
      lin('ns-cloud', [0, 50, 0, 190], ['#ffffff', '#fbfdff', '#c3dff2']),
      lin('ns-foot', [0, 340, 0, 402], ['#ffffff', '#fbfdff', '#c3dff2']),
    ) +
    shade(118, 46, 8) +
    line(poly(beside(way, 4)), '#23506b', 62, 'opacity=".12" transform="translate(5,6)"') +
    line(poly(way), '#ffffff', 66) +
    RAINBOW.map((c, i) => line(poly(beside(way, (i - 2.5) * -band)), c, band + 1.5))
      .reverse()
      .join('') +
    line(poly(beside(part(way, 0.1, 0.88), -21)), '#ffffff', 4, 'opacity=".6"') +
    ropeLadder(s.climb.x, 140) +
    cloud(
      [
        [62, 118, 30],
        [96, 88, 38],
        [138, 102, 34],
        [166, 128, 22],
        [112, 128, 32],
        [74, 134, 20],
        [148, 136, 18],
      ],
      'ns-cloud',
    ) +
    line('M52 108q8 -14 22 -13M76 74q14 -16 34 -10', '#ffffff', 5, 'opacity=".9"') +
    line('M120 146q18 8 34 -2M70 146q12 6 22 1', '#a9cde6', 4, 'opacity=".55"') +
    cloud(
      [
        [304, 386, 17],
        [326, 380, 20],
        [352, 380, 21],
        [374, 388, 15],
        [340, 392, 18],
      ],
      'ns-foot',
    );
  return { back };
}

function leaf(s) {
  const way = track(s.chutes[0].path);
  const half = (t) => tip(t) * (5 + 33 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.01) ** 0.8) ** 0.75);
  // The veins, from the middle to both edges, leaning towards the tip.
  let veins = '';
  for (let k = 0.1; k < 0.86; k += 0.095)
    for (const side of [1, -1]) {
      const a = way[Math.round(k * (way.length - 1))];
      const b = way[Math.round((k + 0.075) * (way.length - 1))];
      const o = half(k + 0.075) * 0.86 * side;
      veins += line(
        `M${r1(a.x)} ${r1(a.y)}Q${r1((a.x + b.x) / 2 + b.nx * o * 0.62)} ${r1((a.y + b.y) / 2 + b.ny * o * 0.62)} ${r1(b.x + b.nx * o)} ${r1(b.y + b.ny * o)}`,
        '#e4f7b4',
        2.4,
        'opacity=".6"',
      );
    }
  const back =
    defs(GREENS, STEM, lin('ns-blade', [150, 110, 330, 380], ['#cdf08c', '#78c65f', '#35935a'])) +
    shade(130, 62) +
    shade(300, 60, 9) +
    line(`M112 ${G + 4}C124 310 104 230 126 162Q134 144 152 154`, '#2f7a4c', 26) +
    line(`M112 ${G + 3}C124 310 104 230 126 162Q134 144 152 154`, 'url(#ns-stem)', 21) +
    line('M108 340C116 290 102 226 120 168', '#d9f5a4', 4, 'opacity=".6"') +
    // small leaves are the steps
    [
      [108, 336, -46],
      [122, 308, 50],
      [108, 272, -48],
      [118, 240, 46],
      [112, 204, -44],
    ]
      .map(([x, y, w]) => sprig(x, y, w, 22, 'url(#ns-green)'))
      .join('') +
    fill(
      blade(way, (t) => half(t) + 2),
      '#1d5a2a',
      'opacity=".18" transform="translate(6,9)"',
    ) +
    fill(
      blade(way, (t) => half(t) + 2),
      '#2f8450',
    ) +
    fill(blade(way, half), 'url(#ns-blade)') +
    fill(poly([...way, ...beside(way, half).reverse()], true), '#1f6b45', 'opacity=".14"') +
    veins +
    line(poly(way), '#f0fbcb', 6, 'opacity=".85"') +
    line(poly(beside(part(way, 0.1, 0.7), (t) => -half(t) * 0.8)), '#f4ffd6', 4, 'opacity=".6"') +
    // young leaves that are still rolled in, above the platform
    line('M126 162C116 118 132 84 112 62C96 46 78 60 88 74C96 82 104 74 100 68', '#3f9452', 13) +
    line('M125 160C115 118 131 85 111 63C97 50 81 61 88 73C95 80 102 74 100 69', '#94d56b', 7) +
    sand(s.sand) +
    fill(
      blade(part(way, 0.8, 1), (t) => half(t) * 0.98),
      'url(#ns-blade)',
    ) +
    line(poly(part(way, 0.8, 1)), '#f0fbcb', 5, 'opacity=".85"') +
    tufts([84, 142]);
  return { back };
}

function flower(s) {
  const way = track(s.chutes[0].path);
  const half = (t) => tip(t) * (14 + 19 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2) ** 1.1) ** 0.8);
  const [cx, cy] = [124, 104];
  const petals = (n, len, w, turn, color) =>
    Array.from(
      { length: n },
      (_, i) =>
        `<path d="M0 0C${-w} ${-len * 0.35} ${-w * 0.9} ${-len} 0 ${-len}C${w * 0.9} ${-len} ${w} ${-len * 0.35} 0 0Z" fill="${color}" stroke="#c9668f" stroke-opacity=".3" stroke-width="2" transform="translate(${cx},${cy}) rotate(${(360 / n) * i + turn})"/>`,
    ).join('');
  const back =
    defs(
      GREENS,
      STEM,
      rad('ns-outer', [0, 0, 88], ['#d9638f', '#f295b8', '#ffd3e1']),
      rad('ns-inner', [0, 0, 70], ['#e07aa2', '#ffb5cd', '#ffe6ee']),
      lin('ns-petal', [150, 140, 345, 380], ['#ee86ae', '#ffbdd3', '#f28fb4']),
      rad('ns-heart', [cx - 8, cy - 8, 36], ['#fff3b8', '#ffd460', '#e79a2c']),
    ) +
    shade(130, 62) +
    line(`M122 ${G + 4}C132 300 112 220 124 130`, '#2f7a4c', 26) +
    line(`M122 ${G + 3}C132 300 112 220 124 130`, 'url(#ns-stem)', 21) +
    [
      [120, 342, -56],
      [132, 316, 52],
      [118, 282, -50],
      [128, 250, 46],
      [118, 214, -42],
    ]
      .map(([x, y, w]) => sprig(x, y, w, 23, 'url(#ns-green)'))
      .join('') +
    petals(8, 92, 32, 22, 'url(#ns-outer)') +
    fill(
      blade(way, (t) => half(t) + 2),
      '#1d5a2a',
      'opacity=".16" transform="translate(6,9)"',
    ) +
    sand(s.sand) +
    fill(
      blade(way, (t) => half(t) + 2),
      '#d56a95',
    ) +
    fill(blade(way, half), 'url(#ns-petal)') +
    [-0.6, -0.3, 0.3, 0.6]
      .map((k) =>
        line(
          poly(beside(part(way, 0.04, 0.86 - Math.abs(k) * 0.2), (t) => half(t) * k)),
          '#ffffff',
          2.6,
          'opacity=".42"',
        ),
      )
      .join('') +
    line(poly(beside(part(way, 0.02, 0.96), 0)), '#fff0f5', 5, 'opacity=".6"') +
    petals(8, 72, 26, 0, 'url(#ns-inner)') +
    oval(cx, cy, 31, 30, 'url(#ns-heart)') +
    line(`M${cx - 18} ${cy - 10}q8 -13 22 -12`, '#fffbe0', 5, 'opacity=".85"') +
    tufts([96, 156]);
  return { back };
}

function mushroom(s) {
  const path = s.chutes[0].path;
  const back =
    defs(
      lin('ns-stalk', [82, 0, 180, 0], ['#fffaf0', '#f3e2c6', '#c9a884']),
      rad('ns-cap', [84, 36, 190], ['#ffc490', '#e2854f', '#a34e32']),
      lin('ns-gill', [40, 0, 230, 0], ['#f7e4c8', '#cfa680']),
      lin('ns-run', [160, 150, 350, 380], ['#fff0d2', '#f7cd95', '#e2a468']),
    ) +
    shade(140, 86, 14) +
    // the stalk
    fill(`M92 128C98 210 92 290 76 ${G + 2}Q130 ${G + 16} 188 ${G + 2}C172 290 166 210 172 128Z`, 'url(#ns-stalk)') +
    fill(
      `M150 160C156 230 160 300 176 ${G + 3}Q186 ${G + 2} 188 ${G + 2}C172 290 166 210 172 150Z`,
      '#a57f5c',
      'opacity=".25"',
    ) +
    // steps on the stalk
    [0, 1, 2, 3, 4, 5]
      .map((i) => {
        const y = 188 + i * 31;
        return (
          line(`M112 ${y + 5} H146`, '#8a6444', 9, 'opacity=".4"') +
          line(`M112 ${y} H146`, '#e6a469', 9) +
          line(`M114 ${y - 2} H142`, '#ffd9ab', 3)
        );
      })
      .join('') +
    // under the cap, then the cap
    oval(132, 112, 98, 24, 'url(#ns-gill)') +
    [-70, -46, -22, 2, 26, 50, 74]
      .map((d) =>
        line(`M${132 + d * 0.5} 108 L${132 + d * 1.12} ${128 - Math.abs(d) * 0.12}`, '#a57f5c', 2.5, 'opacity=".35"'),
      )
      .join('') +
    fill(
      'M26 112C20 54 74 18 132 18C190 18 246 54 238 112C226 128 200 104 132 104C64 104 38 128 26 112Z',
      'url(#ns-cap)',
    ) +
    oval(84, 62, 22, 13, '#fff3df', 'opacity=".85" transform="rotate(-28 84 62)"') +
    oval(150, 44, 25, 12, '#fff3df', 'opacity=".8" transform="rotate(6 150 44)"') +
    oval(204, 82, 15, 11, '#fbe0c2', 'opacity=".7" transform="rotate(34 204 82)"') +
    line('M44 86C54 56 82 36 112 30', '#fff0dc', 5, 'opacity=".55"') +
    sand(s.sand) +
    groove(path, 44, 'url(#ns-run)', '#b9763f') +
    // two small ones beside it
    [
      [214, 0.36],
      [240, 0.24],
    ]
      .map(
        ([x, k]) =>
          `<g transform="translate(${x},${G + 4}) scale(${k})"><path d="M-22 -60C-18 -30 -20 -10 -26 4Q0 12 26 4C20 -10 18 -30 22 -60Z" fill="#f3e2c6"/><path d="M-66 -56C-66 -104 -30 -124 0 -124C32 -124 68 -104 66 -56C40 -44 -40 -44 -66 -56Z" fill="#dd8250"/><path d="M-50 -74Q-40 -104 -12 -110" stroke="#ffd9b4" stroke-width="10" stroke-linecap="round" fill="none"/></g>`,
      )
      .join('') +
    tufts([82, 180]);
  return { back };
}

function log(s) {
  const path = s.chutes[0].path;
  // The lying trunk along the way, a little over it, so a rider fits in.
  const [ax, ay, bx, by] = [172, 138, 290, 312];
  const len = Math.hypot(bx - ax, by - ay);
  const turn = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  const d = defs(
    lin('ns-stump', [62, 0, 176, 0], ['#c99a68', '#96653b', '#5f3d23']),
    `<linearGradient id="ns-bark" x1="0" y1="0" x2="0" y2="1">${colours(['#c0905e', '#94643c', '#583820'])}</linearGradient>`,
    lin('ns-inner', [150, 140, 350, 380], ['#f3d3a2', '#d9a566', '#b87f47']),
    lin('ns-moss2', [100, 80, 260, 300], ['#c6ec86', '#6fbb5b', '#3f8f50']),
  );
  const back =
    d +
    shade(124, 78, 14) +
    shade(280, 74, 10) +
    // the old stump, with its roots
    fill(
      `M74 150C80 230 76 310 44 ${G + 4}Q70 ${G + 10} 92 ${G - 2}Q118 ${G + 14} 146 ${G - 2}Q170 ${G + 10} 196 ${G + 4}C164 310 160 230 166 150Z`,
      'url(#ns-stump)',
    ) +
    line(
      'M86 180C90 240 86 300 74 344M152 190C152 250 156 300 168 346M96 330C98 344 96 356 92 364',
      '#4b2f1a',
      4,
      'opacity=".35"',
    ) +
    line('M82 176C85 230 82 280 72 322', '#e2b884', 4, 'opacity=".5"') +
    ropeLadder(s.climb.x, 160, 34) +
    oval(120, 150, 47, 14, '#7a4f2d') +
    oval(120, 147, 44, 12, '#f0d09c') +
    oval(120, 147, 30, 8, 'none', 'stroke="#c99a5f" stroke-width="2.5"') +
    oval(120, 147, 15, 4, 'none', 'stroke="#c99a5f" stroke-width="2.5"') +
    // a young twig grows out of it
    line('M80 148C76 120 84 100 78 74', '#6d4526', 6) +
    sprig(79, 104, -36, 24, '#6fbf5e') +
    sprig(80, 90, 34, 24, '#8fd068') +
    sprig(78, 76, -20, 34, '#a5da72') +
    sand(s.sand) +
    groove(path, 40, 'url(#ns-inner)', '#7a4f2d');
  const L = r1(len);
  const front =
    d +
    `<g transform="translate(${ax},${ay}) rotate(${r1(turn)})">` +
    fill(
      `M4 -44C40 -48 ${L - 40} -42 ${L} -46A20 46 0 0 1 ${L} 46C${L - 50} 42 50 49 4 44A19 44 0 0 1 4 -44Z`,
      'url(#ns-bark)',
    ) +
    line(
      `M14 -14C60 -20 110 -8 ${L - 14} -16M10 8C50 2 80 14 ${L - 40} 8M24 28C70 22 120 34 ${L - 10} 26`,
      '#442a16',
      4,
      'opacity=".32"',
    ) +
    line(`M16 -27C60 -32 110 -24 ${L - 20} -30`, '#ecc794', 4, 'opacity=".5"') +
    // a knot
    oval(L * 0.45, 2, 15, 11, '#6d4526') +
    oval(L * 0.45, 2, 9, 6, '#3a2413') +
    // moss on the upper side
    fill(
      `M12 -44C40 -48 70 -46 ${L * 0.62} -45C${L * 0.6} -28 ${L * 0.52} -36 ${L * 0.45} -29C${L * 0.38} -22 ${L * 0.33} -34 ${L * 0.26} -30C${L * 0.2} -20 26 -30 12 -44Z`,
      'url(#ns-moss2)',
    ) +
    // the open end: light wood round the dark hollow
    oval(L, 0, 20, 46, '#f0d09c') +
    oval(L, 0, 20, 46, 'none', 'stroke="#7a4f2d" stroke-width="4"') +
    oval(L + 1, 1, 14, 36, '#4b2f1a') +
    oval(L + 3, 4, 10, 29, '#331f10') +
    '</g>' +
    tufts([214, 236]);
  return { back, front };
}

function snail(s) {
  const path = s.chutes[0].path;
  const [cx, cy] = [142, 246];
  // The coil: a spiral line from the outside in, painted broad to narrow.
  const coil = Array.from({ length: 190 }, (_, i) => {
    const a = 0.75 + i * 0.105;
    const r = 113 * Math.exp(-0.115 * i * 0.105);
    return { x: cx - 6 + r * Math.cos(a), y: cy - 2 + r * 0.98 * Math.sin(a) };
  });
  const bands = [];
  for (let i = 0; i < coil.length - 6; i += 4) {
    const a = coil[i];
    const k = Math.exp(-0.115 * i * 0.105);
    bands.push(
      line(
        `M${r1(a.x)} ${r1(a.y)}L${r1(cx + (a.x - cx) * (1 - 0.3))} ${r1(cy + (a.y - cy) * (1 - 0.3))}`,
        '#a9653f',
        r1(5 * k),
        'opacity=".16"',
      ),
    );
  }
  const back =
    defs(
      rad('ns-shell', [92, 176, 210], ['#fff4df', '#f0c597', '#b87750']),
      lin('ns-lip', [230, 230, 300, 350], ['#fffaf0', '#f3d2ab']),
      lin('ns-pearl', [200, 270, 350, 380], ['#fffaf0', '#f6dfc0', '#d9aa7c']),
    ) +
    shade(160, 120, 14) +
    // the shell with its wide mouth at the lower right
    fill(
      `M142 124C214 122 268 176 272 246C274 300 262 346 232 ${G}C190 ${G + 12} 96 ${G + 10} 66 338C10 276 38 128 142 124Z`,
      'url(#ns-shell)',
    ) +
    bands.join('') +
    line(poly(coil), '#a9653f', 9, 'opacity=".55"') +
    line(poly(coil.map((p) => ({ x: p.x - 3, y: p.y - 4 }))), '#fff4df', 5, 'opacity=".75"') +
    line('M56 214C64 172 92 146 124 140', '#ffffff', 8, 'opacity=".55"') +
    // the way in at the top
    oval(146, 130, 30, 11, '#fff6ec') +
    oval(148, 131, 23, 7.5, '#7a4634') +
    ropeLadder(s.climb.x, 134) +
    // the mouth
    oval(246, 288, 34, 56, 'url(#ns-lip)', 'transform="rotate(-14 246 288)"') +
    oval(249, 290, 25, 46, '#8f5543', 'transform="rotate(-14 249 290)"') +
    oval(252, 293, 18, 38, '#6b3a2d', 'transform="rotate(-14 252 293)"') +
    sand(s.sand) +
    (() => {
      const way = part(track(path), 0.52, 1);
      return (
        line(poly(way), '#1f3a33', 48, 'opacity=".14" transform="translate(5,8)"') +
        line(poly(way), '#b9834f', 48) +
        line(poly(way), 'url(#ns-pearl)', 41) +
        line(poly(beside(way, -11)), '#ffffff', 7, 'opacity=".7"')
      );
    })() +
    tufts([70, 200]);
  return { back };
}

function iceberg(s) {
  const path = s.chutes[0].path;
  const back =
    defs(
      lin('ns-berg', [50, 40, 280, 390], ['#ffffff', '#cbe9f7', '#7fb6da']),
      lin('ns-ice', [150, 130, 350, 380], ['#e9f9ff', '#a4dcf3', '#66b1dd']),
      lin('ns-snow', [0, 30, 0, 190], ['#ffffff', '#e6f3fb']),
    ) +
    shade(180, 154, 14) +
    fill(
      `M40 ${G + 6}L52 262L34 210L70 146L84 84L112 34L134 66L150 124L190 128L216 172L204 212L262 250L294 286L296 338L330 ${G + 6}Z`,
      'url(#ns-berg)',
      'stroke="#eef9ff" stroke-width="8" stroke-linejoin="round"',
    ) +
    // broad faces
    fill('M112 34L84 84L96 140L122 112Z', '#ffffff', 'opacity=".9"') +
    fill('M112 34L122 112L150 124L134 66Z', '#8fc3e2', 'opacity=".55"') +
    fill('M70 146L34 210L52 262L92 236Z', '#ffffff', 'opacity=".7"') +
    fill(`M52 262L92 236L98 330L40 ${G + 6}Z`, '#b5dbef', 'opacity=".6"') +
    fill(`M150 210L204 212L232 300L190 ${G + 6}H146Z`, '#6ca8d0', 'opacity=".3"') +
    fill(`M232 300L294 286L296 338L330 ${G + 6}H190Z`, '#5b97c4', 'opacity=".28"') +
    // steps in the snow
    [0, 1, 2, 3, 4, 5, 6]
      .map((i) => {
        const y = 164 + i * 30;
        return line(`M100 ${y + 5} H136`, '#5b93bd', 8, 'opacity=".45"') + line(`M100 ${y} H136`, '#ffffff', 8);
      })
      .join('') +
    line(poly(part(track(path), 0, 0.94)), '#3f7ba8', 54, 'opacity=".25" transform="translate(4,8)"') +
    line(poly(part(track(path), 0, 0.94)), '#ffffff', 56) +
    line(poly(part(track(path), 0, 0.94)), 'url(#ns-ice)', 44) +
    line(poly(beside(part(track(path), 0.03, 0.46), -11)), '#ffffff', 7, 'opacity=".85"') +
    line(poly(beside(part(track(path), 0.52, 0.95), -11)), '#ffffff', 7, 'opacity=".85"') +
    line(poly(beside(part(track(path), 0.12, 0.8), 9)), '#ffffff', 3, 'opacity=".5"') +
    // snow on the shoulder and on the landing
    fill(
      'M64 150Q74 126 104 134Q124 126 150 130Q168 134 158 146Q146 152 134 145Q118 156 102 146Q84 162 64 150Z',
      '#ffffff',
    ) +
    oval(s.sand.x - 4, s.sand.y, 50, 16, '#d3e9f5') +
    oval(s.sand.x - 8, s.sand.y - 4, 42, 11, '#ffffff') +
    oval(60, G + 6, 38, 11, '#f4fbff') +
    oval(214, G + 8, 60, 10, '#f4fbff');
  return { back };
}

function honey(s) {
  const path = s.chutes[0].path;
  const way = track(path);
  // The comb: a wall of six-sided cells under the hive.
  const cells = [];
  const R = 19;
  for (let row = 0; row < 8; row++)
    for (let col = -1; col <= 1; col++) {
      const x = 118 + col * R * 1.732 + (row % 2 ? R * 0.866 : 0) - 8;
      const y = 176 + row * R * 1.5;
      if (y > G - 4) continue;
      const hex = Array.from({ length: 6 }, (_, k) => ({
        x: x + R * 0.86 * Math.sin((k * Math.PI) / 3),
        y: y + R * 0.86 * Math.cos((k * Math.PI) / 3),
      }));
      cells.push(
        fill(
          poly(hex, true),
          (row * 2 + col + 9) % 5 < 2 ? '#f7c14a' : '#d98f24',
          'opacity=".75" stroke="#ffe3a0" stroke-opacity=".5" stroke-width="2" stroke-linejoin="round"',
        ),
      );
    }
  const drip = (t, h, w) => {
    const p = way[Math.round(t * (way.length - 1))];
    return (
      line(`M${r1(p.x)} ${r1(p.y + 18)}v${h}`, '#e39a22', w) +
      oval(r1(p.x), r1(p.y + 18 + h), w * 0.62, w * 0.75, '#e39a22') +
      oval(r1(p.x - 1.5), r1(p.y + 17 + h), 1.8, 3, '#fff0bd')
    );
  };
  const rope = (y, half, h) =>
    `<rect x="${118 - half}" y="${y}" width="${half * 2}" height="${h}" rx="${h / 2}" fill="url(#ns-straw)" stroke="#a86f2c" stroke-opacity=".5" stroke-width="2"/>`;
  const back =
    defs(
      lin('ns-comb', [66, 160, 180, 380], ['#ffe19a', '#f0b340', '#b8741c']),
      lin('ns-straw', [62, 0, 178, 0], ['#ffeab4', '#e9bd6c', '#ad7736']),
      lin('ns-honey', [150, 140, 350, 380], ['#ffe07a', '#f8b42f', '#e08d18']),
    ) +
    shade(128, 74, 13) +
    fill(
      `M70 158H168C178 200 164 236 176 280C182 320 172 350 184 ${G + 4}Q122 ${G + 14} 54 ${G + 4}C66 350 58 320 64 280C74 236 60 200 70 158Z`,
      'url(#ns-comb)',
      'stroke="#fff0c0" stroke-width="4"',
    ) +
    cells.join('') +
    ropeLadder(s.climb.x, 160) +
    // the hive of straw, with its dark way in
    rope(32, 18, 20) +
    rope(47, 36, 21) +
    rope(63, 48, 22) +
    rope(80, 56, 23) +
    rope(98, 60, 24) +
    rope(117, 61, 24) +
    rope(135, 58, 23) +
    fill('M96 156V122Q96 98 118 98Q140 98 140 122V156Z', '#6b3f1a') +
    fill('M102 156V124Q102 105 118 105Q134 105 134 124V156Z', '#4a2a10') +
    '<rect x="54" y="150" width="128" height="14" rx="7" fill="#c98a4c"/><rect x="54" y="150" width="128" height="6" rx="3" fill="#efc48d"/>' +
    sand(s.sand) +
    drip(0.09, 16, 8) +
    drip(0.18, 30, 10) +
    drip(0.25, 14, 7) +
    drip(0.47, 22, 9) +
    line(pathText(path), '#1f3a33', 50, 'opacity=".14" transform="translate(5,8)"') +
    line(pathText(path), '#c97a14', 50) +
    line(pathText(path), 'url(#ns-honey)', 44) +
    line(poly(beside(part(way, 0.03, 0.4), -12)), '#fffbe0', 8, 'opacity=".85"') +
    line(poly(beside(part(way, 0.46, 0.62), -12)), '#fffbe0', 7, 'opacity=".75"') +
    line(poly(beside(part(way, 0.68, 0.95), -12)), '#fffbe0', 7, 'opacity=".8"') +
    tufts([62, 192]);
  return { back };
}

function feather(s) {
  const way = track(s.chutes[0].path);
  const half = (t) => tip(t) * (7 + 27 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.04) ** 0.72) ** 0.6);
  let barbs = '';
  for (let k = 0.03; k < 0.93; k += 0.022)
    for (const side of [1, -1]) {
      const a = way[Math.round(k * (way.length - 1))];
      const b = way[Math.min(way.length - 1, Math.round((k + 0.06) * (way.length - 1)))];
      const o = half(Math.min(1, k + 0.06)) * 0.94 * side;
      barbs += line(
        `M${r1(a.x)} ${r1(a.y)}L${r1(b.x + b.nx * o)} ${r1(b.y + b.ny * o)}`,
        side < 0 ? '#ffffff' : '#5f5a9c',
        1.8,
        `opacity="${side < 0 ? 0.42 : 0.22}"`,
      );
    }
  const twigs = (list, color, w) => line(list.join(''), color, w);
  const back =
    defs(
      rad('ns-crown', [70, 20, 190], ['#c8ee8e', '#69bd62', '#33874b']),
      lin('ns-trunk', [90, 0, 146, 0], ['#c08a55', '#8f5f37', '#5f3d23']),
      lin('ns-feather', [150, 140, 345, 380], ['#f3eafc', '#b9aee4', '#7f86cc']),
      lin('ns-nest', [60, 130, 180, 180], ['#dcae74', '#a87443', '#734a28']),
    ) +
    shade(124, 78, 13) +
    fill(
      `M100 ${G + 4}C108 300 104 230 96 160L62 122L74 112L108 140L118 92L132 94L130 142L170 108L180 118L142 164C134 230 132 300 146 ${G + 4}Q122 ${G + 12} 100 ${G + 4}Z`,
      'url(#ns-trunk)',
    ) +
    [
      [56, 104, 34],
      [48, 72, 30],
      [84, 58, 38],
      [126, 46, 36],
      [164, 66, 36],
      [192, 96, 32],
      [120, 76, 34],
      [152, 96, 24],
      [84, 96, 26],
    ]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#ns-crown)"/>`)
      .join('') +
    line(
      'M36 66q10 -12 22 -2M72 38q10 -12 22 -2M112 26q10 -12 22 -2M62 84q10 -12 22 -2M100 62q10 -12 22 -2',
      '#dcf6ac',
      5,
      'opacity=".75"',
    ) +
    line('M156 56q10 -12 22 -2M184 88q10 -12 22 -2M136 84q10 -12 22 -2', '#286f3e', 5, 'opacity=".35"') +
    ropeLadder(s.climb.x, 170) +
    fill(
      blade(way, (t) => half(t) + 2),
      '#1d5a2a',
      'opacity=".16" transform="translate(6,9)"',
    ) +
    sand(s.sand) +
    fill(
      blade(way, (t) => half(t) + 2),
      '#7a75b8',
    ) +
    fill(blade(way, half), 'url(#ns-feather)') +
    barbs +
    line(poly(way), '#6d67ad', 6, 'opacity=".4" transform="translate(1,2)"') +
    line(poly(way), '#fffdf6', 5.5) +
    // the nest in the fork, soft inside
    fill('M58 138Q118 160 180 138C178 172 152 184 118 184C84 184 60 172 58 138Z', 'url(#ns-nest)') +
    oval(119, 139, 61, 13, '#8a5c34') +
    oval(119, 140, 50, 9, '#f7ecd6') +
    twigs(
      ['M62 146Q100 170 172 150', 'M68 160Q118 178 170 158', 'M84 174Q120 172 160 148', 'M56 138Q80 156 120 160'],
      '#e8c08a',
      3.5,
    ) +
    twigs(['M66 152Q120 164 176 146', 'M76 168Q110 180 154 172', 'M108 150Q140 172 174 156'], '#5f3d23', 3) +
    twigs(['M58 140L44 130', 'M178 142L192 134', 'M70 164L58 170'], '#a87443', 4) +
    tufts([92, 154]);
  return { back };
}

/** Kind -> its pictures: `back` lies under the riders, `front` (if it has one) over them. */
export const NATURE_SLIDES = { waterfall, rainbow, leaf, flower, mushroom, log, snail, iceberg, honey, feather };
