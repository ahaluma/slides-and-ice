import { mix } from '../core/daylight.js';

/**
 * The body of the child and the friend, below the head: legs, shoes, shirt, arms and hands, and
 * the child's backpack. It stands in the light of the landscape (view/natureart.js): light on the
 * upper left, shade on the lower right and under the head.
 *
 * Coordinates are those of the figure's inner `body` (view/paint.js): the head sits at 0, -4 with
 * a radius of 82, the soles stand at about 205. Painted on a canvas and not as an SVG, because the
 * shirt's colour is known only when the figure is placed, and the figure must stand there at once.
 */
export const FIGURE = { x: -70, y: 52, width: 140, height: 160, fine: 2 };

const css = (v, a = 1) => `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
const lighter = (v, t) => css(mix(v, 0xffffff, t));
/** In the shade a colour turns darker and a little blue, not grey. */
const darker = (v, t) => css(mix(v, 0x2b2358, t));

export function paintFigure(c, shirt, backpack) {
  const run = (x0, y0, x1, y1, color, hi = 0.28, low = 0.24) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, lighter(color, hi));
    g.addColorStop(0.45, css(color));
    g.addColorStop(1, darker(color, low));
    return g;
  };
  const block = (x, y, w, h, r, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const oval = (x, y, rx, ry, fill, turn = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    c.fill();
  };
  const stroke = (color, width, draw) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    draw();
    c.stroke();
  };
  c.lineCap = c.lineJoin = 'round';

  // Trousers with a turned-up hem, and shoes with a light sole.
  const jeans = 0x3d6fb6;
  for (const x of [-30, 8]) {
    block(x, 146, 22, 48, 9, run(x - 4, 146, x + 26, 190, jeans, 0.2, 0.3));
    block(x - 1, 181, 24, 9, 4, css(mix(jeans, 0xffffff, 0.35)));
  }
  for (const x of [-19, 21]) {
    oval(x, 198, 18.5, 8.5, '#fff1e2');
    oval(x, 195, 18, 9, run(x - 14, 186, x + 14, 204, 0xe2574c, 0.3, 0.25));
    oval(x - 6, 191, 6, 2.6, 'rgba(255,255,255,.5)', -0.25);
  }
  if (backpack) {
    const bag = 0x7a5bd0;
    block(-64, 70, 46, 76, 18, run(-62, 72, -24, 144, bag, 0.35, 0.25));
    block(-66, 108, 22, 30, 9, run(-66, 108, -44, 138, bag, 0.45, 0.1));
    stroke('rgba(43,35,88,.3)', 2.5, () => {
      c.moveTo(-62, 118);
      c.lineTo(-47, 118);
    });
  }

  // The shirt: the arm in the shade first, the body, then the arm in the light.
  const sleeve = (x, shade) => {
    block(x, 82, 23, 62, 11.5, run(x - 2, 82, x + 26, 142, shirt, shade ? 0.06 : 0.36, shade ? 0.34 : 0.16));
    stroke(darker(shirt, 0.3), 2.5, () => {
      c.moveTo(x + 4, 134);
      c.quadraticCurveTo(x + 11, 138, x + 19, 134);
    });
  };
  const hand = (x) => {
    const g = c.createRadialGradient(x - 4, 142, 1, x, 146, 13);
    g.addColorStop(0, '#ffe3c6');
    g.addColorStop(0.6, '#f6c9a0');
    g.addColorStop(1, '#e0a478');
    oval(x, 146, 12, 12, g);
  };
  hand(47);
  sleeve(35, true);
  c.save();
  c.beginPath();
  c.roundRect(-40, 60, 80, 100, 34);
  c.clip();
  c.fillStyle = run(-34, 70, 36, 156, shirt, 0.34, 0.28);
  c.fillRect(-40, 60, 80, 100);
  // One broad stripe in the shirt's own colour, curved round the belly.
  stroke(darker(shirt, 0.2), 13, () => {
    c.moveTo(-48, 114);
    c.quadraticCurveTo(0, 126, 48, 114);
  });
  // The shadow the head throws on the chest, and the hem.
  const under = c.createLinearGradient(0, 74, 0, 98);
  under.addColorStop(0, 'rgba(43,35,88,.32)');
  under.addColorStop(1, 'rgba(43,35,88,0)');
  c.fillStyle = under;
  c.fillRect(-40, 60, 80, 40);
  stroke(darker(shirt, 0.34), 3, () => {
    c.moveTo(-26, 154);
    c.quadraticCurveTo(0, 160, 26, 154);
  });
  c.restore();
  if (backpack)
    // The strap over the shoulder.
    stroke(css(mix(0x7a5bd0, 0xffffff, 0.12)), 8, () => {
      c.moveTo(-26, 76);
      c.quadraticCurveTo(-18, 98, -33, 122);
    });
  hand(-47);
  sleeve(-58, false);
}

/** The key of the body's texture in this shirt; it is painted when it is asked for first. */
export function figureTexture(textures, shirt, backpack) {
  const key = `figure-${shirt.toString(16)}${backpack ? '-bag' : ''}`;
  if (!textures.exists(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = FIGURE.width * FIGURE.fine;
    canvas.height = FIGURE.height * FIGURE.fine;
    const c = canvas.getContext('2d');
    c.scale(FIGURE.fine, FIGURE.fine);
    c.translate(-FIGURE.x, -FIGURE.y);
    paintFigure(c, shirt, backpack);
    textures.addCanvas(key, canvas);
  }
  return key;
}
