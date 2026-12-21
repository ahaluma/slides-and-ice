import { svg } from './svg.js';
import { AT, LAMP } from '../obstacles/knock/layout.js';

/**
 * The pictures of the knocking automat, as SVG in the drawn style of the other automats: the
 * automat (deep green, told apart from the other automats), a bell, the hammer, the flash lamp,
 * the lamps of the panels. Sizes are in stage pixels (see obstacles/knock/layout.js).
 */
const EDGE = '#1d5a4a';

function machine() {
  const m = AT.machine;
  const W = m.width + 20;
  const H = m.height + 30;
  const rel = (p) => ({ x: p.x - m.x + 10, y: p.y - m.y + 10 });
  const panel = (c) => {
    const r = rel(c);
    return `<rect x="${r.x - 110}" y="${r.y - 44}" width="220" height="88" rx="18" fill="#12343b"/>`;
  };
  return svg(
    W,
    H,
    `<defs><linearGradient id="km" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fd6b8"/><stop offset="1" stop-color="#2f9478"/></linearGradient></defs>` +
      `<rect x="10" y="10" width="${m.width}" height="${m.height}" rx="34" fill="url(#km)" stroke="${EDGE}" stroke-width="7"/>` +
      `<rect x="24" y="26" width="22" height="${m.height - 40}" rx="11" fill="#fff" opacity=".2"/>` +
      `<rect x="${m.width / 2 + 6}" y="40" width="8" height="${m.height - 140}" rx="4" fill="${EDGE}" opacity=".35"/>` +
      `<rect x="${rel(AT.window).x}" y="${rel(AT.window).y}" width="${AT.window.width}" height="${AT.window.height}" rx="22" fill="#e3f4ef" stroke="${EDGE}" stroke-width="6"/>` +
      panel(AT.panels.left) +
      panel(AT.panels.right) +
      `<rect x="40" y="${m.height}" width="56" height="20" rx="8" fill="${EDGE}"/><rect x="${m.width - 76}" y="${m.height}" width="56" height="20" rx="8" fill="${EDGE}"/>`,
  );
}

/** A bell, its middle at the middle of the picture: `r` its radius. */
function bell(r, body, edge) {
  const s = r * 2 + 16;
  const c = s / 2;
  return svg(
    s,
    s,
    `<path d="M${c - r} ${c + r * 0.6} Q${c - r * 0.9} ${c - r * 0.9} ${c} ${c - r * 0.95} Q${c + r * 0.9} ${c - r * 0.9} ${c + r} ${c + r * 0.6} Z" fill="${body}" stroke="${edge}" stroke-width="5" stroke-linejoin="round"/>` +
      `<rect x="${c - r - 6}" y="${c + r * 0.55}" width="${2 * r + 12}" height="14" rx="7" fill="${body}" stroke="${edge}" stroke-width="5"/>` +
      `<circle cx="${c}" cy="${c + r * 0.85}" r="${r * 0.18}" fill="${edge}"/>` +
      `<path d="M${c - r * 0.5} ${c - r * 0.3} Q${c - r * 0.45} ${c - r * 0.7} ${c - r * 0.1} ${c - r * 0.75}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"/>`,
  );
}

/** The automat's drum, seen from the side, its middle at the middle of the picture: `r` its radius. */
function drum(r) {
  const s = r * 2 + 16;
  const c = s / 2;
  const top = c - r * 0.45;
  const bottom = c + r * 0.6;
  const n = 5;
  let cords = '';
  for (let i = 0; i < n; i++) {
    const x0 = c - r + (2 * r * i) / n;
    const x1 = c - r + (2 * r * (i + 0.5)) / n;
    const x2 = c - r + (2 * r * (i + 1)) / n;
    cords += `M${x0} ${top + 6} L${x1} ${bottom - 4} L${x2} ${top + 6}`;
  }
  return svg(
    s,
    s,
    `<path d="M${c - r} ${top} L${c - r} ${bottom} A${r} ${r * 0.3} 0 0 0 ${c + r} ${bottom} L${c + r} ${top} Z" fill="#3a7bd5" stroke="#1d3f73" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="${cords}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" opacity=".85"/>` +
      `<ellipse cx="${c}" cy="${top}" rx="${r}" ry="${r * 0.3}" fill="#fff6e0" stroke="#1d3f73" stroke-width="5"/>`,
  );
}

/** The mallet: 120 x 36, it turns around its left end; a soft round head. */
const hammer = () =>
  svg(
    120,
    36,
    `<rect x="4" y="14" width="92" height="8" rx="4" fill="#8a5a2f"/><circle cx="102" cy="18" r="15" fill="#f2efe6" stroke="#5d6f79" stroke-width="4"/><circle cx="8" cy="18" r="8" fill="#2f3b42"/>`,
  );

/** The glass in front of drum and mallet: shine only, so they show through it. */
function glass() {
  const w = AT.window;
  return svg(
    w.width,
    w.height,
    `<rect x="3" y="3" width="${w.width - 6}" height="${w.height - 6}" rx="20" fill="url(#glass)"/>` +
      `<path d="M28 ${w.height - 40} L${w.width - 60} 26" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".35"/>` +
      `<path d="M58 ${w.height - 24} L${w.width - 30} 50" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".3"/>`,
  );
}

const lampOff = () =>
  svg(LAMP.r * 2 + 8, LAMP.r * 2 + 8, `<circle cx="${LAMP.r + 4}" cy="${LAMP.r + 4}" r="${LAMP.r}" fill="#3d5a63"/>`);
const lampOn = () =>
  svg(
    LAMP.r * 2 + 8,
    LAMP.r * 2 + 8,
    `<circle cx="${LAMP.r + 4}" cy="${LAMP.r + 4}" r="${LAMP.r + 4}" fill="#ffe476" opacity=".4"/><circle cx="${LAMP.r + 4}" cy="${LAMP.r + 4}" r="${LAMP.r}" fill="url(#lamp)"/>`,
  );

export function knockTextures() {
  return {
    'knock-machine': machine(),
    'knock-drum': drum(AT.drum.r),
    'knock-glass': glass(),
    'knock-own': bell(AT.own.r, '#ffb3c7', '#c0466b'),
    'knock-hammer': hammer(),
    'knock-lamp-off': lampOff(),
    'knock-lamp-on': lampOn(),
    'knock-flash-off': svg(56, 56, `<circle cx="28" cy="28" r="22" fill="#3d5a63" stroke="#12343b" stroke-width="4"/>`),
    'knock-flash-on': svg(
      56,
      56,
      `<circle cx="28" cy="28" r="27" fill="#fff6b0" opacity=".6"/><circle cx="28" cy="28" r="22" fill="url(#lamp)" stroke="#12343b" stroke-width="4"/>`,
    ),
  };
}
