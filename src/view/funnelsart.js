import { svg } from './svg.js';
import { AT } from '../obstacles/funnels/layout.js';

/**
 * The pictures of the two-funnel automat, in the drawn style of the ball automat: an orange body
 * (so it stands out from the meadow and from the blue ball automat) with two funnels, two glass
 * tubes that meet in a shared glass box, a display and the seat of the button. The balls are blue,
 * which shows well on orange. Sizes are in stage pixels (see obstacles/funnels/layout.js).
 */
const EDGE = '#b9481d';

/** The machine: its body is AT.machine, drawn 10 in from the picture's top left corner. */
function machine() {
  const m = AT.machine;
  const X = (x) => x - m.x + 10;
  const Y = (y) => y - m.y + 10;
  const w = m.width;
  const h = m.height;
  const tube = (side, inner) => {
    const f = AT.funnels[side];
    const d = `M${X(f.x)} ${Y(f.y + 20)} V${Y(330)} Q${X(f.x)} ${Y(360)} ${X(f.x + inner * 46)} ${Y(AT.box.y + 6)}`;
    return `<path d="${d}" fill="none" stroke="#0f2c33" stroke-width="40" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#e9fbff" stroke-width="30" stroke-linecap="round"/>`;
  };
  const d = AT.display;
  const b = AT.box;
  const k = AT.button;
  return svg(
    w + 20,
    h + 30,
    `<defs><linearGradient id="tm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb36b"/><stop offset="1" stop-color="#ef6f3a"/></linearGradient></defs>` +
      `<rect x="10" y="10" width="${w}" height="${h}" rx="36" fill="url(#tm)"/>` +
      `<rect x="10" y="10" width="${w}" height="${h}" rx="36" fill="none" stroke="${EDGE}" stroke-width="6"/>` +
      `<rect x="24" y="24" width="24" height="${h - 28}" rx="12" fill="#fff" opacity=".18"/>` +
      `<rect x="36" y="${h}" width="50" height="18" rx="8" fill="${EDGE}"/><rect x="${w - 66}" y="${h}" width="50" height="18" rx="8" fill="${EDGE}"/>` +
      tube('left', 1) +
      tube('right', -1) +
      // the display of the whole
      `<rect x="${X(d.x) - 5}" y="${Y(d.y) - 5}" width="${d.width + 10}" height="${d.height + 10}" rx="16" fill="#12343b"/><rect x="${X(d.x)}" y="${Y(d.y)}" width="${d.width}" height="${d.height}" rx="12" fill="#fffbe8"/>` +
      // the shared box
      `<rect x="${X(b.x) - 8}" y="${Y(b.y) - 8}" width="${b.width + 16}" height="${b.height + 16}" rx="24" fill="#0f2c33"/><rect x="${X(b.x)}" y="${Y(b.y)}" width="${b.width}" height="${b.height}" rx="18" fill="#e9fbff"/>` +
      // the seat of the button
      `<circle cx="${X(k.x)}" cy="${Y(k.y) + 6}" r="44" fill="#12343b"/><circle cx="${X(k.x)}" cy="${Y(k.y)}" r="44" fill="#e9eef0"/>`,
  );
}

const pictures = {
  'funnels-machine': machine,
  'funnels-ball': () =>
    svg(
      48,
      48,
      `<defs><radialGradient id="bb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#9fd2ff"/><stop offset=".55" stop-color="#2f8fe6"/><stop offset="1" stop-color="#1c5fb0"/></radialGradient></defs>` +
        `<circle cx="24" cy="24" r="22" fill="url(#bb)"/><circle cx="17" cy="16" r="6" fill="#fff" opacity=".8"/>`,
    ),
  // An empty place in the box: a soft dashed ring.
  'funnels-place': () =>
    svg(
      40,
      40,
      '<circle cx="20" cy="20" r="15" fill="none" stroke="#9db8c0" stroke-width="3" stroke-dasharray="5 5"/>',
    ),
  // The glass of the box, over the balls.
  'funnels-glass': () =>
    svg(
      AT.box.width,
      AT.box.height,
      `<rect width="${AT.box.width}" height="${AT.box.height}" rx="18" fill="url(#glass)"/>`,
    ),
  // A sign on a post (put together: what a funnel wants), 132 x 120; the board's middle at 66, 44. Its post ends on the funnel's rim.
  'funnels-sign': () =>
    svg(
      132,
      120,
      '<rect x="60" y="70" width="12" height="50" rx="5" fill="#9a6a36"/><rect x="4" y="4" width="124" height="80" rx="16" fill="#fff" stroke="#2d5b6b" stroke-width="6"/>',
    ),
  // The board of the split to make, over the funnels, 250 x 140; its middle at 125, 60.
  'funnels-board': () =>
    svg(
      250,
      140,
      '<rect x="119" y="114" width="12" height="26" rx="5" fill="#9a6a36"/><rect x="4" y="4" width="242" height="112" rx="18" fill="#fff" stroke="#2d5b6b" stroke-width="6"/>' +
        '<path d="M125 16 V104" stroke="#2d5b6b" stroke-width="6" stroke-linecap="round"/>',
    ),
};

/** The textures of the two-funnel automat, as { key: svg } for makeTextures. */
export function funnelsTextures() {
  return Object.fromEntries(Object.entries(pictures).map(([key, make]) => [key, make()]));
}
