import { svg } from './svg.js';

/**
 * The pictures of the ice-cream shop, the goal of every round, as SVG in the drawn style. The
 * shop is cut in layers so the polar bear can stand behind its serving window: the room behind
 * the window, the bear, then the house with a hole for the window. Up close the shop is the
 * cottage of the map without its trimmings (no bunting or flowers); only the two kingfishers
 * sit on its roof. No green anywhere:
 * everything stands on the meadow.
 */
export const FLAVORS = {
  strawberry: ['#f0566a', '#ffb3bd'],
  vanilla: ['#fff3dc', '#ffffff'],
  chocolate: ['#8a5532', '#c99572'],
  lemon: ['#ffcf33', '#fff1a8'],
  blueberry: ['#4aa8f0', '#bfe3ff'],
};
export const FLAVOR_NAMES = Object.keys(FLAVORS);

export const ICE = {
  room: 'ice-room',
  shop: 'ice-shop',
  bear: 'ice-bear',
  bird: 'ice-bird',
  cone: 'ice-cone',
  bench: 'ice-bench',
  map: 'ice-shop-map',
  scoop: (flavor) => `ice-scoop-${flavor}`,
};

/** Sizes of the pictures, in stage pixels (they are drawn finer, see makeTextures). */
export const ICE_SIZE = {
  shop: { width: 640, height: 560 },
  room: { width: 300, height: 200 },
  bench: { width: 260, height: 120 },
  bear: { width: 220, height: 250 },
  bird: { width: 140, height: 120 },
  cone: { width: 60, height: 92 },
  scoop: { width: 72, height: 66 },
  map: { width: 320, height: 300 },
};

/**
 * The serving window in the shop picture (x, y from its top left), and the counter under it.
 * Like the cottage on the map, the window is on the left and the door on the right.
 */
export const WINDOW = { x: 80, y: 220, width: 290, height: 145 };
/** The middle of the serving window, from the left of the shop picture: the bear stands there. */
const SHOP_TOP = 90; // room above the shop picture for the giant ice cream
export const WINDOW_MID = WINDOW.x + WINDOW.width / 2;
// The tubs on the counter: where each flavour lies, measured from the middle of the window.
export const TUBS = ['chocolate', 'vanilla', 'strawberry', 'lemon', 'blueberry'].map((flavor, i) => ({
  flavor,
  dx: -108 + i * 54,
}));
export const TUB = { width: 50, top: WINDOW.y + WINDOW.height - 8 }; // a tub's width, and where its scoop sits

function scoop(cx, cy, r, flavor) {
  const [c, hi] = FLAVORS[flavor];
  const edge = flavor === 'vanilla' ? ' stroke="#e6cfa6" stroke-width="3"' : '';
  return (
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"${edge}/>` +
    `<path d="M${cx - r} ${cy + r * 0.3} q${r * 0.33} ${r * 0.5} ${r * 0.66} 0 q${r * 0.33} ${r * 0.5} ${r * 0.66} 0 q${r * 0.34} ${r * 0.5} ${r * 0.68} 0" fill="${c}"${edge}/>` +
    `<circle cx="${cx - r * 0.35}" cy="${cy - r * 0.38}" r="${r * 0.24}" fill="${hi}" opacity=".85"/>`
  );
}

function cone(cx, top, w, h) {
  return (
    `<path d="M${cx - w / 2} ${top} L${cx + w / 2} ${top} L${cx} ${top + h}Z" fill="#e8a956" stroke="#b87a2c" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M${cx - w * 0.3} ${top + 8} l${w * 0.55} ${h * 0.36} M${cx + w * 0.3} ${top + 8} l${-w * 0.55} ${h * 0.36} M${cx - w * 0.36} ${top + 4} l${w * 0.25} ${h * 0.6} M${cx + w * 0.36} ${top + 4} l${-w * 0.25} ${h * 0.6}" stroke="#b87a2c" stroke-width="3" stroke-linecap="round"/>`
  );
}

