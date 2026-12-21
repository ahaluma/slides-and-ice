import { svg } from './svg.js';

/**
 * Trees, bushes and clouds, painted with one light: it comes from the upper left, so every crown
 * is light there, dark at the lower right, and throws its shadow to the right. Used by the map and
 * the close-ups (as textures, view/paint.js) and by the landing page (as plain SVG, ui/scenery.js).
 *
 * Each picture is drawn around its foot point 0, 0; `box` is its viewBox [x, y, width, height].
 * Scenery only: soft greens and blossom, never a task colour (docs/ux-guide.md, "Scenery").
 */

const shadow = (cx, cy, rx, ry) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#1d5a2a" opacity=".13"/><ellipse cx="${cx - rx * 0.16}" cy="${cy}" rx="${rx * 0.72}" ry="${ry * 0.7}" fill="#1d5a2a" opacity=".16"/>`;

/** Light and shade over a whole crown: one gradient across all of its circles. */
const light = (id, [x, y, r], [hi, mid, low]) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></radialGradient>`;

const TRUNK =
  '<linearGradient id="na-trunk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#bd8550"/><stop offset="1" stop-color="#855630"/></linearGradient>';

const blobs = (list, fill, extra = '') =>
  list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra}/>`).join('');

/** Short curved strokes, as a brush leaves them: leaves in the light, or in the shade. */
const dabs = (list, color, opacity) =>
  `<path d="${list.map(([x, y, w]) => `M${x} ${y}q${w / 2} ${-w * 0.45} ${w} 0`).join('')}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" opacity="${opacity}"/>`;

/** A broad tree. `colors`: the crown in the light, its own colour, and in the shade. */
function broad(id, colors, [hiDab, lowDab]) {
  const crown = [
    [0, -92, 42],
    [-31, -70, 28],
    [31, -70, 29],
    [-20, -106, 26],
    [22, -106, 25],
    [2, -62, 27],
  ];
  return (
    `<defs>${TRUNK}${light(id, [-20, -114, 96], colors)}</defs>` +
    shadow(14, 3, 48, 11) +
    '<path d="M-8 3 C-5 -18 -6 -34 -9 -52 H9 C6 -34 6 -18 10 3 Q0 7 -8 3Z" fill="url(#na-trunk)"/>' +
    `<path d="M-7 -46 Q0 -34 8 -46 V-56 H-8Z" fill="#6d4526" opacity=".45"/>` +
    blobs(crown, `url(#${id})`) +
    dabs(
      [
        [-40, -78, 14],
        [-30, -100, 15],
        [-12, -118, 16],
        [-10, -92, 13],
        [12, -108, 12],
      ],
      hiDab,
      0.75,
    ) +
    dabs(
      [
        [8, -72, 14],
        [26, -58, 13],
        [30, -84, 13],
        [-14, -58, 12],
      ],
      lowDab,
      0.4,
    )
  );
}

/** A slender tree with a tall crown, as a poplar or a young birch. */
function slender() {
  const crown = [
    [0, -128, 22],
    [-9, -104, 26],
    [10, -100, 26],
    [-13, -76, 26],
    [14, -72, 27],
    [0, -60, 24],
  ];
  return (
    `<defs>${TRUNK}${light('na-slender', [-14, -128, 98], ['#c4eb8d', '#72c063', '#3d9058'])}</defs>` +
    shadow(12, 3, 36, 9) +
    '<path d="M-6 3 C-4 -14 -4 -30 -6 -44 H6 C5 -30 4 -14 7 3 Q0 6 -6 3Z" fill="url(#na-trunk)"/>' +
    blobs(crown, 'url(#na-slender)') +
    dabs(
      [
        [-14, -132, 13],
        [-26, -104, 13],
        [-30, -78, 13],
        [-6, -112, 12],
        [-10, -84, 12],
      ],
      '#e0f7b4',
      0.7,
    ) +
    dabs(
      [
        [10, -84, 13],
        [16, -62, 13],
        [8, -112, 10],
      ],
      '#2f7a4c',
      0.4,
    )
  );
}

