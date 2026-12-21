/**
 * The slides, as shapes without pictures: eight built ones and ten of nature. A slide is drawn in a cell of 400 x 450 with the
 * ground at y = 372: a tower, the tree house or a thing of nature to climb, one or two chutes to ride, and sand
 * to land on. The pictures (view/slideart.js, view/natureslides.js) and the ride (who is where on the chute) are both
 * made from these numbers, so a figure always rides exactly on the painted chute.
 *
 * A chute is a path: [x0, y0, then three points for every curve piece] (cubic curves).
 */
export const CELL = { width: 400, height: 450, ground: 372 };

export const SLIDES = {
  spiral: {
    tower: { x: 110, top: 150, roof: '#ff6f61' },
    chutes: [
      {
        color: 'violet',
        width: 44,
        path: [
          160, 158, 290, 150, 330, 200, 290, 232, 250, 262, 150, 250, 150, 286, 150, 322, 320, 300, 330, 340, 336, 364,
          300, 372, 345, 376,
        ],
      },
    ],
    sand: { x: 352, y: 384, rx: 44 },
  },
  wave: {
    tower: { x: 80, top: 170, roof: '#4e8fd9' },
    chutes: [
      {
        color: 'sea',
        width: 48,
        path: [126, 180, 190, 176, 170, 262, 230, 268, 290, 274, 270, 330, 316, 346, 336, 353, 346, 368, 362, 372],
      },
    ],
    sand: { x: 362, y: 384, rx: 40 },
  },
  tunnel: {
    tower: { x: 80, top: 140, roof: '#ffb52e' },
    chutes: [
      {
        color: 'mint',
        width: 40,
        plain: true,
        path: [126, 150, 230, 150, 230, 290, 300, 330, 320, 342, 340, 362, 362, 372],
      },
    ],
    // The closed part of the chute: riders are inside it and cannot be seen.
    tube: {
      path: [150, 156, 236, 166, 232, 286, 296, 326],
      windows: [
        [212, 205],
        [238, 268],
      ],
      mouth: { x: 298, y: 328, angle: 32 },
    },
    sand: { x: 366, y: 384, rx: 38 },
  },
  double: {
    tower: { x: 84, top: 170, roof: '#ff8fb3', width: 120 },
    chutes: [
      { color: 'coral', width: 34, path: [150, 166, 230, 170, 270, 330, 358, 350] },
      { color: 'sun', width: 34, path: [140, 192, 210, 200, 240, 352, 330, 376] },
    ],
    sand: { x: 352, y: 386, rx: 48 },
  },
  steep: {
    tower: { x: 84, top: 92, roof: '#7a5bd0' },
    chutes: [
      { color: 'coral', width: 44, path: [130, 100, 170, 104, 250, 330, 290, 356, 310, 368, 330, 372, 358, 372] },
    ],
    sand: { x: 360, y: 384, rx: 40 },
  },
  humps: {
    tower: { x: 70, top: 150, roof: '#58b85a' },
    chutes: [
      {
        color: 'lime',
        width: 40,
        path: [
          116, 160, 150, 166, 150, 250, 185, 250, 215, 250, 215, 205, 240, 205, 270, 205, 262, 318, 292, 318, 316, 318,
          316, 282, 334, 282, 356, 282, 346, 366, 372, 374,
        ],
      },
    ],
    sand: { x: 370, y: 386, rx: 34 },
  },
  curve: {
    tower: { x: 300, top: 130, roof: '#ff6f61' },
    chutes: [{ color: 'sky', width: 46, path: [254, 140, 60, 130, 40, 250, 180, 262, 330, 274, 350, 352, 150, 372] }],
    sand: { x: 128, y: 384, rx: 48 },
  },
  treehouse: {
    // No tower: a hut in a tree with a rope ladder.
    tree: { ladder: 67, top: 210 },
    chutes: [{ color: 'sun', width: 44, path: [166, 206, 250, 206, 250, 290, 290, 330, 312, 352, 336, 368, 362, 372] }],
    sand: { x: 364, y: 384, rx: 40 },
  },
  // ---------- the slides of nature (view/natureslides.js) ----------
  waterfall: {
    climb: { x: 118, top: 128 },
    chutes: [
      { color: 'water', width: 48, path: [156, 130, 226, 130, 196, 218, 246, 262, 288, 298, 288, 372, 356, 374] },
    ],
    sand: { x: 358, y: 384, rx: 40 },
  },
  rainbow: {
    climb: { x: 112, top: 128 },
    chutes: [{ color: 'rainbow', width: 60, path: [150, 124, 262, 112, 322, 226, 342, 374] }],
    sand: { x: 340, y: 384, rx: 50 },
  },
  leaf: {
    climb: { x: 120, top: 146 },
    chutes: [
      { color: 'leaf', width: 66, path: [146, 146, 226, 142, 292, 196, 290, 276, 286, 338, 318, 372, 358, 374] },
    ],
    sand: { x: 360, y: 384, rx: 40 },
  },
  flower: {
    climb: { x: 124, top: 146 },
    chutes: [
      { color: 'petal', width: 62, path: [150, 150, 262, 150, 206, 262, 268, 316, 300, 344, 322, 372, 358, 374] },
    ],
    sand: { x: 360, y: 384, rx: 40 },
  },
  mushroom: {
    climb: { x: 128, top: 158 },
    chutes: [
      {
        color: 'cream',
        width: 42,
        path: [166, 162, 346, 154, 346, 238, 240, 248, 134, 258, 134, 318, 232, 322, 306, 326, 312, 372, 356, 374],
      },
    ],
    sand: { x: 360, y: 384, rx: 40 },
  },
  log: {
    climb: { x: 118, top: 146 },
    chutes: [
      { color: 'wood', width: 40, path: [146, 150, 186, 166, 262, 292, 296, 334, 316, 358, 332, 372, 360, 374] },
    ],
    // The hollow trunk: a rider is inside it between these two places (x), as in the tunnel.
    inside: [176, 288],
    front: true, // the trunk lies over the riders
    sand: { x: 362, y: 384, rx: 38 },
  },
  snail: {
    climb: { x: 118, top: 124 },
    chutes: [
      { color: 'pearl', width: 46, path: [140, 126, 190, 126, 196, 262, 238, 296, 280, 330, 306, 372, 356, 374] },
    ],
    // Through the shell: in at the top, out at its mouth.
    inside: [156, 240],
    sand: { x: 360, y: 384, rx: 40 },
  },
  iceberg: {
    climb: { x: 118, top: 136 },
    chutes: [{ color: 'ice', width: 46, path: [152, 138, 262, 130, 168, 250, 250, 272, 336, 294, 278, 372, 354, 374] }],
    sand: { x: 356, y: 384, rx: 42 },
  },
  honey: {
    climb: { x: 118, top: 148 },
    chutes: [
      { color: 'honey', width: 46, path: [152, 152, 318, 136, 350, 214, 262, 244, 184, 272, 220, 368, 354, 374] },
    ],
    sand: { x: 358, y: 384, rx: 40 },
  },
  feather: {
    climb: { x: 118, top: 142 },
    chutes: [
      { color: 'feather', width: 60, path: [150, 146, 216, 214, 308, 176, 310, 270, 311, 330, 318, 370, 358, 374] },
    ],
    sand: { x: 360, y: 384, rx: 40 },
  },
};

