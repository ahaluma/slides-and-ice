// A stage on a screen held upright. Its picture is 1280 x 720; fitted whole into a narrow screen, things would
// be too small for a finger. So there the stage shows only the part a question uses, and the number cards and
// buttons stand above it, in rows of five and big enough to tap (kit.js, `fit`).

// The part each step uses: left and right edge in stage pixels, with a small margin. Measured on the built
// game at every level. A step that is not listed uses (nearly) the whole width.
const WHOLE = [30, 1250];
const PARTS = {
  'bd-stage': { next: [300, 980], gap: [250, 1030], copy: [300, 980], transfer: [300, 980] },
  'bk-stage': { chance: [285, 995], mirror: [320, 960], solids: [100, 1190] },
  'bs-stage': { clock: [250, 1190], path: [35, 1235] },
  'bt-stage': { diff: [220, 1060], fives: [300, 980], glance: [300, 980], guess: [310, 970], keep: [85, 1195] },
  'mc-stage': { money: [0, 970], numeral: [310, 970] },
  'tr-stage': { order: [90, 1195], ordinal: [110, 1170] },
  'wb-stage': { fit: [310, 970], order: [190, 1180], pour: [90, 1075], reach: [230, 1030] },
};

export const partOf = (cls, step) => {
  const [from, to] = PARTS[cls]?.[step] ?? WHOLE;
  return { from, to };
};

export const PER_ROW = 5; // number cards in a row, like the fives of the ten frame
const TILE = 116; // a number card with its gap
const ROW_WIDTH = PER_ROW * TILE - 16;
// Above the picture: room for the cards. Together with the picture this is always on the screen.
const ABOVE = 190;

// How the stage lies on a screen of w x h: its scale, the middle of what it shows (cx, cy), and `big`, how much
// bigger the cards and buttons are drawn where the part is wide and so the scale small. In landscape: all of it.
export function stageFit({ w, h, W, H, part }) {
  if (h <= w) return { upright: false, scale: Math.min(w / W, h / H), cx: W / 2, cy: H / 2, big: 1 };
  const width = part.to - part.from;
  return {
    upright: true,
    scale: Math.min(w / width, h / (H + ABOVE)),
    cx: (part.from + part.to) / 2,
    cy: (H - ABOVE) / 2,
    big: Math.max(1, (width - 60) / ROW_WIDTH),
  };
}
