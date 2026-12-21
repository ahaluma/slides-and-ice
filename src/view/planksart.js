import { svg } from './svg.js';
import { transform } from '../machines/magic/logic.js';
import { machineTextures } from './magicart.js';

/**
 * The pictures of the plank bridge, as SVG in the approved drawn style: one picture for each
 * plank (a wooden plank with its sign on it) and the dashed place of a missing one.
 * Every picture is 100 x 80 with the plank's middle at 50, 37.
 */
export const PLANK_ORIGIN = { x: 0.5, y: 37 / 80 };

const hex = (color) => '#' + color.toString(16).padStart(6, '0');
const wood = (grooves) =>
  '<rect x="4" y="9" width="92" height="68" rx="12" fill="#8a5a2f" opacity=".45"/><rect x="4" y="3" width="92" height="68" rx="12" fill="#e7b077" stroke="#b9783f" stroke-width="5"/>' +
  `<path d="${grooves}" stroke="#c98a4c" stroke-width="3" opacity=".6" fill="none"/>`;

const SHAPES = {
  circle: (c) => `<circle cx="50" cy="37" r="20" fill="${c}"/><circle cx="44" cy="30" r="5" fill="#fff" opacity=".6"/>`,
  square: (c) =>
    `<rect x="31" y="18" width="38" height="38" rx="7" fill="${c}"/><rect x="38" y="24" width="12" height="6" rx="3" fill="#fff" opacity=".55"/>`,
  triangle: (c) =>
    `<path d="M50 16 L72 55 L28 55Z" fill="${c}" stroke="${c}" stroke-width="6" stroke-linejoin="round"/><circle cx="46" cy="36" r="4" fill="#fff" opacity=".6"/>`,
  diamond: (c) =>
    `<path d="M50 14 L72 37 L50 60 L28 37Z" fill="${c}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/><circle cx="45" cy="30" r="4" fill="#fff" opacity=".6"/>`,
};

const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#12343b"/>`;
/** An amount the way a die shows it (up to 6); more lie in rows of five. */
function dice(n) {
  const [l, c, r, t, m, b] = [32, 50, 68, 21, 37, 53];
  const faces = {
    1: [[c, m]],
    2: [
      [l, t],
      [r, b],
    ],
    3: [
      [l, t],
      [c, m],
      [r, b],
    ],
    4: [
      [l, t],
      [r, t],
      [l, b],
      [r, b],
    ],
    5: [
      [l, t],
      [r, t],
      [c, m],
      [l, b],
      [r, b],
    ],
    6: [
      [l, t],
      [r, t],
      [l, m],
      [r, m],
      [l, b],
      [r, b],
    ],
  };
  if (faces[n]) return faces[n].map(([x, y]) => dot(x, y, 7)).join('');
  return rows(n, 30, 12, 5.2);
}
/** `n` dots in rows of five around y, small. */
function rows(n, y, step, r) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 5);
    const inRow = Math.min(5, n - row * 5);
    out += dot(50 + ((i % 5) - (inRow - 1) / 2) * step, y + row * step, r);
  }
  return out;
}

/**
 * A plank's sign. A pattern plank shows a coloured shape. A number plank shows its amount as
 * dots; on the higher levels the digit stands over the dots, so a digit never stands alone.
 */
function sign(token) {
  if (token.shape) return wood('M14 19 h72 M14 55 h72') + SHAPES[token.shape](hex(token.color));
  if (token.dots) return wood('M14 12 h72') + dice(token.number);
  const text = `<text x="50" y="${token.number > 5 ? 40 : 43}" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-weight="bold" font-size="${token.number > 5 ? 34 : 38}" fill="#12343b">${token.number}</text>`;
  return wood('M14 12 h72') + text + rows(token.number, token.number > 5 ? 51 : 58, 9, 3.4);
}

/** The name of a plank's picture on the sheet. */
export const plankKey = (token) =>
  token.shape ? `plank-${token.shape}-${token.color}` : `plank-${token.dots ? 'dots' : 'digit'}-${token.number}`;
export const GAP_KEY = 'plank-gap';
const CELL = { width: 100, height: 80, perRow: 8 };
const gap =
  '<rect x="6" y="5" width="88" height="64" rx="12" fill="#fff" fill-opacity=".28" stroke="#fff" stroke-width="5" stroke-dasharray="12 10"/>';

/**
 * All pictures a task's bridge needs, on one sheet: { key, svg, frames }. `frames` says where each
 * picture is on the sheet as { name: { x, y, width, height } }. One sheet instead of a texture for
 * every plank: a long number row has many different planks, and with so many textures in one
 * scene a plank was drawn as a mere corner of itself.
 */
export function planksSheet(params) {
  const cells = { [GAP_KEY]: gap };
  const used = new Set([...params.sequence, ...params.choices]);
  // With the plus-1 machine also every plank it can make, and the test plank before and after.
  if (params.machine)
    for (const t of [...params.choices, params.machine.tester.token])
      used.add(t).add(transform({ token: t }, params.machine.rules).token);
  for (const i of [...used].sort((a, b) => a - b)) cells[plankKey(params.tokens[i])] = sign(params.tokens[i]);
  const names = Object.keys(cells);
  const frames = {};
  let body = '';
  names.forEach((name, k) => {
    const at = { x: (k % CELL.perRow) * CELL.width, y: Math.floor(k / CELL.perRow) * CELL.height };
    frames[name] = { ...at, width: CELL.width, height: CELL.height };
    body += `<g transform="translate(${at.x},${at.y})">${cells[name]}</g>`;
  });
  const width = Math.min(names.length, CELL.perRow) * CELL.width;
  const height = Math.ceil(names.length / CELL.perRow) * CELL.height;
  return { key: `planks:${names.join(',')}`, svg: svg(width, height, body), frames };
}

/** The sheet as { key: svg } for makeTextures. */
export function planksTextures(params) {
  const sheet = planksSheet(params);
  return { [sheet.key]: sheet.svg, ...(params.machine ? machineTextures(params) : {}) };
}
