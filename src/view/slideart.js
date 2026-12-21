import { svg } from './svg.js';
import { SLIDES, CELL, pathText } from '../playthings/slide/shapes.js';
import { NATURE_SLIDES, NATURE_COLORS } from './natureslides.js';

/** The colours of a chute: light, strong, shadow. */
const PAL = {
  violet: ['#b68cff', '#ff7fc2', '#8a5fd6'],
  sun: ['#ffd84d', '#ff9d2e', '#d97f12'],
  sea: ['#6fd6f5', '#3f8fe6', '#2c6fbd'],
  mint: ['#8fe6a8', '#2fb5a0', '#1f8f80'],
  coral: ['#ff9f7a', '#f0523f', '#c53a2a'],
  lime: ['#d6f06a', '#7fce3f', '#5aa62c'],
  sky: ['#a9c8ff', '#6f7fe6', '#4f5cc0'],
  ...NATURE_COLORS,
};

const grad = (name) =>
  `<linearGradient id="g-${name}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${PAL[name][0]}"/><stop offset="1" stop-color="${PAL[name][1]}"/></linearGradient>`;

function tower({ x, top, roof, width: w = 92 }) {
  const base = CELL.ground;
  let s = `<ellipse cx="${x}" cy="${base + 6}" rx="${w * 0.8}" ry="11" fill="#1d5a2a" opacity=".22"/>`;
  for (const lx of [x - w / 2, x + w / 2 - 14])
    s += `<rect x="${lx}" y="${top - 62}" width="14" height="${base - top + 62}" rx="6" fill="url(#wood)"/>`;
  const n = Math.floor((base - top) / 30);
  for (let i = 1; i <= n; i++)
    s += `<rect x="${x - w / 2 + 10}" y="${top + (i * (base - top)) / (n + 1) - 5}" width="${w - 20}" height="10" rx="5" fill="#f0c088"/>`;
  s += `<rect x="${x - w / 2 - 10}" y="${top}" width="${w + 20}" height="16" rx="8" fill="#c98a4c"/><rect x="${x - w / 2 - 10}" y="${top}" width="${w + 20}" height="6" rx="3" fill="#e7b077"/>`;
  s += `<rect x="${x - w / 2 - 6}" y="${top - 40}" width="${w + 12}" height="7" rx="3" fill="#e7b077"/>`;
  s += `<path d="M${x - w / 2 - 22} ${top - 62} L${x} ${top - 118} L${x + w / 2 + 22} ${top - 62}Z" fill="${roof}" stroke="${roof}" stroke-width="12" stroke-linejoin="round"/>`;
  s += `<path d="M${x} ${top - 124} v-26" stroke="#b9783f" stroke-width="5" stroke-linecap="round"/><path d="M${x + 2} ${top - 150} q18 4 30 -3 q-12 15 -30 12Z" fill="#ffd84d"/>`;
  return s;
}

function tree() {
  const B = CELL.ground;
  let s = `<ellipse cx="110" cy="${B + 6}" rx="80" ry="12" fill="#1d5a2a" opacity=".22"/>`;
  s += `<path d="M92 ${B} C98 300 96 250 88 200 L134 200 C126 250 124 300 132 ${B}Z" fill="#a8703f"/>`;
  s += `<path d="M104 ${B - 10} C108 300 106 260 102 210" stroke="#8a5a2f" stroke-width="5" fill="none" opacity=".6"/>`;
  // One light over the whole crown, from the upper left (as view/natureart.js); it stays inside the cell.
  s +=
    '<defs><radialGradient id="crown" gradientUnits="userSpaceOnUse" cx="74" cy="34" r="190"><stop offset="0" stop-color="#bdea84"/><stop offset=".45" stop-color="#62ba60"/><stop offset="1" stop-color="#33874b"/></radialGradient></defs>';
  for (const [cx, cy, r] of [
    [64, 120, 60],
    [160, 120, 66],
    [110, 72, 68],
    [46, 168, 42],
    [196, 172, 46],
    [120, 120, 60],
  ])
    s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#crown)"/>`;
  s +=
    '<path d="M66 40 q10 -12 22 -2 M94 22 q10 -12 22 -2 M30 104 q10 -12 22 -2 M58 78 q10 -12 22 -2 M22 160 q10 -12 22 -2" fill="none" stroke="#dcf6ac" stroke-width="5" stroke-linecap="round" opacity=".75"/>';
  s +=
    '<path d="M170 86 q10 -12 22 -2 M186 132 q10 -12 22 -2 M190 180 q10 -12 22 -2 M146 62 q10 -12 22 -2" fill="none" stroke="#286f3e" stroke-width="5" stroke-linecap="round" opacity=".35"/>';
  s +=
    '<rect x="62" y="150" width="100" height="62" rx="10" fill="#f0c088"/><path d="M48 152 L112 104 L176 152Z" fill="#ff6f61" stroke="#ff6f61" stroke-width="10" stroke-linejoin="round"/><rect x="78" y="166" width="26" height="26" rx="7" fill="#bfeaff" stroke="#2d5b6b" stroke-width="4"/><rect x="52" y="210" width="120" height="12" rx="6" fill="#c98a4c"/>';
  for (let i = 0; i < 5; i++) s += `<rect x="50" y="${238 + i * 28}" width="34" height="8" rx="4" fill="#f0c088"/>`;
  s += `<path d="M52 222 V${B} M82 222 V${B}" stroke="#b9783f" stroke-width="4"/>`;
  return s;
}

