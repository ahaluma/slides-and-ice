import { svg } from './svg.js';
import { AT, MAGIC_AT, BUTTON_MAX, cabinHeight } from '../obstacles/lift/layout.js';
import { machineTextures } from './magicart.js';

/**
 * The pictures of the lift automat, as SVG in the drawn style: the tower (brick orange, with the
 * dark shaft), the cabin, a button (round, metal), an empty button hole, and the shelf. Sizes are
 * in stage pixels (see obstacles/lift/layout.js). Digits and dots are put on the buttons by the scene.
 */
const EDGE = '#7a3d12';

function tower() {
  const t = AT.tower;
  const W = t.width + 20;
  const H = t.height + 30;
  const sx = AT.shaft.x - t.x + 10;
  return svg(
    W,
    H,
    `<defs><linearGradient id="lt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4a261"/><stop offset="1" stop-color="#c8692a"/></linearGradient></defs>` +
      `<rect x="10" y="10" width="${t.width}" height="${t.height}" rx="26" fill="url(#lt)" stroke="${EDGE}" stroke-width="7"/>` +
      `<rect x="${sx}" y="30" width="${AT.shaft.width}" height="${t.height - 40}" rx="14" fill="#2b2f3a"/>` +
      `<rect x="${sx + AT.shaft.width / 2 - 2}" y="30" width="4" height="${t.height - 40}" fill="#5d6f79"/>` +
      `<rect x="${AT.column.x - t.x + 10 - 46}" y="30" width="92" height="${t.height - 40}" rx="18" fill="#fffbe8" opacity=".9"/>` +
      `<rect x="40" y="${t.height}" width="56" height="20" rx="8" fill="${EDGE}"/><rect x="${t.width - 76}" y="${t.height}" width="56" height="20" rx="8" fill="${EDGE}"/>`,
  );
}

function cabin(count) {
  const w = AT.shaft.width - 20;
  const h = cabinHeight(count);
  return svg(
    w,
    h,
    `<rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="10" fill="#e3eef2" stroke="#5d6f79" stroke-width="5"/><rect x="${w / 2 - 2}" y="8" width="4" height="${h - 16}" fill="#9fb0ba"/><rect x="${w / 2 - 22}" y="${h / 2 - 14}" width="16" height="22" rx="4" fill="#bfe9ff"/><rect x="${w / 2 + 6}" y="${h / 2 - 14}" width="16" height="22" rx="4" fill="#bfe9ff"/>`,
  );
}

const R = BUTTON_MAX;
const button = (lit) =>
  svg(
    R * 2 + 8,
    R * 2 + 8,
    `<circle cx="${R + 4}" cy="${R + 4}" r="${R + 2}" fill="${lit ? '#ffe476' : '#e3eef2'}" stroke="${lit ? '#d99a00' : '#5d6f79'}" stroke-width="5"/>`,
  );
const hole = () =>
  svg(
    R * 2 + 8,
    R * 2 + 8,
    `<circle cx="${R + 4}" cy="${R + 4}" r="${R}" fill="#2b2f3a" stroke="#5d6f79" stroke-width="4" stroke-dasharray="8 6"/>`,
  );

function shelf(at = AT) {
  const sh = at.shelf;
  const w = sh.width + 20;
  const h = 645 - sh.board + 6;
  return svg(
    w,
    h,
    `<rect x="14" y="14" width="18" height="${h - 14}" rx="6" fill="#9a6a36"/><rect x="${w - 32}" y="14" width="18" height="${h - 14}" rx="6" fill="#9a6a36"/><rect x="2" y="4" width="${w - 4}" height="22" rx="11" fill="url(#wood)" stroke="#8a5a2f" stroke-width="4"/>`,
  );
}

export const cabinKey = (count) => `lift-cabin-${count}`;

/** The shelf: with the machine it hangs higher, so its posts are longer. */
export const shelfKey = (params) => (params.machine ? 'lift-shelf-high' : 'lift-shelf');

export function liftTextures(params) {
  if (params.machine)
    return {
      ...liftTextures({ ...params, machine: null }),
      'lift-shelf-high': shelf(MAGIC_AT),
      ...machineTextures(params),
    };
  return {
    'lift-tower': tower(),
    [cabinKey(params.top)]: cabin(params.top),
    'lift-button': button(false),
    'lift-button-lit': button(true),
    'lift-hole': hole(),
    'lift-shelf': shelf(),
    'lift-dot': svg(16, 16, `<circle cx="8" cy="8" r="7" fill="#ef3b2f"/>`),
  };
}