/** The room behind the serving window: a light wall with shelves of cones and a lamp. */
function room() {
  const { width, height } = ICE_SIZE.room;
  let s = `<rect width="${width}" height="${height}" fill="#fff4e0"/>`;
  for (let x = 0; x < width; x += 30) s += `<rect x="${x}" y="0" width="15" height="${height}" fill="#ffe7c4"/>`;
  s += `<rect x="10" y="64" width="${width - 20}" height="10" rx="4" fill="#c98a4a"/>`;
  for (let k = 0; k < 8; k++) s += cone(28 + k * 35, 30, 22, 34);
  s += `<circle cx="${width / 2}" cy="16" r="12" fill="url(#lamp)"/>`;
  return svg(width, height, s);
}

/** Bunting: little flags in the ice-cream colours on a string from (x1, y1) to (x2, y2). */
function bunting(x1, y1, x2, y2, sag) {
  const n = 9;
  const colours = ['#f0566a', '#ffcf33', '#4aa8f0', '#fff3dc', '#8a5532', '#ff9ad5'];
  const at = (t) => ({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag });
  let s = `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}" stroke="#7a5a3a" stroke-width="3" fill="none"/>`;
  for (let k = 0; k < n; k++) {
    const a = at((k + 0.5) / n);
    s += `<path d="M${a.x - 11} ${a.y} L${a.x + 11} ${a.y} L${a.x} ${a.y + 24}Z" fill="${colours[k % colours.length]}" stroke="#fff" stroke-width="2"/>`;
  }
  return s;
}

/**
 * The shop up close: the same cottage as on the map, and nothing more. Pink walls on a white
 * plinth, a red roof of round tiles with a white edge, a round window in the gable, the giant
 * ice cream on the ridge, two kingfishers on the eaves, the serving window under a mint and white awning (a hole: the room and
 * the bear show through) with the counter and five tubs, and the mint door on the right.
 */
