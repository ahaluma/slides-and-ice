import { svg } from './svg.js';

/**
 * The pictures of the seesaw bridge, as SVG in the approved drawn style, all on one sheet: the
 * board, the wide flat basket, the rock, and the things that are weighed (apple, berry).
 */
const hex = (color) => '#' + color.toString(16).padStart(6, '0');

const THINGS = {
  apple: (c) =>
    `<circle cx="20" cy="24" r="17" fill="${c}"/><circle cx="20" cy="24" r="17" fill="url(#shade)"/><path d="M20 8 q3 -8 8 -9" stroke="#6b4a2a" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="29" cy="4" rx="7" ry="4" fill="#58b85a" transform="rotate(-25 29 4)"/><circle cx="14" cy="18" r="4" fill="#fff" opacity=".6"/>`,
  berry: (c) =>
    `<circle cx="20" cy="24" r="17" fill="${c}"/><circle cx="20" cy="24" r="17" fill="url(#shade)"/><path d="M20 9 l-5 -6 l5 2 l5 -2Z" fill="#3f9a4e" stroke="#3f9a4e" stroke-width="3" stroke-linejoin="round"/><circle cx="14" cy="18" r="4" fill="#fff" opacity=".6"/><circle cx="25" cy="29" r="2" fill="#fff" opacity=".35"/><circle cx="17" cy="31" r="2" fill="#fff" opacity=".35"/>`,
};

const board =
  '<rect x="0" y="6" width="544" height="24" rx="11" fill="#8a5a2f" opacity=".4"/><rect x="2" y="2" width="540" height="22" rx="11" fill="#e7b077" stroke="#b9783f" stroke-width="4"/><path d="M30 13 h200 M300 13 h210" stroke="#c98a4c" stroke-width="3" opacity=".6"/>';
const basket =
  '<path d="M10 10 L190 10 L178 42 L22 42Z" fill="#d99a5b"/>' +
  [-4, -3, -2, -1, 0, 1, 2, 3, 4]
    .map(
      (i) => `<path d="M${100 + i * 20} 12 L${100 + i * 17.5} 40" stroke="#b9783f" stroke-width="3.5" opacity=".7"/>`,
    )
    .join('') +
  '<rect x="3" y="2" width="194" height="13" rx="6.5" fill="#e7b077" stroke="#b9783f" stroke-width="3.5"/>';
const rock =
  '<path d="M0 130 Q0 12 48 0 Q96 12 96 130Z" fill="#8e9aa6"/><path d="M16 130 Q19 22 48 10 Q40 30 40 130Z" fill="#b4bec8"/>';

export const itemKey = (id) => `seesaw-${id}`;
export const ITEM_ORIGIN = { x: 0.5, y: 24 / 44 }; // the middle of the round body

/** All pictures for a task, on one sheet: { key, svg, frames } with frames as { name: { x, y, width, height } }. */
export function seesawSheet(params) {
  const cells = [
    ['seesaw-board', 544, 32, board],
    ['seesaw-basket', 200, 46, basket],
    ['seesaw-rock', 96, 130, rock],
    ...Object.values(params.items).map((item) => [
      itemKey(item.id),
      40,
      44,
      (THINGS[item.shape] ?? THINGS.apple)(hex(item.color)),
    ]),
  ];
  const frames = {};
  let body =
    '<defs><radialGradient id="shade" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient></defs>';
  let y = 0;
  for (const [name, width, height, art] of cells) {
    frames[name] = { x: 0, y, width, height };
    body += `<g transform="translate(0,${y})">${art}</g>`;
    y += height + 4;
  }
  return { key: `seesaw:${Object.keys(params.items).join(',')}`, svg: svg(544, y, body), frames };
}

/** The sheet as { key: svg } for makeTextures. */
export function seesawTextures(params) {
  const sheet = seesawSheet(params);
  return { [sheet.key]: sheet.svg };
}
