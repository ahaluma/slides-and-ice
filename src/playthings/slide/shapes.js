/**
 * The eight slides, as shapes without pictures. A slide is drawn in a cell of 400 x 450 with the
 * ground at y = 372: a tower (or the tree house) to climb, one or two chutes to ride, and sand
 * to land on. The pictures (view/slideart.js) and the ride (who is where on the chute) are both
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
    : { x: s.tree.ladder, base: CELL.ground, top: s.tree.top };
  const rides = s.chutes.map((c) => pathPoints(c.path));
  let hidden = null;
  if (s.tube) {
    const first = rides[0];
    const tube = pathPoints(s.tube.path);
    const end = tube[tube.length - 1];
    const inside = first.map((p) => p.x <= end.x - 6 && p.x >= s.tube.path[0]);
    hidden = [inside.indexOf(true) / first.length, inside.lastIndexOf(true) / first.length];
  }
  return { climb, rides, land: { x: s.sand.x, y: s.sand.y - 8 }, hidden };
}