function shopBody() {
  const { width, height } = ICE_SIZE.shop;
  const w = WINDOW;
  const base = height - 10;
  const mid = width / 2;
  const eave = 165; // where the roof meets the walls
  const peak = 25;
  let s = `<ellipse cx="${mid}" cy="${base + 2}" rx="${mid - 30}" ry="10" fill="#000" opacity=".12"/>`;
  // Walls, with the window cut out, on a white plinth.
  s += `<path fill-rule="evenodd" d="M50 ${eave - 8} H${width - 50} V${base} H50Z M${w.x} ${w.y} h${w.width} v${w.height} h${-w.width}Z" fill="#ffd3e4" stroke="#e58aae" stroke-width="7" stroke-linejoin="round"/>`;
  s += `<rect x="40" y="${base - 28}" width="${width - 80}" height="28" rx="10" fill="#ffffff" stroke="#e58aae" stroke-width="6"/>`;
  // The roof: red, with rows of round tiles, and a white edge that overhangs the walls.
  const roof = `M14 ${eave} L${mid} ${peak} L${width - 14} ${eave}Z`;
  s += `<clipPath id="shoproof"><path d="${roof}"/></clipPath>`;
  s += `<path d="${roof}" fill="#f0566a"/>`;
  s += '<g clip-path="url(#shoproof)">';
  for (let y = peak + 44, row = 0; y < eave + 28; y += 40, row++)
    for (let x = (row % 2) * 28; x < width + 28; x += 56)
      s += `<path d="M${x - 28} ${y - 16} a28 28 0 0 0 56 0" fill="none" stroke="#c93a52" stroke-width="5"/>`;
  s += '</g>';
  s += `<path d="${roof}" fill="none" stroke="#ffffff" stroke-width="14" stroke-linejoin="round"/>`;
  // A round window in the gable with a scoop in it.
  s +=
    `<circle cx="${mid}" cy="${eave - 58}" r="32" fill="#fff4e0" stroke="#ffffff" stroke-width="11"/>` +
    scoop(mid, eave - 62, 17, 'lemon');
  // The giant ice cream on the ridge.
  s +=
    cone(mid, peak - 18, 46, 58) +
    scoop(mid, peak - 24, 26, 'strawberry') +
    scoop(mid, peak - 54, 22, 'vanilla') +
    scoop(mid, peak - 80, 19, 'blueberry');
  s += `<circle cx="${mid + 3}" cy="${peak - 102}" r="8" fill="#e53935"/><path d="M${mid + 3} ${peak - 109} q5 -10 13 -12" stroke="#6d4c41" stroke-width="3" fill="none"/>`;
  // The serving window: a white frame, the counter with the tubs, and the awning above.
  s += `<rect x="${w.x - 10}" y="${w.y - 10}" width="${w.width + 20}" height="${w.height + 10}" rx="12" fill="none" stroke="#ffffff" stroke-width="12"/>`;
  s += `<rect x="${w.x - 24}" y="${w.y + w.height - 4}" width="${w.width + 48}" height="28" rx="10" fill="#fff" stroke="#e58aae" stroke-width="5"/>`;
  for (const t of TUBS) {
    const x = WINDOW_MID + t.dx;
    s += `<path d="M${x - TUB.width / 2} ${TUB.top + 12} h${TUB.width} l-6 -22 h${-(TUB.width - 12)}Z" fill="#fff" stroke="#9fb3bd" stroke-width="3" stroke-linejoin="round"/>`;
    s += scoop(x, TUB.top - 8, 20, t.flavor);
  }
  const n = 6;
  const aw = (w.width + 40) / n;
  for (let k = 0; k < n; k++) {
    const x = w.x - 20 + k * aw;
    s += `<path d="M${x} ${w.y - 52} h${aw} v24 a${aw / 2} ${aw / 2} 0 0 1 ${-aw} 0Z" fill="${k % 2 ? '#ffffff' : '#5fd6bd'}" stroke="#2fb59a" stroke-width="5" stroke-linejoin="round"/>`;
  }
  // The door: mint, round at the top, with a little round window and a knob.
  const d = { x: 420, width: 116, top: 220 };
  s += `<path d="M${d.x} ${base - 28} V${d.top + d.width / 2} a${d.width / 2} ${d.width / 2} 0 0 1 ${d.width} 0 V${base - 28}Z" fill="#2fb59a" stroke="#ffffff" stroke-width="10"/>`;
  s += `<circle cx="${d.x + d.width / 2}" cy="${d.top + 52}" r="20" fill="#bff3e7" stroke="#ffffff" stroke-width="6"/><circle cx="${d.x + d.width - 22}" cy="${base - 100}" r="8" fill="#ffcf33"/>`;
  return { width, height, body: s };
}

function shop() {
  const { width, height, body } = shopBody();
  // The giant ice cream reaches over the top of the picture: give it room.
  return svg(
    width,
    height + SHOP_TOP,
    `<g transform="translate(0,${SHOP_TOP})">${body}</g>`,
    `0 0 ${width} ${height + SHOP_TOP}`,
  );
}

/** A wooden park bench, seen from the front. */
function bench() {
  const { width, height } = ICE_SIZE.bench;
  let s = `<ellipse cx="${width / 2}" cy="${height - 6}" rx="${width / 2 - 10}" ry="6" fill="#000" opacity=".12"/>`;
  for (const x of [26, width - 40])
    s += `<rect x="${x}" y="60" width="14" height="${height - 64}" rx="5" fill="#6d4c41"/>`;
  s += `<rect x="6" y="4" width="${width - 12}" height="20" rx="8" fill="url(#wood)"/><rect x="6" y="30" width="${width - 12}" height="20" rx="8" fill="url(#wood)"/>`;
  s += `<rect x="0" y="56" width="${width}" height="22" rx="9" fill="url(#wood)" stroke="#8d5a2b" stroke-width="3"/>`;
  return svg(width, height, s);
}

