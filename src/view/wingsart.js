import { svg } from './svg.js';
import { TILE } from '../obstacles/wings/layout.js';
import { PLATE, EDGE } from './place.js';

/**
 * The pictures of the butterfly bridge, in the drawn style of the building-plan bridge: a tile for
 * every kind (a coloured square, or a wedge that leans to one side, with a white edge so it stands
 * out from the meadow), the dashed empty field, and the butterfly's body (dark, with eyes and two
 * feelers) that sits on the mirror line. Each tile picture is square with the tile's middle in its
 * middle.
 */
const hex = (color) => '#' + color.toString(16).padStart(6, '0');
const SIDE = 128;

/** A square, or a wedge: a right triangle whose right angle is low on the side it leans away from. */
function form({ shape, lean }, c, h, attrs) {
  if (shape === 'wedge') {
    const path =
      lean === 'right'
        ? `M${c - h} ${c - h} L${c - h} ${c + h} L${c + h} ${c + h}Z`
        : `M${c + h} ${c - h} L${c + h} ${c + h} L${c - h} ${c + h}Z`;
    return `<path d="${path}" stroke-linejoin="round" ${attrs}/>`;
  }
  return `<rect x="${c - h}" y="${c - h}" width="${2 * h}" height="${2 * h}" rx="${h * 0.22}" ${attrs}/>`;
}

export const tileKey = (kind) => `wings-${kind.shape}-${kind.lean ?? 'none'}-${kind.color}`;
export const FIELD_KEY = 'wings-field';
export const BODY_KEY = 'wings-body';

function tile(kind) {
  const c = SIDE / 2;
  const h = TILE / 2 - 4;
  const shine = kind.shape === 'wedge' ? (kind.lean === 'right' ? c - h * 0.6 : c + h * 0.6) : c - h * 0.45;
  return svg(
    SIDE,
    SIDE,
    `<g transform="translate(0,5)" opacity=".22">${form(kind, c, h, 'fill="#000"')}</g>` +
      form(kind, c, h, `fill="${hex(kind.color)}" stroke="#fff" stroke-width="7"`) +
      `<circle cx="${shine}" cy="${kind.shape === 'wedge' ? c + h * 0.55 : c - h * 0.45}" r="${h * 0.12}" fill="#fff" opacity=".5"/>`,
  );
}

/** The empty field: an opaque light plate with a dark dashed edge, as every empty place (view/place.js). */
const field = svg(
  SIDE,
  SIDE,
  `<rect x="12" y="12" width="${SIDE - 24}" height="${SIDE - 24}" rx="14" fill="${hex(PLATE)}" stroke="${hex(EDGE)}" stroke-width="5" stroke-dasharray="12 8"/>`,
);

/** The body: `height` tall (both rows), 44 wide, with the head on top and two feelers. */
function body(height) {
  const w = 60;
  const h = height + 70;
  const cx = w / 2;
  return svg(
    w,
    h,
    `<path d="M${cx - 4} 34 Q${cx - 16} 8 ${cx - 24} 6 M${cx + 4} 34 Q${cx + 16} 8 ${cx + 24} 6" stroke="#3b2414" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      `<circle cx="${cx - 24}" cy="6" r="5" fill="#3b2414"/><circle cx="${cx + 24}" cy="6" r="5" fill="#3b2414"/>` +
      `<circle cx="${cx}" cy="48" r="17" fill="#5a3a22" stroke="#2e1c0f" stroke-width="3"/>` +
      `<circle cx="${cx - 6}" cy="45" r="4" fill="#fff"/><circle cx="${cx + 6}" cy="45" r="4" fill="#fff"/><circle cx="${cx - 6}" cy="46" r="2" fill="#12343b"/><circle cx="${cx + 6}" cy="46" r="2" fill="#12343b"/>` +
      `<rect x="${cx - 14}" y="62" width="28" height="${h - 66}" rx="14" fill="#5a3a22" stroke="#2e1c0f" stroke-width="3"/>` +
      Array.from(
        { length: Math.floor((h - 80) / 18) },
        (_, i) => `<path d="M${cx - 12} ${80 + i * 18} h24" stroke="#2e1c0f" stroke-width="2" opacity=".5"/>`,
      ).join(''),
  );
}

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function wingsTextures(params) {
  const out = { [FIELD_KEY]: field, [`${BODY_KEY}-${params.rows}`]: body(params.rows * (TILE + 8)) };
  for (const k of params.kinds) out[tileKey(k)] = tile(k);
  return out;
}