/** The SVG path text of a chute path. */
export function pathText(path) {
  let d = `M${path[0]} ${path[1]}`;
  for (let i = 2; i < path.length; i += 6) d += ` C${path.slice(i, i + 6).join(' ')}`;
  return d;
}

/** Points along a chute path, close together, from the top to the bottom. */
export function pathPoints(path, perPiece = 48) {
  const points = [{ x: path[0], y: path[1] }];
  let x0 = path[0];
  let y0 = path[1];
  for (let i = 2; i < path.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = path.slice(i, i + 6);
    for (let k = 1; k <= perPiece; k++) {
      const t = k / perPiece;
      const u = 1 - t;
      points.push({
        x: u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        y: u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      });
    }
    x0 = x3;
    y0 = y3;
  }
  return points;
}

/**
 * How a slide is used, in cell coordinates:
 *   climb:  { x, base, top } - the ladder: up from the ground at `base` to the platform at `top`
 *   rides:  the points of each chute (the second one is Piko's on the double slide)
 *   land:   where a rider stands up, on the sand
 *   hidden: [from, to] as shares of the first ride's points where the rider is inside a tube
 */
export function slideUse(kind) {
  const s = SLIDES[kind];
  const climb = s.tower
    ? { x: s.tower.x, base: CELL.ground, top: s.tower.top }
    : { x: s.climb?.x ?? s.tree.ladder, base: CELL.ground, top: (s.climb ?? s.tree).top };
  const rides = s.chutes.map((c) => pathPoints(c.path));
  let hidden = null;
  if (s.inside) {
    const within = rides[0].map((p) => p.x >= s.inside[0] && p.x <= s.inside[1]);
    hidden = [within.indexOf(true) / within.length, within.lastIndexOf(true) / within.length];
  }
  if (s.tube) {
    const first = rides[0];
    const tube = pathPoints(s.tube.path);
    const end = tube[tube.length - 1];
    const inside = first.map((p) => p.x <= end.x - 6 && p.x >= s.tube.path[0]);
    hidden = [inside.indexOf(true) / first.length, inside.lastIndexOf(true) / first.length];
  }
  return { climb, rides, land: { x: s.sand.x, y: s.sand.y - 8 }, hidden };
}
