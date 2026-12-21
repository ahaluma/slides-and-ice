/**
 * The meadow of the game map, for the landing page and the parent area (plain SVG, no Phaser).
 * The shapes and colours are the ones of src/view/paint.js: round shapes, strong colours,
 * soft shadows on the ground.
 */

const shade = (x, y, rx, ry, a = 0.22) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#1d5a2a" opacity="${a}"/>`;

const TREE = `${shade(6, 6, 40, 11)}<rect x="-7" y="-50" width="14" height="54" rx="6" fill="#a8703f"/><circle cx="0" cy="-88" r="46" fill="#4fae57"/><circle cx="-30" cy="-64" r="30" fill="#4fae57"/><circle cx="30" cy="-64" r="30" fill="#4fae57"/><circle cx="14" cy="-74" r="34" fill="#3d9349" opacity=".55"/><circle cx="-14" cy="-104" r="16" fill="#8fdc79" opacity=".6"/>`;
const PINE = `${shade(6, 6, 36, 10)}<rect x="-6" y="-24" width="12" height="28" rx="4" fill="#9a6336"/>${[
  [-156, 44, -82],
  [-112, 56, -30],
]
  .map(
    ([top, half, bottom]) =>
      `<path d="M${-half} ${bottom} L0 ${top} L${half} ${bottom}Z" fill="#3f9a63"/><rect x="${-half - 3}" y="${bottom - 8}" width="${half * 2 + 6}" height="12" rx="6" fill="#3f9a63"/>`,
  )
  .join('')}`;
const BUSH = `${shade(4, 8, 44, 10, 0.2)}<circle cx="-22" cy="-8" r="22" fill="#4fb05c"/><circle cx="20" cy="-10" r="26" fill="#4fb05c"/><circle cx="0" cy="-24" r="24" fill="#62c36b"/>`;
const FLOWER = (c) =>
  `${Array.from({ length: 5 }, (_, k) => `<circle cx="${(5 * Math.cos(k * 1.256)).toFixed(1)}" cy="${(5 * Math.sin(k * 1.256)).toFixed(1)}" r="4" fill="${c}"/>`).join('')}<circle r="3" fill="#ffb52e"/>`;

const PIECES = {
  tree: { body: TREE, box: '-62 -140 124 152' },
  pine: { body: PINE, box: '-62 -162 124 174' },
  bush: { body: BUSH, box: '-50 -52 100 72' },
  'flower-white': { body: FLOWER('#ffffff'), box: '-10 -10 20 20' },
  'flower-yellow': { body: FLOWER('#ffd84d'), box: '-10 -10 20 20' },
  'flower-pink': { body: FLOWER('#ff8fb3'), box: '-10 -10 20 20' },
  'flower-violet': { body: FLOWER('#b79cff'), box: '-10 -10 20 20' },
};

/** One piece of the meadow (a tree, a pine, a bush or a flower) as an <svg>. */
export function pieceSvg(name) {
  const p = PIECES[name];
  return `<svg viewBox="${p.box}" aria-hidden="true">${p.body}</svg>`;
}

/**
 * Where the pieces stand, in percent of the page (left, top of the foot point) and in px wide.
 * Trees and bushes keep to the edges, so the middle stays free for the content.
 */
const LAYOUT = [
  ['tree', 2, 14, 92],
  ['pine', 88, 10, 70],
  ['bush', 84, 52, 64],
  ['tree', 94, 96, 110],
  ['pine', 6, 72, 60],
  ['bush', 10, 99, 70],
  ['flower-white', 22, 8, 16],
  ['flower-yellow', 72, 22, 16],
  ['flower-pink', 14, 44, 16],
  ['flower-violet', 90, 34, 16],
  ['flower-white', 80, 76, 16],
  ['flower-yellow', 30, 90, 16],
  ['flower-pink', 62, 96, 16],
  ['flower-violet', 46, 4, 16],
  ['flower-white', 4, 58, 16],
];

/** The meadow behind a page: soft patches of light and shade, trees, bushes and flowers. */
export function meadowHtml() {
  const pieces = LAYOUT.map(
    ([name, x, y, w]) =>
      `<span class="piece ${name.split('-')[0]}" style="left:${x}%;top:${y}%;width:${w}px">${pieceSvg(name)}</span>`,
  ).join('');
  return `<div class="patch a"></div><div class="patch b"></div><div class="patch c"></div>${pieces}`;
}

/** A big ice cream with three scoops and a cherry, the sign of the game. Its body hops (CSS). */
export function iceConeSvg() {
  const scoop = (cx, cy, r, c, hi) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/><circle cx="${cx - r * 0.35}" cy="${cy - r * 0.38}" r="${r * 0.24}" fill="${hi}" opacity=".85"/>`;
  return `<svg viewBox="0 0 120 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><ellipse cx="60" cy="164" rx="30" ry="5" fill="#000" opacity=".12"/><g class="hop"><path d="M32 88 L88 88 L60 160Z" fill="#e8a956" stroke="#b87a2c" stroke-width="4" stroke-linejoin="round"/><path d="M40 96 l30 40 M80 96 l-30 40 M48 92 l16 52 M72 92 l-16 52" stroke="#b87a2c" stroke-width="3" stroke-linecap="round"/>${scoop(60, 80, 30, '#f0566a', '#ffb3bd')}${scoop(60, 50, 26, '#fff3dc', '#ffffff')}${scoop(60, 24, 22, '#4aa8f0', '#bfe3ff')}<circle cx="64" cy="4" r="7" fill="#e53935"/></g></svg>`;
}

/** The round sand place a child's picture stands on, as the places on the map. */
export const PLAZA =
  '<svg class="plaza" viewBox="-60 -30 120 62" aria-hidden="true"><ellipse cx="0" cy="6" rx="58" ry="24" fill="#b98f4e" opacity=".28"/><ellipse cx="0" cy="0" rx="56" ry="22" fill="#f6dfa8"/><circle cx="-30" cy="-4" r="2.5" fill="#fff6d8"/><circle cx="22" cy="8" r="2.5" fill="#fff6d8"/><circle cx="4" cy="-12" r="2.5" fill="#fff6d8"/></svg>';

/** A small padlock for the way to the parent area. */
export const LOCK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><rect x="4" y="10.5" width="16" height="11" rx="3.5" fill="currentColor"/><circle cx="12" cy="16" r="1.8" fill="#fff8ec"/></svg>';

/** The moon on the picture of a child whose play time for today is used up. */
export const MOON =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#4b5fc4"/><path d="M24 9a12 12 0 1 0 8 19A10 10 0 1 1 24 9z" fill="#fff59d"/><text x="9" y="16" font-size="9" fill="#fff" font-family="sans-serif">z</text></svg>';

/** The arrow of the round back button (the same white circle as the home button on the map). */
export const BACK =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
