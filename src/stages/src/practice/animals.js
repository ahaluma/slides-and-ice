// Animals the stages show: the faces of a bear, a pig and a mouse. A child of four knows and names them, so they
// stand for "someone" where a question is about who gets something (docs/stages.md), and they are the second set
// of things for moving a pattern. None has a colour of the beads. Each in a 100 x 100 box.
// The stages' dark outline (INK in kit.js), written here so the pure plans can read the names without the stage.
const INK = '#3B2A1A';

const line = `stroke="${INK}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"`;
const eyes = (y) => `<circle cx="36" cy="${y}" r="5" fill="${INK}"/><circle cx="64" cy="${y}" r="5" fill="${INK}"/>`;
const pair = (x, y, r, fill, inner) =>
  [x, 100 - x]
    .map(
      (cx) =>
        `<circle cx="${cx}" cy="${y}" r="${r}" fill="${fill}" ${line}/><circle cx="${cx}" cy="${y}" r="${r * 0.5}" fill="${inner}"/>`,
    )
    .join('');

const FACES = {
  bear: `${pair(20, 22, 15, '#A56A35', '#E3B98A')}<circle cx="50" cy="54" r="41" fill="#A56A35" ${line}/>${eyes(46)}<ellipse cx="50" cy="67" rx="19" ry="15" fill="#F0D3A8"/><ellipse cx="50" cy="60" rx="7" ry="5" fill="${INK}"/><path d="M41 70 Q50 79 59 70" fill="none" ${line}/>`,
  pig: `<path d="M12 12 L40 18 L18 42 Z M88 12 L60 18 L82 42 Z" fill="#E88FA8" ${line}/><circle cx="50" cy="54" r="41" fill="#F7B3C4" ${line}/>${eyes(44)}<ellipse cx="50" cy="65" rx="19" ry="14" fill="#E88FA8" ${line}/><circle cx="43" cy="65" r="4" fill="${INK}"/><circle cx="57" cy="65" r="4" fill="${INK}"/>`,
  mouse: `${pair(21, 24, 21, '#A9B0BC', '#F3C6D0')}<circle cx="50" cy="58" r="37" fill="#C3C9D3" ${line}/>${eyes(52)}<circle cx="50" cy="68" r="6" fill="#E5677F" ${line}/><path d="M33 70 L14 66 M33 76 L15 80 M67 70 L86 66 M67 76 L85 80" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
};
export const ANIMALS = Object.keys(FACES);

export const animalSvg = (kind, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" style="display:block;overflow:visible">${FACES[kind]}</svg>`;
