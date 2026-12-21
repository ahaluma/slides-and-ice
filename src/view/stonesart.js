import { svg } from './svg.js';
import { GROW } from '../obstacles/stones/layout.js';
import { magicTextures } from './magicart.js';

/**
 * The pictures of the stone bridge, as SVG in the approved drawn style: every stone the task
 * needs (a coloured form with a white edge, so it stands out from the meadow) and every hole (the
 * dark form cut into a plate). Each picture is square with the form's middle in its middle.
 */
export const hex = (color) => '#' + color.toString(16).padStart(6, '0');

/** The outline of a form of "radius" r around c, as an SVG element. */
export function form(shape, c, r, attrs) {
  if (shape === 'circle') return `<circle cx="${c}" cy="${c}" r="${r}" ${attrs}/>`;
  if (shape === 'square')
    return `<rect x="${c - r * 0.9}" y="${c - r * 0.9}" width="${r * 1.8}" height="${r * 1.8}" rx="${r * 0.18}" ${attrs}/>`;
  if (shape === 'rectangle')
    return `<rect x="${c - r * 1.1}" y="${c - r * 0.6}" width="${r * 2.2}" height="${r * 1.2}" rx="${r * 0.15}" ${attrs}/>`;
  return `<path d="M${c} ${c - r * 1.05} L${c + r * 1.1} ${c + r * 0.8} L${c - r * 1.1} ${c + r * 0.8}Z" stroke-linejoin="round" ${attrs}/>`;
}

export const sideOf = (sizes, size) => Math.ceil((2.3 * sizes[size] * GROW + 24) / 16) * 16;
/** A stone's picture: `turned` bakes its angle into the picture (Phaser drew turned images cut on some phones). */
export const stoneKey = (s, turned = false) =>
  `stone-${s.shape}-${s.size}-${s.color}${turned && s.angle ? `-${s.angle}` : ''}`;
export const holeKey = (h) => `stone-hole-${h.shape}-${h.size}${h.color != null ? `-${h.color}` : ''}`;

export function stone({ shape, size, color }, sizes, angle = 0) {
  const side = sideOf(sizes, size);
  const r = sizes[size] * GROW;
  const c = side / 2;
  const body =
    `<g transform="rotate(${angle} ${c} ${c})">` +
    `<g transform="translate(0,5)" opacity=".25">${form(shape, c, r, 'fill="#000"')}</g>` +
    form(shape, c, r, `fill="${hex(color)}" stroke="#fff" stroke-width="7"`) +
    (shape === 'triangle'
      ? `<circle cx="${c - r * 0.2}" cy="${c + r * 0.15}" r="${r * 0.14}" fill="#fff" opacity=".55"/>`
      : `<circle cx="${c - r * 0.35}" cy="${c - r * 0.3}" r="${r * 0.16}" fill="#fff" opacity=".55"/>`) +
    '</g>';
  return svg(side, side, body);
}

/** A hole; with the magic machine it also shows its colour: a coloured, dashed edge and a tint. */
function hole({ shape, size, color }, sizes) {
  const side = sideOf(sizes, size);
  const r = sizes[size] * GROW;
  const c = side / 2;
  const tint =
    color != null
      ? form(
          shape,
          c,
          r * 0.9,
          `fill="${hex(color)}" fill-opacity=".78" stroke="${hex(color)}" stroke-width="9" stroke-dasharray="16 8" stroke-linecap="round"`,
        )
      : '';
  return svg(
    side,
    side,
    form(shape, c, r, 'fill="#3b3f46"') +
      `<g transform="translate(0,4)">${form(shape, c, r * 0.92, 'fill="#55595f" opacity=".6"')}</g>` +
      tint,
  );
}

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function stonesTextures(params) {
  const out = {};
  for (const s of params.stones) {
    out[stoneKey(s)] = stone(s, params.sizes);
    if (s.angle) out[stoneKey(s, true)] = stone(s, params.sizes, s.angle);
  }
  for (const h of params.holes) out[holeKey(h)] = hole(h, params.sizes);
  if (params.machine) Object.assign(out, magicTextures(params));
  return out;
}
