import { svg } from './svg.js';
import { THICK, unitOf } from '../obstacles/pier/layout.js';

/**
 * The pictures of the pier bridge, as SVG in the drawn style: planks of light wood, one dot for
 * every unit of length (spread along the plank, so dots and length go together), and on level 3
 * the digit on a round tag at the top. The sign over the river shows the whole the same way.
 * A plank picture is its length wide plus a margin of 6 on each side, and TAG + THICK + 10 high;
 * the plank's middle is at ORIGIN.
 */
const TAG = 36; // room above the plank for the digit's tag
const H = TAG + THICK + 10;
export const PLANK_ORIGIN = { x: 0.5, y: (TAG + THICK / 2) / H };

export const plankKey = (len, unit, digits) => `pier-plank-${len}-${unit}${digits ? '-d' : ''}`;
export const signKey = (total, digits) => `pier-sign-${total}${digits ? '-d' : ''}`;

const FONT = `font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" font-weight="bold"`;

function plank(len, unit, digits) {
  const w = len * unit;
  const x = 6;
  const y = TAG;
  let body =
    `<rect x="${x}" y="${y + 5}" width="${w}" height="${THICK}" rx="7" fill="#000" opacity=".16"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${THICK}" rx="7" fill="#e7b077" stroke="#a8692f" stroke-width="4"/>` +
    `<rect x="${x + 6}" y="${y + 4}" width="${w - 12}" height="5" rx="2.5" fill="#f6d2a3" opacity=".85"/>` +
    `<path d="M${x + 10} ${y + THICK - 8} h${w * 0.3} M${x + w * 0.55} ${y + THICK - 6} h${w * 0.3}" stroke="#c98a4c" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`;
  // A faint seam between two units, and one dot in the middle of each.
  for (let i = 1; i < len; i++)
    body += `<path d="M${x + i * unit} ${y + 6} v${THICK - 12}" stroke="#c98a4c" stroke-width="2" opacity=".45"/>`;
  for (let i = 0; i < len; i++)
    body += `<circle cx="${x + (i + 0.5) * unit}" cy="${y + THICK / 2 + 1}" r="6.5" fill="#12343b"/>`;
  if (digits) {
    const cx = x + w / 2;
    body +=
      `<path d="M${cx} 30 v8" stroke="#a8692f" stroke-width="3"/><circle cx="${cx}" cy="17" r="16" fill="#fff8e8" stroke="#a8692f" stroke-width="3"/>` +
      `<text x="${cx}" y="26" text-anchor="middle" ${FONT} font-size="24" fill="#12343b">${len}</text>`;
  }
  return svg(w + 12, H, body);
}

/** The sign of the whole: a little wooden board with as many dots, and on level 3 the digit before them. */
function sign(total, digits) {
  const step = 18;
  const wide = total > 9; // two digits need more room before the dots
  const lead = digits ? (wide ? 64 : 44) : 0;
  const W = Math.max(total * step + 30 + lead, 90);
  const Hs = 50;
  let body = `<rect x="3" y="3" width="${W - 6}" height="${Hs - 6}" rx="12" fill="#e7b077" stroke="#a8692f" stroke-width="4"/>`;
  const mid = lead + (W - lead) / 2;
  for (let i = 0; i < total; i++)
    body += `<circle cx="${mid + (i - (total - 1) / 2) * step}" cy="25" r="6" fill="#12343b"/>`;
  if (digits)
    body += `<text x="${(wide ? 12 : 15) + lead / 2}" y="37" text-anchor="middle" ${FONT} font-size="34" fill="#12343b">${total}</text><path d="M${lead + 6} 12 v26" stroke="#a8692f" stroke-width="3"/>`;
  return svg(W, Hs, body);
}

/** The pictures a task needs, as { key: svg } for makeTextures. */
export function pierTextures(params) {
  const unit = unitOf(params.total);
  const out = {};
  for (const p of params.planks) out[plankKey(p.len, unit, params.digits)] = plank(p.len, unit, params.digits);
  if (params.sign) out[signKey(params.total, params.digits)] = sign(params.total, params.digits);
  return out;
}
