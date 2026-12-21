// The two marks every button in the game and at the question gate shares (docs/ux-guide.md, section 6):
// a green circle with a white tick means "done, check it", "go on" and "yes", everywhere; a white circle
// with a red cross means "no". Written once, here, so the game (src/view/, src/sheets/) and the stages
// draw the same.
// Pure: SVG text and numbers, no DOM.

export const OK = '#2FA84A';
export const OK_LIGHT = '#8BE28F';
export const NO = '#D2453D';
export const RIM = '#3B2A1A';

// The tick and the cross in a box of 100 x 100.
export const TICK_POINTS = [
  [28, 52],
  [44, 68],
  [73, 35],
];
const TICK_D = `M${TICK_POINTS.map((p) => p.join(' ')).join(' L')}`;
const CROSS_D = 'M33 33 L67 67 M67 33 L33 67';

// A tick or a cross alone, for a button that brings its own circle (CSS: .ok, .no).
export const tick = (color = '#fff', size = 72) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TICK_D}"/></svg>`;
export const cross = (color = NO, size = 72) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-width="13" stroke-linecap="round" aria-hidden="true"><path d="${CROSS_D}"/></svg>`;

// The whole button as one picture, in a box of 100 x 100 (sheets, textures): `id` names its colour run.
export const okFace = (id = 'ok-run') =>
  `<defs><radialGradient id="${id}" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="${OK_LIGHT}"/><stop offset="1" stop-color="${OK}"/></radialGradient></defs>` +
  `<circle cx="50" cy="50" r="46" fill="url(#${id})" stroke="${RIM}" stroke-width="5"/>` +
  `<path d="${TICK_D}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`;
export const noFace = () =>
  `<circle cx="50" cy="50" r="46" fill="#fff" stroke="${RIM}" stroke-width="5"/>` +
  `<path d="${CROSS_D}" fill="none" stroke="${NO}" stroke-width="13" stroke-linecap="round"/>`;
export const okSvg = (id) => `<svg viewBox="0 0 100 100" aria-hidden="true">${okFace(id)}</svg>`;
export const noSvg = () => `<svg viewBox="0 0 100 100" aria-hidden="true">${noFace()}</svg>`;

// The CSS of the round buttons of a stage, for a stage class `c`.
export const buttonCss = (c) => `.${c} .rb.ok{background:${OK}}.${c} .rb.no{background:#fff}`;