/** The polar bear with a red and white cap. */
function bear() {
  const { width, height } = ICE_SIZE.bear;
  const x = width / 2;
  const fur = 'fill="#f7f9fb" stroke="#c8d3da" stroke-width="5"';
  let s = `<ellipse cx="${x}" cy="${height - 50}" rx="88" ry="74" ${fur}/>`;
  s += `<ellipse cx="${x - 78}" cy="${height - 70}" rx="22" ry="36" ${fur}/><ellipse cx="${x + 78}" cy="${height - 70}" rx="22" ry="36" ${fur}/>`;
  s += `<circle cx="${x - 46}" cy="44" r="20" ${fur}/><circle cx="${x + 46}" cy="44" r="20" ${fur}/><circle cx="${x - 46}" cy="44" r="9" fill="#e5ecf0"/><circle cx="${x + 46}" cy="44" r="9" fill="#e5ecf0"/>`;
  s += `<circle cx="${x}" cy="92" r="62" ${fur}/>`;
  s += `<path d="M${x - 46} 46 q46 -44 92 0Z" fill="#f0566a"/><rect x="${x - 50}" y="40" width="100" height="14" rx="7" fill="#fff" stroke="#e6e6e6" stroke-width="2"/>`;
  s += `<circle cx="${x - 22}" cy="84" r="7" fill="#12343b"/><circle cx="${x + 22}" cy="84" r="7" fill="#12343b"/><circle cx="${x - 20}" cy="82" r="2.5" fill="#fff"/><circle cx="${x + 24}" cy="82" r="2.5" fill="#fff"/>`;
  s += `<ellipse cx="${x}" cy="112" rx="26" ry="20" fill="#eef2f4"/><ellipse cx="${x}" cy="102" rx="11" ry="8" fill="#12343b"/>`;
  s += `<path d="M${x - 12} 122 q12 12 24 0" stroke="#12343b" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  s += `<circle cx="${x - 40}" cy="108" r="9" fill="#ffb3bd" opacity=".6"/><circle cx="${x + 40}" cy="108" r="9" fill="#ffb3bd" opacity=".6"/>`;
  return svg(width, height, s);
}

/**
 * A sitting kingfisher, looking right: round body, big head, long pointed dark beak, short tail,
 * blue back and head, orange belly and cheek, a white throat. Its feet are at the bottom middle.
 * Two sit on the roof of the shop, up close and on the map.
 */
function bird() {
  const { width, height } = ICE_SIZE.bird;
  const g = `<g transform="translate(${width / 2 - 14},${height - 60}) scale(1.05)">` + birdBody() + '</g>';
  return svg(width, height, g);
}

function birdBody() {
  return (
    '<path d="M-14 26 L-30 50 L-18 52 L-6 30Z" fill="#0f6fa8"/>' +
    '<ellipse cx="-2" cy="14" rx="24" ry="28" fill="#f08a3c"/>' +
    '<path d="M-24 0 C-30 20 -24 40 -8 44 C-14 30 -12 12 -4 -4Z" fill="#1aa3d9"/>' +
    '<path d="M-20 6 C-22 18 -18 30 -10 36" stroke="#7fe0ff" stroke-width="4" fill="none" stroke-dasharray="3 6" stroke-linecap="round"/>' +
    '<circle cx="4" cy="-22" r="24" fill="#1aa3d9"/>' +
    '<path d="M-14 -34 q12 -6 26 0" stroke="#7fe0ff" stroke-width="3" fill="none" stroke-dasharray="2 5" stroke-linecap="round"/>' +
    '<path d="M2 -20 C10 -10 22 -10 26 -16 C22 -6 8 -4 0 -10Z" fill="#f08a3c"/>' +
    '<ellipse cx="14" cy="-2" rx="9" ry="6" fill="#fff"/>' +
    '<circle cx="14" cy="-26" r="5" fill="#12343b"/><circle cx="15.5" cy="-27.5" r="1.6" fill="#fff"/>' +
    '<path d="M24 -24 L74 -18 L24 -14Z" fill="#1e2a30"/>' +
    '<path d="M-6 42 v10 M4 42 v10 M-10 52 h8 M0 52 h8" stroke="#e8503a" stroke-width="4" stroke-linecap="round"/>'
  );
}

/**
 * The shop on the map: a little cottage, only a bit bigger than a village. Pink walls, a red
 * roof of round tiles with a giant ice cream on its ridge, a serving window with a mint awning
 * where the bear looks out, a mint door, flowers, bunting and the two kingfishers on the eaves.
 */
function onMap() {
  const { width, height } = ICE_SIZE.map;
  const base = height - 10;
  const mid = width / 2;
  const eave = 172; // where the roof meets the walls
  const peak = 94;
  let s = `<ellipse cx="${mid}" cy="${base + 3}" rx="128" ry="9" fill="#000" opacity=".12"/>`;
  // Walls with a white plinth.
  s += `<rect x="56" y="${eave - 6}" width="${width - 112}" height="${base - eave + 6}" rx="6" fill="#ffd3e4" stroke="#e58aae" stroke-width="5"/>`;
  s += `<rect x="50" y="${base - 16}" width="${width - 100}" height="16" rx="6" fill="#fff" stroke="#e58aae" stroke-width="4"/>`;
  // The roof: red, with rows of round tiles, and a white edge that overhangs the walls.
  const roof = `M30 ${eave} L${mid} ${peak} L${width - 30} ${eave}Z`;
  s += `<clipPath id="roofclip"><path d="${roof}"/></clipPath>`;
  s += `<path d="${roof}" fill="#f0566a"/>`;
  s += '<g clip-path="url(#roofclip)">';
  for (let y = peak + 22, row = 0; y < eave + 14; y += 20, row++)
    for (let x = 20 + (row % 2) * 14; x < width; x += 28)
      s += `<path d="M${x - 14} ${y - 8} a14 14 0 0 0 28 0" fill="none" stroke="#c93a52" stroke-width="3"/>`;
  s += '</g>';
  s += `<path d="${roof}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linejoin="round"/>`;
  // A round window in the gable with a scoop in it.
  s +=
    `<circle cx="${mid}" cy="${eave - 34}" r="17" fill="#fff4e0" stroke="#ffffff" stroke-width="6"/>` +
    scoop(mid, eave - 36, 9, 'lemon');
  // The giant ice cream on the ridge.
  s +=
    cone(mid, peak - 26, 34, 44) +
    scoop(mid, peak - 30, 18, 'strawberry') +
    scoop(mid, peak - 50, 15, 'vanilla') +
    scoop(mid, peak - 66, 12, 'blueberry');
  s += `<circle cx="${mid + 3}" cy="${peak - 80}" r="5" fill="#e53935"/><path d="M${mid + 3} ${peak - 84} q3 -6 8 -7" stroke="#6d4c41" stroke-width="2.5" fill="none"/>`;
  // The serving window: the bear looks out under a mint and white awning.
  const w = { x: 74, y: 204, width: 92, height: 50 };
  s += `<rect x="${w.x}" y="${w.y}" width="${w.width}" height="${w.height}" fill="#fff4e0"/>`;
  const bx = w.x + w.width / 2;
  const by = w.y + 46; // the bear's chin, above the counter
  s += `<circle cx="${bx - 17}" cy="${by - 36}" r="7" fill="#f7f9fb" stroke="#c8d3da" stroke-width="3"/><circle cx="${bx + 17}" cy="${by - 36}" r="7" fill="#f7f9fb" stroke="#c8d3da" stroke-width="3"/>`;
  s += `<circle cx="${bx}" cy="${by - 18}" r="22" fill="#f7f9fb" stroke="#c8d3da" stroke-width="3"/>`;
  s += `<circle cx="${bx - 8}" cy="${by - 22}" r="3.5" fill="#12343b"/><circle cx="${bx + 8}" cy="${by - 22}" r="3.5" fill="#12343b"/><ellipse cx="${bx}" cy="${by - 13}" rx="5" ry="4" fill="#12343b"/>`;
  s += `<rect x="${w.x - 5}" y="${w.y - 5}" width="${w.width + 10}" height="${w.height + 5}" rx="6" fill="none" stroke="#ffffff" stroke-width="6"/>`;
  s += `<rect x="${w.x - 12}" y="${w.y + w.height - 2}" width="${w.width + 24}" height="13" rx="5" fill="#fff" stroke="#e58aae" stroke-width="3"/>`;
  for (const [dx, f] of [
    [-34, 'chocolate'],
    [34, 'lemon'],
  ])
    s += scoop(bx + dx, w.y + w.height - 8, 8, f);
  const n = 5;
  const aw = (w.width + 20) / n;
  for (let k = 0; k < n; k++) {
    const x = w.x - 10 + k * aw;
    s += `<path d="M${x} ${w.y - 26} h${aw} v12 a${aw / 2} ${aw / 2} 0 0 1 ${-aw} 0Z" fill="${k % 2 ? '#ffffff' : '#5fd6bd'}" stroke="#2fb59a" stroke-width="3" stroke-linejoin="round"/>`;
  }
  // The door: mint, round at the top, with a little round window and a knob.
  const d = { x: 190, width: 52, top: 192 };
  s += `<path d="M${d.x} ${base - 14} V${d.top + d.width / 2} a${d.width / 2} ${d.width / 2} 0 0 1 ${d.width} 0 V${base - 14}Z" fill="#2fb59a" stroke="#ffffff" stroke-width="5"/>`;
  s += `<circle cx="${d.x + d.width / 2}" cy="${d.top + 24}" r="9" fill="#bff3e7" stroke="#ffffff" stroke-width="3"/><circle cx="${d.x + d.width - 11}" cy="${base - 46}" r="4" fill="#ffcf33"/>`;
  // Flowers by the walls.
  for (const x of [52, width - 52])
    for (const [dx, dy, c] of [
      [-10, 0, '#ff6f91'],
      [6, -6, '#ffd84d'],
      [14, 4, '#ff9ad5'],
    ])
      s += `<circle cx="${x + dx}" cy="${base - 14 + dy}" r="7" fill="${c}"/><circle cx="${x + dx}" cy="${base - 14 + dy}" r="2.5" fill="#fff6c2"/>`;
  // Bunting under the eaves, and the two kingfishers sitting on them.
  s += bunting(40, eave + 2, width - 40, eave + 2, 5).replace(/M(\S+) (\S+) L(\S+) (\S+) L(\S+) (\S+)Z/g, (m, ...v) => {
    const [x1, y1, x2, y2, x3, y3] = v.slice(0, 6).map(Number);
    const c = (x1 + x2) / 2;
    return `M${c - (c - x1) * 0.6} ${y1} L${c + (x2 - c) * 0.6} ${y2} L${x3} ${y1 + (y3 - y1) * 0.6}Z`;
  });
  s += `<g transform="translate(40,${eave - 26}) scale(0.5)">${birdBody()}</g><g transform="translate(${width - 40},${eave - 26}) scale(-0.5,0.5)">${birdBody()}</g>`;
  return svg(width, height, s);
}

/** The pictures of the shop scene, as { key: svg } for makeTextures. */
export function iceTextures() {
  const out = {
    [ICE.room]: room(),
    [ICE.shop]: shop(),
    [ICE.bear]: bear(),
    [ICE.bird]: bird(),
    [ICE.bench]: bench(),
    [ICE.map]: onMap(),
  };
  out[ICE.cone] = svg(ICE_SIZE.cone.width, ICE_SIZE.cone.height, cone(ICE_SIZE.cone.width / 2, 6, 50, 82));
  for (const f of FLAVOR_NAMES)
    out[ICE.scoop(f)] = svg(ICE_SIZE.scoop.width, ICE_SIZE.scoop.height, scoop(36, 32, 28, f));
  return out;
}