/** A fir: four soft tiers, each lit from the left and dark under the one above. */
function fir() {
  let s = `<defs>${TRUNK}<linearGradient id="na-fir" gradientUnits="userSpaceOnUse" x1="-46" y1="-90" x2="50" y2="-50"><stop offset="0" stop-color="#7fce93"/><stop offset=".45" stop-color="#45a171"/><stop offset="1" stop-color="#28755a"/></linearGradient></defs>`;
  s += shadow(12, 3, 42, 10);
  s += '<rect x="-7" y="-26" width="14" height="30" rx="5" fill="url(#na-trunk)"/>';
  for (const [top, half, bottom] of [
    [-104, 52, -20],
    [-124, 44, -52],
    [-142, 35, -82],
    [-160, 25, -110],
  ]) {
    const c = half * 0.42;
    s += `<path d="M0 ${top} C${c * 0.4} ${top + 30} ${half * 0.7} ${bottom - 18} ${half} ${bottom - 4} Q${half - 2} ${bottom + 5} ${half * 0.55} ${bottom + 2} Q0 ${bottom + 12} ${-half * 0.55} ${bottom + 2} Q${-half + 2} ${bottom + 5} ${-half} ${bottom - 4} C${-half * 0.7} ${bottom - 18} ${-c * 0.4} ${top + 30} 0 ${top}Z" fill="url(#na-fir)"/>`;
    s += `<path d="M${-half * 0.8} ${bottom - 7} Q${-half * 0.35} ${bottom - 20} ${-half * 0.12} ${top + 34}" fill="none" stroke="#b5e8b4" stroke-width="3.5" stroke-linecap="round" opacity=".55"/>`;
    s += `<path d="M${-half * 0.55} ${bottom + 2} Q0 ${bottom + 12} ${half * 0.55} ${bottom + 2}" fill="none" stroke="#1f5f49" stroke-width="3" stroke-linecap="round" opacity=".35"/>`;
  }
  return s;
}

function bush() {
  return (
    `<defs>${light('na-bush', [-16, -36, 66], ['#b9e884', '#5fb862', '#358a4c'])}</defs>` +
    shadow(8, 7, 46, 9) +
    blobs(
      [
        [-24, -7, 19],
        [22, -8, 22],
        [-2, -20, 25],
        [2, -3, 16],
      ],
      'url(#na-bush)',
    ) +
    dabs(
      [
        [-36, -12, 12],
        [-18, -32, 14],
        [-6, -18, 11],
      ],
      '#dcf6ae',
      0.7,
    ) +
    dabs(
      [
        [14, -6, 13],
        [6, -26, 10],
      ],
      '#2b7441',
      0.4,
    )
  );
}

/** A heap cloud: white in the light, a breath of blue at its flat foot. */
function cloud(id, puffs) {
  return (
    `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="-66" x2="0" y2="26"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#fbfdff"/><stop offset="1" stop-color="#cfe6f6"/></linearGradient>` +
    `<radialGradient id="${id}-p"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#ffffff" stop-opacity=".8"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient></defs>` +
    `<rect x="-78" y="-8" width="156" height="32" rx="16" fill="url(#${id})"/>` +
    blobs(puffs, `url(#${id})`) +
    puffs
      .map(([x, y, r]) => `<circle cx="${x - r * 0.2}" cy="${y - r * 0.25}" r="${r * 0.8}" fill="url(#${id}-p)"/>`)
      .join('')
  );
}

/** Every picture: its drawing and its viewBox. */
export const NATURE = {
  tree: {
    body: broad('na-leaf', ['#bdea84', '#62ba60', '#33874b'], ['#dcf6ac', '#286f3e']),
    box: [-66, -140, 132, 158],
  },
  slender: { body: slender(), box: [-44, -156, 92, 172] },
  blossom: {
    body: broad('na-blossom', ['#fff3f6', '#f9cbd8', '#dd9bb6'], ['#ffffff', '#b9708f']),
    box: [-66, -140, 132, 158],
  },
  pine: { body: fir(), box: [-58, -166, 116, 182] },
  bush: { body: bush(), box: [-48, -52, 106, 72] },
  cloud: {
    body: cloud('na-cloud', [
      [-36, -14, 26],
      [2, -30, 35],
      [40, -12, 25],
    ]),
    box: [-82, -70, 164, 98],
  },
  wisp: {
    body: cloud('na-wisp', [
      [-44, -6, 17],
      [-14, -16, 24],
      [22, -8, 20],
      [48, 0, 15],
    ]),
    box: [-82, -70, 164, 98],
  },
  sun: {
    body:
      '<defs><radialGradient id="na-halo"><stop offset=".2" stop-color="#fff6c4" stop-opacity=".95"/><stop offset=".45" stop-color="#fff0b0" stop-opacity=".42"/><stop offset="1" stop-color="#fff3c8" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="na-disc" cx=".4" cy=".36" r=".7"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffdf6b"/></radialGradient></defs>' +
      '<circle r="200" fill="url(#na-halo)"/><circle r="50" fill="url(#na-disc)"/>',
    box: [-200, -200, 400, 400],
  },
};

export const natureKey = (name) => `na-${name}`;

/** The pictures as { key: svg } for makeTextures. */
export function natureTextures() {
  return Object.fromEntries(
    Object.entries(NATURE).map(([name, { body, box }]) => [natureKey(name), svg(box[2], box[3], body, box.join(' '))]),
  );
}
