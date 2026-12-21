import { svg } from './svg.js';
import { css } from '../core/colors.js';
import { AT } from '../obstacles/sorter/layout.js';

/**
 * The pictures of the sorting automat, in the drawn style of the ball automat: a pink body (it
 * stands out from the meadow and from the other automats) with three slots, a round mark over
 * each, and a glass compartment under each; and the pieces in their colours (core/colors.js) and
 * shapes. There is no green piece: green hides on the meadow. Sizes are in stage pixels (see obstacles/sorter/layout.js).
 */
const EDGE = '#9c2f62';

function machine() {
  const m = AT.machine;
  const X = (x) => x - m.x + 10;
  const Y = (y) => y - m.y + 10;
  const w = m.width;
  const h = m.height;
  const c = AT.compartment;
  let s =
    `<defs><linearGradient id="sm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7a3c8"/><stop offset="1" stop-color="#d4568f"/></linearGradient></defs>` +
    `<rect x="10" y="10" width="${w}" height="${h}" rx="36" fill="url(#sm)"/>` +
    `<rect x="10" y="10" width="${w}" height="${h}" rx="36" fill="none" stroke="${EDGE}" stroke-width="6"/>` +
    `<rect x="24" y="24" width="24" height="${h - 28}" rx="12" fill="#fff" opacity=".18"/>` +
    `<rect x="36" y="${h}" width="50" height="18" rx="8" fill="${EDGE}"/><rect x="${w - 66}" y="${h}" width="50" height="18" rx="8" fill="${EDGE}"/>`;
  for (const slot of AT.slots) {
    s += `<circle cx="${X(slot.x)}" cy="${Y(AT.mark.y)}" r="${AT.mark.r + 6}" fill="#12343b"/><circle cx="${X(slot.x)}" cy="${Y(AT.mark.y)}" r="${AT.mark.r}" fill="#fffbe8"/>`;
    s += `<rect x="${X(slot.x - AT.slot.width / 2)}" y="${Y(AT.slot.y - 7)}" width="${AT.slot.width}" height="14" rx="7" fill="#12343b"/>`;
    s += `<rect x="${X(slot.x - c.width / 2)}" y="${Y(c.top)}" width="${c.width}" height="${c.bottom - c.top}" rx="18" fill="#0f2c33"/>`;
    s += `<rect x="${X(slot.x - c.width / 2 + 6)}" y="${Y(c.top + 6)}" width="${c.width - 12}" height="${c.bottom - c.top - 12}" rx="14" fill="#e9fbff"/>`;
  }
  return svg(w + 20, h + 30, s);
}

/** A piece: 72 x 72, its middle at 36, 36, drawn for a radius of 30. */
function piece(shape, color) {
  const f = color === 'grey' ? '#8fa3ab' : css(color);
  const body = {
    circle: `<circle cx="36" cy="36" r="30" fill="${f}" stroke="#fff" stroke-width="5"/>`,
    square: `<rect x="8" y="8" width="56" height="56" rx="9" fill="${f}" stroke="#fff" stroke-width="5"/>`,
    triangle: `<path d="M36 4 L68 64 L4 64Z" fill="${f}" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>`,
  }[shape];
  return svg(
    72,
    72,
    `<g opacity=".2" transform="translate(0 3)">${body.replace(/fill="[^"]+"/, 'fill="#000"')}</g>` +
      body +
      `<circle cx="26" cy="${shape === 'triangle' ? 40 : 25}" r="6" fill="#fff" opacity=".55"/>`,
  );
}

/** The mark of a shape: the shape in grey, 72 x 72. */
function shapeMark(shape) {
  return piece(shape, 'grey');
}

export const pieceKey = (shape, color) => `sorter-${shape}-${color}`;
export const markKey = (feature, value) => `sorter-mark-${feature}-${value}`;

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function sorterTextures(params) {
  const out = { 'sorter-machine': machine() };
  for (const p of params.pieces) out[pieceKey(p.shape, p.color)] = piece(p.shape, p.color);
  for (const v of params.values) {
    if (params.feature === 'color') out[markKey('color', v)] = piece('circle', v);
    if (params.feature === 'shape') out[markKey('shape', v)] = shapeMark(v);
    // A size is marked by a grey ring of that size; the scene scales it.
    if (params.feature === 'size')
      out[markKey('size', v)] = svg(
        72,
        72,
        '<circle cx="36" cy="36" r="30" fill="#c9d5da" stroke="#8fa3ab" stroke-width="5"/>',
      );
  }
  return out;
}
