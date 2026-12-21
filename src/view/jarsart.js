import { svg } from './svg.js';
import { AT, BOWL, JAR_SIZES, JAR_WALL, BALL, jars, bowlWidth } from '../obstacles/jars/layout.js';

/**
 * The pictures of the jar automat, as SVG in the drawn style of the other automats: the machine
 * (soft violet, so it is told apart from the yellow egg automat, the blue ball automat and the
 * turquoise flash window) with a dark recess for each jar and a lamp over it, the glass jars from
 * small to large, the shine that lies over the balls in a jar, the bowls and the high shelf.
 * Sizes are in stage pixels (see obstacles/jars/layout.js).
 *
 * Contrast: the balls are red with a dark rim; the inside of a jar and of a bowl is near white, so
 * every ball is seen against white, never against the meadow (docs/ux-guide.md, "Colours").
 */
const EDGE = '#5b3fa0';
const INK = '#12343b';
const GLASS = '#f4fbfd';

/** The machine for `count` jars: 356 x 460, its body starts at 10, 60 and is 336 x 390. */
function machine(count) {
  const m = AT.machine;
  const rel = (x, y) => ({ x: x - m.x + 10, y: y - m.y + 60 });
  let s =
    `<defs><linearGradient id="jm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9ccfb"/><stop offset="1" stop-color="#9f86e6"/></linearGradient></defs>` +
    `<rect x="10" y="60" width="${m.width}" height="390" rx="36" fill="url(#jm)"/>` +
    `<rect x="10" y="60" width="${m.width}" height="390" rx="36" fill="none" stroke="${EDGE}" stroke-width="6"/>` +
    `<rect x="24" y="74" width="24" height="362" rx="12" fill="#fff" opacity=".22"/>` +
    `<rect x="40" y="440" width="60" height="18" rx="8" fill="${EDGE}"/><rect x="${m.width - 70}" y="440" width="60" height="18" rx="8" fill="${EDGE}"/>`;
  for (const j of jars(count)) {
    const w = j.width + 2 * JAR_WALL + 8;
    const top = rel(0, j.top - 40).y;
    const left = rel(j.x, 0).x - w / 2;
    // a dark recess for the jar, the shelf it stands on, the seat of its lamp
    s += `<rect x="${left}" y="${top}" width="${w}" height="${rel(0, AT.jarFloor).y - top + 6}" rx="16" fill="${INK}" opacity=".85"/>`;
    s += `<rect x="${left - 4}" y="${rel(0, AT.jarFloor).y - 2}" width="${w + 8}" height="14" rx="7" fill="#ffd23c" stroke="#e7a90f" stroke-width="4"/>`;
    s += `<circle cx="${left + w / 2}" cy="${top - 18}" r="17" fill="${INK}"/>`;
  }
  return svg(m.width + 20, 460, s);
}

/** The lamp over a jar: off (dark grey) or on (warm yellow). 32 x 32. */
const lamp = (on) =>
  svg(
    32,
    32,
    `<circle cx="16" cy="16" r="13" fill="${on ? 'url(#lamp)' : '#7d8a91'}" stroke="${INK}" stroke-width="3"/>` +
      (on ? `<circle cx="12" cy="11" r="4" fill="#fff" opacity=".8"/>` : ''),
  );

/** The picture size of a jar of `size`: the inside, the glass around it and the rim. */
export const jarPicture = (size) => {
  const s = JAR_SIZES[size];
  const inner = s.cols * BALL.jar + 12;
  return { width: inner + 2 * JAR_WALL + 8, height: s.height + JAR_WALL + 12, bottom: s.height + JAR_WALL + 6 };
};

/** A glass jar, the part behind the balls: white inside, thick dark glass edge, a rim at the mouth. Its bottom middle at jarPicture.bottom. */
function jar(size) {
  const p = jarPicture(size);
  const w = p.width - 8;
  const x = 4;
  const top = 10;
  const h = p.bottom - top;
  return svg(
    p.width,
    p.height,
    `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="14" fill="${GLASS}" stroke="${INK}" stroke-width="5"/>` +
      `<rect x="${x - 3}" y="${top - 6}" width="${w + 6}" height="12" rx="6" fill="#c5e6ef" stroke="${INK}" stroke-width="4"/>`,
  );
}

/** The shine of the glass, over the balls. */
function shine(size) {
  const p = jarPicture(size);
  return svg(
    p.width,
    p.height,
    `<rect x="${12}" y="${18}" width="9" height="${p.bottom - 34}" rx="4.5" fill="#fff" opacity=".55"/><rect x="${p.width - 20}" y="${24}" width="5" height="${p.bottom - 50}" rx="2.5" fill="#fff" opacity=".35"/>`,
  );
}

/** The picture of a bowl, one of `count`. */
export const bowlPicture = (count) => ({
  width: bowlWidth(count) + 8,
  height: BOWL.height + 8,
  bottom: BOWL.height + 4,
});
export const bowlKey = (count) => `jars-bowl-${count}`;

/** An empty bowl: a low wooden tray, light inside so the red balls stand out. Its bottom middle at bowlPicture(count).bottom. */
function bowl(count) {
  const pic = bowlPicture(count);
  const cx = pic.width / 2;
  const b = pic.bottom;
  const w = bowlWidth(count);
  return svg(
    pic.width,
    pic.height,
    `<ellipse cx="${cx}" cy="${b + 1}" rx="${w * 0.44}" ry="4" fill="#000" opacity=".15"/>` +
      `<path d="M${cx - w / 2} ${b - 66} L${cx + w / 2} ${b - 66} L${cx + w / 2 - 10} ${b} L${cx - w / 2 + 10} ${b}Z" fill="#fff7e6" stroke="#8a5a2f" stroke-width="4" stroke-linejoin="round"/>` +
      `<rect x="${cx - w / 2 + 6}" y="${b - 11}" width="${w - 12}" height="11" rx="5" fill="url(#wood)" stroke="#8a5a2f" stroke-width="3"/>`,
  );
}

export const machineKey = (count) => `jars-machine-${count}`;

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function jarsTextures(params) {
  const count = params.jars.length;
  const out = {
    [machineKey(count)]: machine(count),
    // A ring that marks a ball while Piko counts: thick yellow with a dark edge, seen on white.
    'jars-ring': svg(
      30,
      30,
      `<circle cx="15" cy="15" r="12" fill="none" stroke="${INK}" stroke-width="7"/><circle cx="15" cy="15" r="12" fill="none" stroke="#ffeb3b" stroke-width="4"/>`,
    ),
    [bowlKey(count)]: bowl(count),
    'jars-lamp-off': lamp(false),
    'jars-lamp-on': lamp(true),
  };
  for (const size of Object.keys(JAR_SIZES)) {
    out[`jars-jar-${size}`] = jar(size);
    out[`jars-shine-${size}`] = shine(size);
  }
  return out;
}
