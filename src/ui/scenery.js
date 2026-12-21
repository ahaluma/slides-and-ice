import { NATURE } from '../view/natureart.js';
import { RAINBOW } from '../view/sceneryart.js';

/**
 * The meadow of the game map, for the landing page and the parent area (plain SVG, no Phaser):
 * the trees of view/natureart.js under the sky of the map's horizon.
 */

const FLOWER = (c) =>
  `${Array.from({ length: 5 }, (_, k) => `<circle cx="${(5 * Math.cos(k * 1.256)).toFixed(1)}" cy="${(5 * Math.sin(k * 1.256)).toFixed(1)}" r="4" fill="${c}"/>`).join('')}<circle r="3" fill="#ffb52e"/>`;

const nature = (name) => ({ body: NATURE[name].body, box: NATURE[name].box.join(' ') });

const PIECES = {
  tree: nature('tree'),
  slender: nature('slender'),
  blossom: nature('blossom'),
  pine: nature('pine'),
  bush: nature('bush'),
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
  ['slender', 11, 40, 66],
  ['tree', 4, 45, 116],
  ['pine', 89, 38, 70],
  ['pine', 95, 42, 88],
  ['bush', 86, 60, 64],
  ['blossom', 7, 76, 104],
  ['tree', 94, 97, 132],
  ['bush', 87, 99, 70],
  ['bush', 13, 98, 74],
  ['flower-white', 22, 46, 16],
  ['flower-yellow', 74, 52, 16],
  ['flower-pink', 17, 58, 16],
  ['flower-violet', 91, 70, 16],
  ['flower-white', 80, 76, 16],
  ['flower-yellow', 30, 90, 16],
  ['flower-pink', 62, 96, 16],
  ['flower-violet', 25, 66, 16],
  ['flower-white', 4, 58, 16],
];

/** The sky over the meadow: the sun, clouds, the rainbow, and blue mountains behind soft hills. */
function skySvg() {
  const bows = RAINBOW.map(
    (c, i) => `<circle cx="1010" cy="470" r="${330 - i * 13}" fill="none" stroke="${c}" stroke-width="13.6"/>`,
  ).join('');
  const at = (name, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${NATURE[name].body}</g>`;
  return `<svg class="sky" viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
<linearGradient id="ls-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74c6f2"/><stop offset=".5" stop-color="#c2e9fb"/><stop offset=".86" stop-color="#eef9fb"/></linearGradient>
<linearGradient id="ls-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a5cfe9"/><stop offset="1" stop-color="#e9f5f3"/></linearGradient>
<linearGradient id="ls-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6f0cf"/><stop offset="1" stop-color="#b9e2bf"/></linearGradient>
<linearGradient id="ls-near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d3f2a4"/><stop offset=".55" stop-color="#aee07c"/><stop offset="1" stop-color="#a6dc77" stop-opacity="0"/></linearGradient></defs>
<rect width="1600" height="380" fill="url(#ls-sky)"/>${at('sun', 470, 96, 0.8)}<g opacity=".8">${bows}</g>
${at('cloud', 250, 120, 1)}${at('wisp', 640, 70, 0.8)}${at('cloud', 1330, 96, 1.1)}${at('wisp', 1080, 150, 0.6)}
<path d="M0 290 Q90 236 180 268 T370 252 Q450 214 540 262 T760 270 Q880 226 980 262 T1200 250 Q1300 216 1400 262 T1600 256 V400 H0Z" fill="url(#ls-far)"/>
<path d="M0 316 Q220 262 460 306 T920 304 T1310 300 T1600 292 V400 H0Z" fill="url(#ls-hill)"/>
<path d="M0 346 Q300 312 640 342 T1180 336 T1600 338 V400 H0Z" fill="url(#ls-near)"/></svg>`;
}

/** The meadow behind a page: the sky, soft patches of light and shade, trees, bushes and flowers. */
export function meadowHtml() {
  const pieces = LAYOUT.map(
    ([name, x, y, w]) =>
      `<span class="piece ${name.split('-')[0]}" style="left:${x}%;top:${y}%;width:${w}px">${pieceSvg(name)}</span>`,
  ).join('');
  return `${skySvg()}<div class="patch a"></div><div class="patch b"></div><div class="patch c"></div>${pieces}`;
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
