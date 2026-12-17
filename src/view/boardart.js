import { svg } from './svg.js';
import { UNIT, THICK } from '../obstacles/board/layout.js';

/**
 * The pictures of the board bridge, as SVG in the drawn style: a plank of light wood with a dark
 * edge, grain and a nail at each end, so it stands out from the meadow and the water.
 */
export const boardKey = (len) => `board-${len}`;

function plank(len) {
  const w = len * UNIT;
  const W = w + 12;
  const H = THICK + 14;
  const x = 6;
  const y = 4;
  const body =
    `<rect x="${x}" y="${y + 6}" width="${w}" height="${THICK}" rx="9" fill="#000" opacity=".16"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${THICK}" rx="9" fill="#e7b077" stroke="#a8692f" stroke-width="4"/>` +
    `<rect x="${x + 7}" y="${y + 5}" width="${w - 14}" height="7" rx="3.5" fill="#f6d2a3" opacity=".85"/>` +
    `<path d="M${x + 18} ${y + 30} h${w * 0.34} M${x + w * 0.5} ${y + 36} h${w * 0.3}" stroke="#c98a4c" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="${x + 12}" cy="${y + THICK / 2}" r="3.5" fill="#8a5a2f"/><circle cx="${x + w - 12}" cy="${y + THICK / 2}" r="3.5" fill="#8a5a2f"/>`;
  return svg(W, H, body);
}

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function boardTextures(params) {
  const out = {};
  for (const b of params.boards) out[boardKey(b.len)] = plank(b.len);
  return out;
}
