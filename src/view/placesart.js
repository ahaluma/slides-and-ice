import { svg } from './svg.js';

/**
 * The village on the map: a ring of hedges with a cottage and the slide's tower, and the door in
 * front, shut or open; and the tent of the playground. Drawn around the village's place 0, 0, in the light of view/natureart.js.
 */

/** Roof colours: in the light, and in the shade. */
const ROOFS = [
  ['#ff8f80', '#e3503f'],
  ['#74aeea', '#3a74bb'],
  ['#ffcd6b', '#ee9a1c'],
  ['#9f86e6', '#6247b8'],
  ['#ffb0c9', '#ec7299'],
];
export const LOOKS = ROOFS.length;

export const VILLAGE = { box: [-126, -136, 252, 194], door: [-42, -66, 84, 114], tent: [-126, -160, 252, 222] };
export const tentKey = (open) => `playground-tent-${open ? 'open' : 'shut'}`;
export const villageKey = (look) => `village-${look % LOOKS}`;
export const villageDoorKey = (open) => `village-door-${open ? 'open' : 'shut'}`;

const roofGrad = (id, [a, b]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

function roof(id, x, y, half, height) {
  const path = `M${x - half} ${y} L${x} ${y - height} L${x + half} ${y}Z`;
  let s = `<path d="${path}" fill="url(#${id})" stroke="url(#${id})" stroke-width="9" stroke-linejoin="round"/>`;
  s += `<path d="M${x - half + 3} ${y - 2} L${x} ${y - height + 1}" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`;
  return s + `<path d="M${x - half - 1} ${y + 4} H${x + half + 1}" stroke="#4a2b1c" stroke-width="3" opacity=".18"/>`;
}

const hedge = (list) =>
  list
    .map(
      ([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#v-hedge)"/><path d="M${x - r * 0.6} ${y - r * 0.25} q${r * 0.4} ${-r * 0.55} ${r * 0.9} ${-r * 0.3}" fill="none" stroke="#d5f3a4" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,
    )
    .join('');

function village(look) {
  const chute = 'M74 -72 C112 -74 112 -48 86 -42 C64 -36 80 -18 112 -16';
  let s =
    `<defs>${roofGrad('v-house', ROOFS[(look + 1) % LOOKS])}${roofGrad('v-tower', ROOFS[look])}` +
    '<radialGradient id="v-hedge" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#9edc79"/><stop offset=".5" stop-color="#55b25c"/><stop offset="1" stop-color="#35884a"/></radialGradient>' +
    '<radialGradient id="v-sand" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#fdeec4"/><stop offset="1" stop-color="#ecd094"/></radialGradient>' +
    '<linearGradient id="v-wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#efdcbd"/></linearGradient>' +
    '<linearGradient id="v-chute" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bd97ff"/><stop offset="1" stop-color="#ff83c4"/></linearGradient></defs>';
  s += '<ellipse cx="6" cy="27" rx="119" ry="29" fill="#1d5a2a" opacity=".2"/>';
  // The hedge behind, and the sandy yard.
  s += hedge([
    [-92, -22, 17],
    [-66, -38, 17],
    [-36, -47, 17],
    [-4, -50, 17],
    [28, -48, 17],
    [60, -40, 17],
    [90, -24, 17],
  ]);
  s += '<ellipse cx="0" cy="-12" rx="103" ry="41" fill="url(#v-sand)"/>';
  // The cottage: chimney, wall, roof, a window with light in it, a door.
  s += '<ellipse cx="-56" cy="-20" rx="36" ry="7" fill="#7a5a24" opacity=".18"/>';
  s +=
    '<rect x="-51" y="-91" width="9" height="22" rx="2" fill="#c9805a"/><rect x="-53" y="-93" width="13" height="5" rx="2" fill="#a9623f"/>';
  s += '<rect x="-86" y="-62" width="50" height="42" rx="6" fill="url(#v-wall)"/>';
  s += '<path d="M-86 -56 H-36" stroke="#8a5a2f" stroke-width="6" opacity=".16"/>' + roof('v-house', -61, -60, 32, 32);
  s +=
    '<path d="M-79 -20 V-35 A7.5 7.5 0 0 1 -64 -35 V-20Z" fill="#b9783f"/><circle cx="-67" cy="-28" r="1.4" fill="#ffe08a"/>';
  s +=
    '<rect x="-56" y="-46" width="14" height="14" rx="3" fill="#ffe9a3" stroke="#a9703c" stroke-width="2.5"/><path d="M-49 -46 V-32 M-56 -39 H-42" stroke="#a9703c" stroke-width="1.6"/>';
  // The slide's tower.
  s += '<ellipse cx="62" cy="-17" rx="42" ry="7" fill="#7a5a24" opacity=".18"/>';
  s +=
    '<rect x="28" y="-92" width="8" height="75" rx="4" fill="url(#wood)"/><rect x="64" y="-92" width="8" height="75" rx="4" fill="url(#wood)"/>';
  for (const y of [-58, -44, -30]) s += `<rect x="34" y="${y}" width="32" height="5" rx="2.5" fill="#e7b077"/>`;
  s +=
    '<rect x="23" y="-77" width="54" height="10" rx="5" fill="#c98a4c"/><rect x="23" y="-77" width="54" height="4" rx="2" fill="#f0c088"/>';
  s += roof('v-tower', 50, -94, 28, 28);
  s += `<path d="${chute}" transform="translate(0,4)" fill="none" stroke="#6d45b5" stroke-width="18" stroke-linecap="round" opacity=".25"/><path d="${chute}" fill="none" stroke="url(#v-chute)" stroke-width="17" stroke-linecap="round"/><path d="${chute}" transform="translate(0,-2)" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".38"/>`;
  // The hedge in front, open in the middle for the door.
  s += hedge([
    [-101, 2, 19],
    [-79, 15, 20],
    [-53, 23, 20],
    [53, 23, 20],
    [79, 15, 20],
    [101, 2, 19],
  ]);
  return svg(VILLAGE.box[2], VILLAGE.box[3], s, VILLAGE.box.join(' '));
}

function door(open) {
  let s =
    '<defs><linearGradient id="v-frame" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#457d8f"/><stop offset="1" stop-color="#234a58"/></linearGradient>' +
    '<linearGradient id="v-way" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8f3ff"/><stop offset=".6" stop-color="#eef8d8"/><stop offset="1" stop-color="#f6dfa8"/></linearGradient></defs>';
  s += '<path d="M-34 44 V-2 A34 34 0 0 1 34 -2 V44Z" fill="url(#v-frame)"/>';
  if (open) {
    s += '<path d="M-26 44 V-2 A26 26 0 0 1 26 -2 V44Z" fill="url(#v-way)"/>';
    s +=
      '<path d="M-26 44 V-2 Q-25 -12 -15 -22 V44Z" fill="#ff8f5e"/><path d="M26 44 V-2 Q25 -12 15 -22 V44Z" fill="#e5593a"/>';
  } else {
    s +=
      '<path d="M-26 44 V-2 A26 26 0 0 1 26 -2 V44Z" fill="url(#doorfill)"/><path d="M-20 42 V-2 A20 20 0 0 1 -4 -21 V42Z" fill="#fff" opacity=".14"/><path d="M0 -28 V44" stroke="#c94a2c" stroke-width="3"/>';
    for (const x of [-12, 12])
      s += `<circle cx="${x}" cy="4" r="8" fill="#2d5b6b"/><circle cx="${x}" cy="4" r="5" fill="#bfeaff"/><circle cx="${x - 1.5}" cy="2.5" r="1.7" fill="#fff"/>`;
  }
  const lamp = open ? ['#b4ffbd', '#36c75c'] : ['#ff9a90', '#ee3a30'];
  s += `<defs><radialGradient id="v-lamp" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="${lamp[0]}"/><stop offset="1" stop-color="${lamp[1]}"/></radialGradient></defs>`;
  if (open) s += '<circle cx="0" cy="-46" r="18" fill="#8dff9a" opacity=".4"/>';
  s +=
    '<circle cx="0" cy="-46" r="13" fill="url(#v-frame)"/><circle cx="0" cy="-46" r="9" fill="url(#v-lamp)"/><circle cx="-3" cy="-49" r="2.6" fill="#fff" opacity=".85"/>';
  return svg(VILLAGE.door[2], VILLAGE.door[3], s, VILLAGE.door.join(' '));
}

/**
 * The striped tent of the playground. Open, with its two cards in front (a star; a triangle and a
 * dot); shut, its cloth is laced up and the cards are away.
 */
function tent(open) {
  let s =
    '<defs><radialGradient id="v-hedge" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#9edc79"/><stop offset=".5" stop-color="#55b25c"/><stop offset="1" stop-color="#35884a"/></radialGradient>' +
    '<radialGradient id="v-sand" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#fdeec4"/><stop offset="1" stop-color="#ecd094"/></radialGradient>' +
    '<linearGradient id="t-shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#5b1f3a" stop-opacity=".28"/></linearGradient>' +
    '<linearGradient id="t-in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3596"/><stop offset="1" stop-color="#8d6fe0"/></linearGradient></defs>';
  s += '<ellipse cx="6" cy="14" rx="116" ry="42" fill="#1d5a2a" opacity=".18"/>';
  s += hedge(
    [-94, -70, -40, -8, 24, 56, 84, 100].map((x) => [x, -10 - 38 * Math.sqrt(Math.max(0, 1 - (x / 104) ** 2)), 15]),
  );
  s += '<ellipse cx="0" cy="-8" rx="106" ry="42" fill="url(#v-sand)"/>';
  s += '<ellipse cx="6" cy="8" rx="82" ry="13" fill="#7a5a24" opacity=".25"/>';
  const edge = (t) => [-74 + 148 * t, 4 + 9 * Math.sin(Math.PI * t)];
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = edge(i / 6);
    const [bx, by] = edge((i + 1) / 6);
    s += `<path d="M0 -122 Q${ax * 0.4} -56 ${ax} ${ay} Q${(ax + bx) / 2} ${(ay + by) / 2 + 5} ${bx} ${by} Q${bx * 0.4} -56 0 -122Z" fill="${i % 2 ? '#fff8ec' : '#ff6f61'}"/>`;
  }
  s += '<path d="M0 -122 Q-30 -56 -74 4 Q0 24 74 4 Q30 -56 0 -122Z" fill="url(#t-shade)"/>';
  if (open) s += '<path d="M-26 12 Q-10 -20 0 -58 Q10 -20 26 12 Q0 17 -26 12Z" fill="url(#t-in)"/>';
  else {
    s +=
      '<path d="M-26 12 Q-10 -20 0 -58 Q10 -20 26 12 Q0 17 -26 12Z" fill="#ffd9c2" stroke="#e3503f" stroke-width="3"/>';
    s += '<path d="M0 -56 V14" stroke="#7a3b2c" stroke-width="3" stroke-linecap="round"/>';
    for (const y of [-30, -14, 2])
      s += `<path d="M-7 ${y - 4} L7 ${y + 4} M7 ${y - 4} L-7 ${y + 4}" stroke="#7a3b2c" stroke-width="3" stroke-linecap="round"/>`;
  }
  s +=
    '<rect x="-3" y="-154" width="6" height="36" rx="3" fill="url(#wood)"/><path d="M3 -153 Q22 -156 41 -143 Q22 -140 3 -132Z" fill="#ffb52e"/>';
  if (!open) return svg(VILLAGE.tent[2], VILLAGE.tent[3], s, VILLAGE.tent.join(' '));
  const star = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 7 : 15;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(-80 + Math.cos(a) * r).toFixed(1)},${(20 + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  s += `<circle cx="-77" cy="25" r="29" fill="#12343b" opacity=".22"/><circle cx="-80" cy="20" r="28" fill="#fff" stroke="#12343b" stroke-width="3"/><polygon points="${star}" fill="#ffc21a" stroke="#ffc21a" stroke-width="2" stroke-linejoin="round"/>`;
  s +=
    '<rect x="53" y="-3" width="51" height="57" rx="8" fill="#12343b" opacity=".22"/><rect x="50" y="-8" width="50" height="56" rx="8" fill="#fff" stroke="#12343b" stroke-width="3"/>';
  s += '<path d="M62 14 L75 -2 L88 14Z" fill="#3f8fe6"/><circle cx="75" cy="32" r="9" fill="#ef3b2f"/>';
  return svg(VILLAGE.tent[2], VILLAGE.tent[3], s, VILLAGE.tent.join(' '));
}

/** The pictures as { key: svg } for makeTextures. */
export function placesTextures() {
  const out = {
    [villageDoorKey(false)]: door(false),
    [villageDoorKey(true)]: door(true),
    [tentKey(true)]: tent(true),
    [tentKey(false)]: tent(false),
  };
  for (let i = 0; i < LOOKS; i++) out[villageKey(i)] = village(i);
  return out;
}
