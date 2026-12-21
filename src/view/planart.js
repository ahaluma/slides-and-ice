import { svg } from './svg.js';
import { TILE } from '../obstacles/plan/layout.js';

/**
 * The pictures of the building-plan bridge, as SVG in the approved drawn style: a tile for every
 * kind (a coloured square, circle or triangle with a white edge, so it stands out from the
 * meadow) and the dashed empty field. Each picture is square with the tile's middle in its middle.
 */
const hex = (color) => '#' + color.toString(16).padStart(6, '0');
const SIDE = 128; // a multiple of 16, bigger than a tile

function form(shape, c, h, attrs) {
  if (shape === 'circle') return `<circle cx="${c}" cy="${c}" r="${h}" ${attrs}/>`;
  if (shape === 'triangle')
    return `<path d="M${c} ${c - h} L${c + h * 1.05} ${c + h * 0.85} L${c - h * 1.05} ${c + h * 0.85}Z" stroke-linejoin="round" ${attrs}/>`;
  return `<rect x="${c - h}" y="${c - h}" width="${2 * h}" height="${2 * h}" rx="${h * 0.22}" ${attrs}/>`;
}

export const tileKey = (kind) => `plan-${kind.shape}-${kind.color}`;
export const FIELD_KEY = 'plan-field';

/** A tile at full size; on the plan the same picture is drawn small. */
function tile({ shape, color }) {
  const c = SIDE / 2;
  const h = TILE / 2 - 4;
  return svg(
    SIDE,
    SIDE,
    `<g transform="translate(0,5)" opacity=".22">${form(shape, c, h, 'fill="#000"')}</g>` +
      form(shape, c, h, `fill="${hex(color)}" stroke="#fff" stroke-width="7"`) +
      `<circle cx="${c - h * 0.45}" cy="${c - h * (shape === 'triangle' ? 0 : 0.45)}" r="${h * 0.14}" fill="#fff" opacity=".5"/>`,
  );
}

const field = svg(
  SIDE,
  SIDE,
  `<rect x="10" y="10" width="${SIDE - 20}" height="${SIDE - 20}" rx="16" fill="#fff" fill-opacity=".35" stroke="#fff" stroke-width="6" stroke-dasharray="14 10"/>`,
);

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function planTextures(params) {
  const out = { [FIELD_KEY]: field };
  for (const k of params.kinds) out[tileKey(k)] = tile(k);
  return out;
}