function chute({ path, color, width = 44, plain = false }) {
  const d = pathText(path);
  let s = `<path d="${d}" fill="none" stroke="${PAL[color][2]}" stroke-width="${width + 4}" stroke-linecap="round" stroke-linejoin="round" opacity=".35" transform="translate(0,7)"/>`;
  s += `<path d="${d}" fill="none" stroke="url(#g-${color})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="${d}" fill="none" stroke="#fff" stroke-width="${width * 0.45}" stroke-linecap="round" stroke-linejoin="round" opacity=".3"/>`;
  if (!plain)
    s += `<path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 34" opacity=".8" transform="translate(0,-${Math.round(width * 0.33)})"/>`;
  return s;
}

function tubeArt({ path, windows, mouth }) {
  const d = pathText(path);
  let s = `<path d="${d}" fill="none" stroke="#1f8f80" stroke-width="74" stroke-linecap="round" opacity=".3" transform="translate(0,7)"/>`;
  s += `<path d="${d}" fill="none" stroke="url(#g-mint)" stroke-width="70" stroke-linecap="round"/>`;
  s += `<path d="${d}" fill="none" stroke="#1f8f80" stroke-width="70" stroke-linecap="butt" stroke-dasharray="7 30" opacity=".55"/>`;
  s += `<path d="${d}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".35" transform="translate(-6,-18)"/>`;
  for (const [cx, cy] of windows)
    s += `<circle cx="${cx}" cy="${cy}" r="15" fill="#12343b"/><circle cx="${cx}" cy="${cy}" r="10" fill="#bfeaff"/><circle cx="${cx - 3}" cy="${cy - 3}" r="3" fill="#fff"/>`;
  s += `<ellipse cx="${mouth.x}" cy="${mouth.y}" rx="11" ry="33" fill="#12343b" transform="rotate(${mouth.angle} ${mouth.x} ${mouth.y})"/>`;
  return s;
}

const sand = ({ x, y, rx }) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="14" fill="#f7e2b0"/><ellipse cx="${x - 12}" cy="${y - 3}" rx="${rx * 0.45}" ry="5" fill="#fff3cf" opacity=".8"/>`;

/**
 * The pictures of a slide, each the size of the cell:
 *   back:  tower or tree, sand and chutes (riders are painted over it)
 *   front: what is painted over the riders (the tube of the tunnel), or null
 */
export function slidePictures(kind) {
  if (NATURE_SLIDES[kind]) {
    const { back, front } = NATURE_SLIDES[kind](SLIDES[kind]);
    return { back: svg(CELL.width, CELL.height, back), front: front ? svg(CELL.width, CELL.height, front) : null };
  }
  const s = SLIDES[kind];
  const defs = `<defs>${[...new Set(s.chutes.map((c) => c.color).concat(s.tube ? ['mint'] : []))].map(grad).join('')}</defs>`;
  const back = defs + (s.tower ? tower(s.tower) : tree()) + sand(s.sand) + s.chutes.map(chute).join('');
  return {
    back: svg(CELL.width, CELL.height, back),
    front: s.tube ? svg(CELL.width, CELL.height, defs + tubeArt(s.tube)) : null,
  };
}

/** The small sign over the door: the chute of the slide behind it, on a white plate. */
export function slideSign(kind) {
  const c = SLIDES[kind].chutes[0];
  const xs = c.path.filter((_, i) => i % 2 === 0);
  const ys = c.path.filter((_, i) => i % 2 === 1);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(64 / (x1 - x0), 38 / (y1 - y0));
  const body =
    `<defs>${grad(c.color)}</defs><rect x="4" y="4" width="92" height="60" rx="16" fill="#fff" stroke="#2d5b6b" stroke-width="6"/>` +
    `<g transform="translate(${50 - ((x0 + x1) / 2) * k},${34 - ((y0 + y1) / 2) * k}) scale(${k})"><path d="${pathText(c.path)}" fill="none" stroke="url(#g-${c.color})" stroke-width="${9 / k}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return svg(100, 68, body);
}

export const slideKeys = (kind) => ({
  back: `slide-${kind}`,
  front: SLIDES[kind].tube || SLIDES[kind].front ? `slide-${kind}-front` : null,
  sign: `slide-sign-${kind}`,
});

/** The textures a slide needs, as { key: svg } for makeTextures. */
export function slideTextures(kind) {
  const keys = slideKeys(kind);
  const pics = slidePictures(kind);
  return { [keys.back]: pics.back, ...(keys.front ? { [keys.front]: pics.front } : {}), [keys.sign]: slideSign(kind) };
}
