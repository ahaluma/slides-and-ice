import { svg } from './svg.js';
import { AT, WAGON, ENGINE, PARCEL } from '../obstacles/train/layout.js';

/**
 * The pictures of the parcel train, as SVG in the drawn style: the engine (facing left; the scene
 * mirrors it), a wagon, the rails, the board, and a parcel. Sizes are in
 * stage pixels (see obstacles/train/layout.js). All wagons look the same: only their place counts.
 */
const wheel = (cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#2f3b42"/><circle cx="${cx}" cy="${cy}" r="${r * 0.4}" fill="#9fb0ba"/>`;

/** The engine, facing left: ENGINE in size plus the wheels below. */
function engine() {
  const w = ENGINE.width;
  const h = ENGINE.height;
  return svg(
    w,
    h + 16,
    `<rect x="${w - 62}" y="18" width="58" height="${h - 40}" rx="10" fill="#1f3a9e" stroke="#12234f" stroke-width="5"/>` +
      `<rect x="${w - 50}" y="32" width="34" height="30" rx="6" fill="#bfe9ff" stroke="#12234f" stroke-width="4"/>` +
      `<rect x="${w - 70}" y="8" width="74" height="16" rx="8" fill="#12234f"/>` +
      `<rect x="6" y="${h - 74}" width="${w - 64}" height="54" rx="20" fill="#1f3a9e" stroke="#12234f" stroke-width="5"/>` +
      `<rect x="24" y="${h - 112}" width="24" height="40" rx="6" fill="#2f3b42"/>` +
      `<circle cx="10" cy="${h - 46}" r="9" fill="#ffe45c" stroke="#12234f" stroke-width="3"/>` +
      `<rect x="2" y="${h - 22}" width="${w - 4}" height="12" rx="6" fill="#12234f"/>` +
      wheel(30, h - 4, 16) +
      wheel(74, h - 4, 16) +
      wheel(w - 30, h - 4, 18),
  );
}

function wagon() {
  const w = WAGON.width;
  const h = WAGON.height;
  return svg(
    w,
    h + 16,
    `<rect x="4" y="10" width="${w - 8}" height="${h - 20}" rx="10" fill="#c98a2b" stroke="#8a5a14" stroke-width="5"/>` +
      [0, 1, 2]
        .map(
          (k) =>
            `<rect x="${16 + k * ((w - 32) / 3)}" y="18" width="${(w - 32) / 3 - 6}" height="${h - 38}" rx="4" fill="#b47820"/>`,
        )
        .join('') +
      `<rect x="0" y="${h - 14}" width="${w}" height="10" rx="5" fill="#5d3c0f"/>` +
      wheel(26, h, 14) +
      wheel(w - 26, h, 14),
  );
}

function rails() {
  const r = AT.rails;
  const w = r.to - r.from + 120;
  let s = '';
  for (let x = 10; x < w; x += 46) s += `<rect x="${x}" y="8" width="26" height="22" rx="4" fill="#8a5a2f"/>`;
  return svg(
    w,
    34,
    s +
      `<rect x="0" y="6" width="${w}" height="7" rx="3" fill="#9fb0ba"/><rect x="0" y="20" width="${w}" height="7" rx="3" fill="#9fb0ba"/>`,
  );
}

function board() {
  const b = AT.board;
  return svg(
    b.width,
    b.height,
    `<rect x="4" y="4" width="${b.width - 8}" height="${b.height - 8}" rx="20" fill="#12343b"/><rect x="14" y="14" width="${b.width - 28}" height="${b.height - 28}" rx="14" fill="#fffbe8"/>`,
  );
}

/**
 * The parcel: violet with a yellow ribbon, so it stands out from the wooden shelf, the brown wagons,
 * the blue engine and the green meadow.
 */
const parcel = () =>
  svg(
    PARCEL.width,
    PARCEL.height,
    `<rect x="3" y="3" width="${PARCEL.width - 6}" height="${PARCEL.height - 6}" rx="8" fill="#9b4fd1" stroke="#4a1f73" stroke-width="5"/><rect x="${PARCEL.width / 2 - 5}" y="3" width="10" height="${PARCEL.height - 6}" fill="#ffd23f"/><rect x="3" y="${PARCEL.height / 2 - 5}" width="${PARCEL.width - 6}" height="10" fill="#ffd23f"/>`,
  );

/** The small train on the board: an engine and `n` wagons, the one at `mark` (from the left) marked. */
export function miniTrain(n, from, mark) {
  const ew = 54;
  const ww = 40;
  const gap = 8;
  const w = ew + n * (ww + gap) + 8;
  let s = '';
  let x = 4;
  const part = (kind, i) => {
    if (kind === 'engine')
      s += `<rect x="${x}" y="10" width="${ew}" height="40" rx="9" fill="#1f3a9e"/><rect x="${from === 'left' ? x + ew - 22 : x + 4}" y="0" width="18" height="16" rx="4" fill="#1f3a9e"/>`;
    else
      s += `<rect x="${x}" y="16" width="${ww}" height="34" rx="6" fill="${i === mark ? '#ffc21a' : '#c98a2b'}" stroke="${i === mark ? '#c0392b' : '#8a5a14'}" stroke-width="${i === mark ? 6 : 3}"/>`;
    x += (kind === 'engine' ? ew : ww) + gap;
  };
  if (from === 'left') part('engine');
  for (let i = 0; i < n; i++) part('wagon', i);
  if (from === 'right') part('engine');
  return svg(w, 56, s);
}

/** The engine on the board, small, facing away from the wagons. */
const boardEngine = () =>
  svg(
    64,
    52,
    `<rect x="2" y="12" width="60" height="38" rx="10" fill="#1f3a9e"/><rect x="40" y="0" width="20" height="18" rx="5" fill="#1f3a9e"/><circle cx="14" cy="50" r="2" fill="#1f3a9e"/>`,
  );

/** The key of the small train on the board says which train it shows: pictures are kept between close-ups. */
export const miniKey = (params) => `train-mini-${params.wagons}-${params.from}-${params.answer}`;

export function trainTextures(params) {
  const out = {
    'train-engine': engine(),
    'train-wagon': wagon(),
    'train-rails': rails(),
    'train-board': board(),
    'train-parcel': parcel(),
    'train-board-engine': boardEngine(),
    'train-dot': svg(24, 24, `<circle cx="12" cy="12" r="11" fill="#ef3b2f"/>`),
  };
  if (params.display === 'train') out[miniKey(params)] = miniTrain(params.wagons, params.from, params.answer);
  return out;
}
