import { dotsOf } from '../core/icechoice.js';
import { EDGE } from './place.js';

/**
 * The pictures of the playground's games (src/playground), drawn in code: a shape, a digit or
 * dots, centred at 0, 0 in a box of `size`. Every shape has a dark edge, so the yellow one shows
 * on a white card too.
 */
const INK = '#12343b';
const FONT = 'Arial Rounded MT Bold, Arial, sans-serif';

const hex = (css) => parseInt(css.slice(1), 16);

function polygon(n, r, turn = -Math.PI / 2) {
  return Array.from({ length: n }, (_, i) => ({
    x: Math.cos(turn + (i * 2 * Math.PI) / n) * r,
    y: Math.sin(turn + (i * 2 * Math.PI) / n) * r,
  }));
}

/** The outline of a shape in a box of 1 (from -0.5 to 0.5), as points; the circle is drawn on its own. */
export function shapePoints(shape) {
  switch (shape) {
    case 'square':
      return [
        { x: -0.37, y: -0.37 },
        { x: 0.37, y: -0.37 },
        { x: 0.37, y: 0.37 },
        { x: -0.37, y: 0.37 },
      ];
    case 'triangle':
      return [
        { x: 0, y: -0.43 },
        { x: 0.46, y: 0.37 },
        { x: -0.46, y: 0.37 },
      ];
    case 'star':
      return Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 0.2 : 0.48;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r + 0.03 };
      });
    case 'heart':
      return Array.from({ length: 40 }, (_, i) => {
        const t = (i / 40) * Math.PI * 2;
        return {
          x: (16 * Math.sin(t) ** 3) / 34,
          y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 34 - 0.02,
        };
      });
    case 'diamond':
      return [
        { x: 0, y: -0.48 },
        { x: 0.34, y: 0 },
        { x: 0, y: 0.48 },
        { x: -0.34, y: 0 },
      ];
    case 'hexagon':
      return polygon(6, 0.44, 0);
    case 'cross': {
      const a = 0.15;
      const b = 0.44;
      return [
        [-a, -b],
        [a, -b],
        [a, -a],
        [b, -a],
        [b, a],
        [a, a],
        [a, b],
        [-a, b],
        [-a, a],
        [-b, a],
        [-b, -a],
        [-a, -a],
      ].map(([x, y]) => ({ x, y }));
    }
    default:
      return null;
  }
}

/** A card's face: a symbol ({ shape | digit, color }) or { dots: n }, in a box of `size`. Returns a container. */
export function drawFace(scene, face, size) {
  const parts = [];
  if (face.digit) {
    parts.push(
      scene.add
        .text(0, 0, String(face.digit), {
          fontFamily: FONT,
          fontSize: `${Math.round(size * 0.82)}px`,
          fontStyle: 'bold',
          color: face.color,
          stroke: INK,
          strokeThickness: Math.max(4, size * 0.06),
        })
        .setOrigin(0.5, 0.5),
    );
  } else if (face.dots) {
    const g = scene.add.graphics();
    const w = size * 0.92;
    const h = face.dots > 5 ? size * 0.5 : size * 0.3;
    g.fillStyle(EDGE, 1);
    for (const d of dotsOf(face.dots)) g.fillCircle(-w / 2 + d.x * w, -h / 2 + d.y * h, size * 0.075);
    parts.push(g);
  } else {
    const g = scene.add.graphics();
    g.fillStyle(hex(face.color), 1);
    g.lineStyle(Math.max(3, size * 0.035), EDGE, 1);
    if (face.shape === 'circle') {
      g.fillCircle(0, 0, size * 0.42);
      g.strokeCircle(0, 0, size * 0.42);
    } else {
      const pts = shapePoints(face.shape).map((p) => ({ x: p.x * size, y: p.y * size }));
      g.fillPoints(pts, true);
      g.strokePoints(pts, true, true);
    }
    parts.push(g);
  }
  return scene.add.container(0, 0, parts);
}

/** Stars for a level button: 1, 2 or 3 in a row. */
export function drawStars(scene, n, size) {
  const g = scene.add.graphics();
  const pts = shapePoints('star');
  for (let i = 0; i < n; i++) {
    const cx = (i - (n - 1) / 2) * size * 0.95;
    const at = pts.map((p) => ({ x: cx + p.x * size, y: p.y * size }));
    g.fillStyle(0xffc21a, 1);
    g.fillPoints(at, true);
    g.lineStyle(3, EDGE, 1);
    g.strokePoints(at, true, true);
  }
  return g;
}
