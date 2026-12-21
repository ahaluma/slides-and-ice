import { svg } from './svg.js';
import { okFace } from '../stages/src/stage/marks.js';

/**
 * The pictures of the automatic door, as SVG in the approved drawn style. Each is one part that
 * the scene places and moves: the machine stays, the button goes down, the leaves of the door
 * slide open. Sizes are in stage pixels (see obstacles/door/layout.js).
 */
const ball = (cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#ball)"/><circle cx="${cx - r * 0.3}" cy="${cy - r * 0.35}" r="${r * 0.26}" fill="#fff" opacity=".8"/>`;

/**
 * The machine: body, display, the dark panel of the counter, tube, the seat of the button and the
 * flap. 270 x 410; the body starts at 10, 60. Violet, so it stands out from the green meadow.
 */
function machine() {
  return svg(
    270,
    410,
    '<rect x="10" y="60" width="250" height="342" rx="36" fill="url(#mach)"/>' +
      '<rect x="10" y="60" width="250" height="342" rx="36" fill="none" stroke="#1d4c9e" stroke-width="6"/>' +
      '<rect x="24" y="74" width="26" height="314" rx="13" fill="#fff" opacity=".16"/>' +
      '<rect x="36" y="392" width="50" height="18" rx="8" fill="#1d4c9e"/><rect x="184" y="392" width="50" height="18" rx="8" fill="#1d4c9e"/>' +
      '<rect x="128" y="34" width="14" height="30" rx="6" fill="#1d4c9e"/><circle cx="135" cy="28" r="15" fill="#ffd84d"/><circle cx="130" cy="23" r="4" fill="#fff" opacity=".8"/>' +
      '<rect x="46" y="76" width="178" height="96" rx="20" fill="#12343b"/><rect x="53" y="83" width="164" height="82" rx="14" fill="#fffbe8"/>' +
      '<rect x="33" y="238" width="68" height="158" rx="28" fill="#0f2c33"/><rect x="38" y="243" width="58" height="148" rx="24" fill="#e9fbff"/>' +
      '<rect x="128" y="188" width="112" height="72" rx="14" fill="#12343b"/>' +
      '<circle cx="184" cy="318" r="42" fill="#12343b"/><circle cx="184" cy="312" r="42" fill="#e9eef0"/>' +
      '<rect x="150" y="364" width="68" height="28" rx="10" fill="#12343b"/><rect x="155" y="369" width="58" height="18" rx="6" fill="#1d4c9e"/><path d="M163 378 h42" stroke="#12343b" stroke-width="4" stroke-linecap="round"/>',
  );
}

const pictures = {
  'door-ball': () => svg(48, 48, ball(24, 24, 22)),
  'door-machine': machine,
  // Lies over the balls in the tube: the shine of the glass.
  'door-tube-glass': () => svg(58, 148, '<rect width="58" height="148" rx="24" fill="url(#glass)"/>'),
  // A lamp of the counter: one goes on for every ball in the machine.
  'door-count-off': () => svg(28, 28, '<circle cx="14" cy="14" r="7.5" fill="#3d5a63"/>'),
  'door-count-on': () =>
    svg(
      28,
      28,
      '<circle cx="14" cy="14" r="12" fill="#ffe476" opacity=".35"/><circle cx="14" cy="14" r="7.5" fill="url(#lamp)"/>',
    ),
  // Closes the tube on the higher levels: nothing inside can be seen.
  'door-tube-cover': () =>
    svg(
      68,
      158,
      '<rect width="68" height="158" rx="28" fill="#0f2c33"/><rect x="5" y="5" width="58" height="148" rx="24" fill="#1d4c9e"/><rect x="12" y="14" width="10" height="130" rx="5" fill="#fff" opacity=".14"/>' +
        [28, 79, 130].map((y) => `<circle cx="34" cy="${y}" r="5" fill="#0f2c33" opacity=".45"/>`).join(''),
    ),
  // The slot: a yellow funnel; its mouth is at 60, 16.
  'door-funnel': () =>
    svg(
      120,
      60,
      '<path d="M7 16 L113 16 L91 54 L29 54Z" fill="#ffd23c" stroke="#e7a90f" stroke-width="6" stroke-linejoin="round"/>' +
        '<ellipse cx="60" cy="20" rx="46" ry="13" fill="#12343b"/><ellipse cx="60" cy="16" rx="53" ry="13" fill="none" stroke="#ffd23c" stroke-width="6"/>',
    ),
  'door-button': () =>
    svg(
      76,
      76,
      // The game's "done" mark (src/stages/src/stage/marks.js), with a shine as on every machine part.
      `<g transform="scale(.76)">${okFace('door-ok')}</g><ellipse cx="28" cy="24" rx="12" ry="7" fill="#fff" opacity=".45"/>`,
    ),
  // What is seen through the open door: the way to the ladder.
  'door-inside': () =>
    svg(
      120,
      209,
      '<defs><linearGradient id="in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfeaff"/><stop offset=".7" stop-color="#e9f9e0"/><stop offset="1" stop-color="#f7e2b0"/></linearGradient></defs>' +
        '<path d="M0 209 L0 60 A60 60 0 0 1 120 60 L120 209Z" fill="url(#in)"/><path d="M34 209 Q60 150 52 120 L74 120 Q72 150 92 209Z" fill="#f2d7a0"/>',
    ),
  // The left leaf of the door (the right one is the same, mirrored).
  'door-leaf': () =>
    svg(
      60,
      209,
      '<path d="M0 209 L0 60 A60 60 0 0 1 60 0 L60 209Z" fill="url(#doorfill)"/><path d="M12 203 L12 62 A48 48 0 0 1 52 16 L52 203Z" fill="#fff" opacity=".13"/>' +
        '<path d="M58 0 V209" stroke="#c94a2c" stroke-width="4"/><circle cx="30" cy="92" r="17" fill="#2d5b6b"/><circle cx="30" cy="92" r="12" fill="#bfeaff"/><circle cx="26" cy="88" r="4" fill="#fff" opacity=".8"/>',
    ),
  // The frame of the door between two hedges; the opening is free. 300 x 290, ground at 280, door in the middle.
  'door-frame': () =>
    svg(
      300,
      290,
      '<defs><radialGradient id="hedge" gradientUnits="userSpaceOnUse" cx="46" cy="104" r="170"><stop offset="0" stop-color="#a5de7c"/><stop offset=".4" stop-color="#55b25c"/><stop offset="1" stop-color="#2f8046"/></radialGradient>' +
        '<radialGradient id="hedge2" gradientUnits="userSpaceOnUse" cx="226" cy="96" r="180"><stop offset="0" stop-color="#a5de7c"/><stop offset=".4" stop-color="#55b25c"/><stop offset="1" stop-color="#2f8046"/></radialGradient></defs>' +
        '<ellipse cx="150" cy="280" rx="140" ry="10" fill="#000" opacity=".13"/>' +
        '<rect x="34" y="130" width="62" height="150" rx="26" fill="url(#hedge)"/><circle cx="64" cy="130" r="36" fill="url(#hedge)"/>' +
        '<rect x="204" y="130" width="78" height="150" rx="26" fill="url(#hedge2)"/><circle cx="244" cy="130" r="42" fill="url(#hedge2)"/>' +
        '<path d="M40 116 q9 -12 20 -3 M44 150 q9 -12 20 -3 M40 200 q9 -12 20 -3 M224 108 q9 -12 20 -3 M248 128 q9 -12 20 -3 M232 172 q9 -12 20 -3" fill="none" stroke="#dcf6ac" stroke-width="4" stroke-linecap="round" opacity=".65"/>' +
        '<path fill-rule="evenodd" d="M76 280 L76 131 A74 74 0 0 1 224 131 L224 280Z M90 280 L90 131 A60 60 0 0 1 210 131 L210 280Z" fill="#2d5b6b"/>',
    ),
  'door-lamp-red': () =>
    svg(
      44,
      44,
      '<circle cx="22" cy="22" r="20" fill="#2d5b6b"/><circle cx="22" cy="22" r="13" fill="#ff5348"/><circle cx="18" cy="18" r="4" fill="#fff" opacity=".7"/>',
    ),
  'door-lamp-green': () =>
    svg(
      60,
      60,
      '<circle cx="30" cy="30" r="29" fill="#8dff9a" opacity=".45"/><circle cx="30" cy="30" r="20" fill="#2d5b6b"/><circle cx="30" cy="30" r="13" fill="#3ddc6a"/><circle cx="26" cy="26" r="4" fill="#fff" opacity=".8"/>',
    ),
  // The basket: the balls lie behind it and look out over the rim. 220 x 112, rim on top.
  'door-basket': () => {
    let s = '<path d="M14 16 L206 16 L184 100 Q110 112 36 100Z" fill="#d99a5b"/>';
    for (let i = -3; i <= 3; i++)
      s += `<path d="M${110 + i * 26} 18 L${110 + i * 21} 102" stroke="#b9783f" stroke-width="5" opacity=".7"/>`;
    for (let j = 0; j < 3; j++)
      s += `<path d="M${110 - 90 + j * 6} ${40 + j * 22} Q110 ${50 + j * 22} ${110 + 90 - j * 6} ${40 + j * 22}" fill="none" stroke="#b9783f" stroke-width="5" opacity=".7"/>`;
    s += '<rect x="6" y="4" width="208" height="22" rx="11" fill="#e7b077" stroke="#b9783f" stroke-width="4"/>';
    return svg(220, 112, s);
  },
  // Points to the right; its tip is at 84, 30.
  'door-arrow': () =>
    svg(
      90,
      60,
      '<path d="M84 30 L48 4 L48 20 L6 20 L6 40 L48 40 L48 56Z" fill="#ffc21a" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>',
    ),
  // The way back to the map, for taking another way: a signpost arrow that turns round.
  'door-back': () =>
    svg(
      120,
      120,
      '<circle cx="60" cy="64" r="54" fill="#12343b" opacity=".25"/><circle cx="60" cy="58" r="54" fill="#fff" stroke="#2d5b6b" stroke-width="6"/>' +
        '<path d="M84 84 V60 A20 20 0 0 0 64 40 H44" fill="none" stroke="#3f8fe6" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 22 L26 40 L50 58Z" fill="#3f8fe6" stroke="#3f8fe6" stroke-width="6" stroke-linejoin="round"/>',
    ),
  // The help button: shows the controls once more. A question mark on the same round sign as the way back.
  'door-help': () =>
    svg(
      120,
      120,
      '<circle cx="60" cy="64" r="54" fill="#12343b" opacity=".25"/><circle cx="60" cy="58" r="54" fill="#fff" stroke="#2d5b6b" stroke-width="6"/>' +
        '<path d="M42 44 A18 18 0 1 1 66 61 Q60 64 60 72 V76" fill="none" stroke="#ffb31a" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><circle cx="60" cy="94" r="8" fill="#ffb31a"/>',
    ),
};

/** The textures of the door, as { key: svg } for makeTextures. */
export function doorTextures() {
  return Object.fromEntries(Object.entries(pictures).map(([key, make]) => [key, make()]));
}
