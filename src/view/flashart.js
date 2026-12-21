import { svg } from './svg.js';
import { CUP, cupDots } from '../obstacles/flash/layout.js';

/**
 * The pictures of the flash window, as SVG in the drawn style of the ball automat: the machine
 * (turquoise, so it is told apart from the blue ball automat and stands out from the meadow),
 * the flap of its window, the eye, the bench, and the cups with their amount. Sizes are in stage
 * pixels (see obstacles/flash/layout.js). The balls are the red balls of the ball automat.
 */
const EDGE = '#16707d';
export const CUP_PICTURE = { width: CUP.width + 12, height: CUP.height + 8, bottom: CUP.height + 4 };
const DOT = '#ef3b2f';

/** The machine: 250 x 460; its body starts at 10, 60 and is 230 x 390. The eye sits on its top. */
function machine() {
  return svg(
    250,
    460,
    `<defs><linearGradient id="fm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fe3dc"/><stop offset="1" stop-color="#1f9fb0"/></linearGradient></defs>` +
      // the seat of the eye, on top
      `<rect x="111" y="40" width="28" height="30" rx="8" fill="${EDGE}"/><circle cx="125" cy="40" r="40" fill="#12343b"/>` +
      `<rect x="10" y="60" width="230" height="390" rx="36" fill="url(#fm)"/>` +
      `<rect x="10" y="60" width="230" height="390" rx="36" fill="none" stroke="${EDGE}" stroke-width="6"/>` +
      `<rect x="24" y="74" width="24" height="362" rx="12" fill="#fff" opacity=".16"/>` +
      `<rect x="30" y="440" width="50" height="18" rx="8" fill="${EDGE}"/><rect x="170" y="440" width="50" height="18" rx="8" fill="${EDGE}"/>` +
      // the window: a dark frame and a light inside, the flap lies over it
      `<rect x="22" y="74" width="206" height="186" rx="22" fill="#12343b"/><rect x="32" y="84" width="186" height="166" rx="16" fill="#fffbe8"/>` +
      // the place for the cup: a dark recess with a little shelf
      `<rect x="65" y="276" width="120" height="152" rx="20" fill="#12343b"/><rect x="72" y="283" width="106" height="138" rx="15" fill="#2a5560"/>` +
      `<rect x="66" y="410" width="118" height="16" rx="8" fill="#ffd23c" stroke="#e7a90f" stroke-width="4"/>`,
  );
}

/** The flap of the window: orange slats. It hangs from the top of the window. */
const flap = () =>
  svg(
    186,
    166,
    `<rect width="186" height="166" rx="16" fill="#ffb02e"/>` +
      [0, 1, 2, 3, 4]
        .map((k) => `<rect x="10" y="${10 + k * 30}" width="166" height="20" rx="8" fill="#ffd36b"/>`)
        .join('') +
      `<rect y="152" width="186" height="14" rx="7" fill="#d97f12"/>`,
  );

/** The eye: tap it and the window opens once more. 76 x 76. */
export const eye = () =>
  svg(
    76,
    76,
    `<circle cx="38" cy="38" r="36" fill="#fff"/><path d="M12 38 Q38 12 64 38 Q38 64 12 38Z" fill="#fff" stroke="#12343b" stroke-width="5" stroke-linejoin="round"/>` +
      `<circle cx="38" cy="38" r="11" fill="#12343b"/><circle cx="34" cy="34" r="3.5" fill="#fff"/>`,
  );

/** The high shelf the cups stand on: 480 x 232, its board on top at 4, its posts down to the ground. */
const bench = () =>
  svg(
    480,
    232,
    `<rect x="14" y="14" width="18" height="218" rx="6" fill="#9a6a36"/><rect x="448" y="14" width="18" height="218" rx="6" fill="#9a6a36"/>` +
      `<rect x="2" y="4" width="476" height="22" rx="11" fill="url(#wood)" stroke="#8a5a2f" stroke-width="4"/>`,
  );

/** A hand that shows `n` fingers (1 to 5), drawn around (cx, cy): raised fingers are long, folded ones only knuckles. */
export function hand(n, cx, cy) {
  const skin = '#ffcf9e';
  const line = '#b4703f';
  // index, middle, ring, little finger: x, length when up
  const fingers = [
    [-19, 34],
    [-4, 38],
    [11, 34],
    [25, 27],
  ];
  let s = `<g transform="translate(${cx} ${cy}) scale(1.12)">`;
  fingers.forEach(([x, len], i) => {
    const up = i < Math.min(n, 4);
    const h = up ? len : 6;
    s += `<rect x="${x - 6}" y="${-14 - h}" width="12" height="${h + 10}" rx="6" fill="${skin}" stroke="${line}" stroke-width="3"/>`;
  });
  s += `<rect x="-24" y="-17" width="55" height="38" rx="15" fill="${skin}" stroke="${line}" stroke-width="3"/>`;
  // the thumb: out to the side when it counts, folded across the palm when not
  s +=
    n >= 5
      ? `<rect x="-46" y="-9" width="28" height="13" rx="6.5" fill="${skin}" stroke="${line}" stroke-width="3" transform="rotate(-35 -20 -3)"/>`
      : `<rect x="-20" y="0" width="26" height="12" rx="6" fill="${skin}" stroke="${line}" stroke-width="3"/>`;
  return s + '</g>';
}

/** A cup with its amount: CUP_PICTURE in size, the cup's bottom middle at its `bottom`. */
function cup(look, n) {
  const w = CUP.width;
  const h = CUP.height;
  const cx = CUP_PICTURE.width / 2;
  const bottom = CUP_PICTURE.bottom;
  let s = `<ellipse cx="${cx}" cy="${bottom + 1}" rx="${w * 0.4}" ry="4" fill="#000" opacity=".15"/>`;
  s += `<path d="M${cx - w / 2} ${bottom - h} L${cx + w / 2} ${bottom - h} L${cx + w / 2 - 9} ${bottom} L${cx - w / 2 + 9} ${bottom}Z" fill="#fff" stroke="#9db8c0" stroke-width="5" stroke-linejoin="round"/>`;
  s += `<rect x="${cx - w / 2 - 3}" y="${bottom - h - 3}" width="${w + 6}" height="10" rx="5" fill="#e3eef2" stroke="#9db8c0" stroke-width="3"/>`;
  if (look === 'fingers')
    s +=
      `<g transform="translate(${cx} ${bottom - h * 0.32}) scale(1.2) translate(${-cx} ${-(bottom - h * 0.32)})">` +
      hand(n, cx + 2, bottom - h * 0.32) +
      '</g>';
  else
    for (const d of cupDots(look, n)) s += `<circle cx="${cx + d.x}" cy="${bottom + d.y}" r="${d.r}" fill="${DOT}"/>`;
  return svg(CUP_PICTURE.width, CUP_PICTURE.height, s);
}

export const cupKey = (look, n) => `flash-cup-${look}-${n}`;

const pictures = {
  'flash-machine': machine,
  'flash-flap': flap,
  'flash-eye': eye,
  'flash-bench': bench,
  // A dot of a cup, when the cup's amount pairs up with the balls.
  'flash-dot': () => svg(24, 24, `<circle cx="12" cy="12" r="11" fill="${DOT}" stroke="#fff" stroke-width="2"/>`),
};

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function flashTextures(params) {
  const out = Object.fromEntries(Object.entries(pictures).map(([key, make]) => [key, make()]));
  for (const n of params.cups.amounts) out[cupKey(params.cups.look, n)] = cup(params.cups.look, n);
  return out;
}
