import { svg } from './svg.js';
import { LYING } from '../obstacles/stairs/layout.js';
import { transform } from '../machines/magic/logic.js';
import { machineTextures, starred } from './magicart.js';

/**
 * The pictures of the stairs bridge, as SVG in the approved drawn style: every block twice, lying
 * (on the rack) and standing (as a step). Orange with a white edge, so it stands out from the
 * meadow; on the lower levels a white dot for every unit of its length. Turned images were drawn
 * cut in Chrome's WebGL, so a block has a picture for each way it lies.
 */
const up16 = (v) => Math.ceil(v / 16) * 16;

export const blockKey = (len, standing, look) =>
  `stairs-${standing ? 'up' : 'flat'}-${len}-${look.dots ? 'd' : 'n'}-${Math.round(look.unit)}-${Math.round(look.width)}`;

/** A block of `len` units; `look` is { unit, width, dots } of the stair. Returns { key, svg }. */
function block(len, standing, look) {
  const long = len * look.unit;
  const thick = standing ? look.width - 4 : LYING;
  const [w, h] = standing ? [thick, long] : [long, thick];
  const W = up16(w + 12);
  const H = up16(h + 12);
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  let body = `<rect x="${x}" y="${y + 4}" width="${w}" height="${h}" rx="8" fill="#000" opacity=".18"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#ff9d2e" stroke="#fff" stroke-width="4"/>`;
  if (look.dots) {
    const r = Math.min(6, look.unit * 0.22, thick * 0.2);
    for (let d = 0; d < len; d++) {
      const along = (d + 0.5) * look.unit;
      const [cx, cy] = standing ? [W / 2, y + h - along] : [x + along, H / 2];
      body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`;
    }
  } else
    body += standing
      ? `<rect x="${x + 5}" y="${y + 6}" width="5" height="${h - 12}" rx="2.5" fill="#fff" opacity=".4"/>`
      : `<rect x="${x + 6}" y="${y + 5}" width="${w - 12}" height="5" rx="2.5" fill="#fff" opacity=".4"/>`;
  return svg(W, H, body);
}

/** The test block of the minus-1 machine: a block with the test star, standing on the machine's roof. */
export const testBlockKey = (len, look) =>
  `stairs-tester-${len}-${look.dots ? 'd' : 'n'}-${Math.round(look.unit)}-${Math.round(look.width)}`;

/** The pictures a task needs, as { key: svg } for makeTextures; `look` comes from the stair's layout. With the machine, also every block it can make, the test block and the machine. */
export function stairsTextures(params, look) {
  const out = {};
  const dlook = { ...look, dots: params.dots };
  const lens = new Set([...params.lengths, ...params.blocks.map((b) => b.len)]);
  if (params.machine) {
    for (const b of params.blocks) lens.add(transform(b, params.machine.rules).len);
    const t = params.machine.tester;
    for (const tt of [t, transform(t, params.machine.rules)])
      out[testBlockKey(tt.len, dlook)] = starred(block(tt.len, true, dlook));
    Object.assign(out, machineTextures(params));
  }
  for (const len of lens)
    for (const standing of [false, true]) out[blockKey(len, standing, dlook)] = block(len, standing, dlook);
  return out;
}
