/**
 * Things from a child's day, drawn as SVG for the everyday scenes (scenes/*.js): apples, a plate,
 * a basket, cookies, cherries, a teddy, birds on a branch, the sign of a claim to check, thumbs and
 * the flower that grows for a sheet. Each function returns SVG markup centred on (x, y).
 */
import { okSvg, noSvg } from '../stages/src/stage/marks.js';

export const apple = (x, y, r = 12) =>
  `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#e53935" stroke="#8e0000" stroke-width="${r * 0.14}"/><path d="M${x} ${y - r * 0.8} q${r * 0.1} ${-r * 0.5} ${r * 0.35} ${-r * 0.6}" stroke="#5d4037" stroke-width="${r * 0.16}" fill="none" stroke-linecap="round"/><ellipse cx="${x + r * 0.45}" cy="${y - r * 1.05}" rx="${r * 0.35}" ry="${r * 0.18}" fill="#66bb6a" transform="rotate(-25 ${x + r * 0.45} ${y - r * 1.05})"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.3}" r="${r * 0.18}" fill="#fff" opacity=".45"/></g>`;

export const cookie = (x, y, r = 11) =>
  `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#d7a35f" stroke="#8d5a2b" stroke-width="${r * 0.14}"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.2}" r="${r * 0.14}" fill="#5d4037"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.12}" fill="#5d4037"/><circle cx="${x + r * 0.1}" cy="${y + r * 0.35}" r="${r * 0.14}" fill="#5d4037"/></g>`;

/** A plate seen a little from above: `w` wide. */
export const plate = (x, y, w = 120) =>
  `<g><ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${w * 0.22}" fill="#fff" stroke="#90a4ae" stroke-width="3"/><ellipse cx="${x}" cy="${y}" rx="${w * 0.36}" ry="${w * 0.14}" fill="none" stroke="#cfd8dc" stroke-width="2"/></g>`;

/** A woven basket, its rim at y, `w` wide. */
export const basket = (x, y, w = 110) =>
  `<g><path d="M${x - w / 2} ${y} H${x + w / 2} L${x + w * 0.4} ${y + w * 0.42} H${x - w * 0.4} Z" fill="#d7a35f" stroke="#8d5a2b" stroke-width="3"/><path d="M${x - w * 0.46} ${y + w * 0.14} H${x + w * 0.46} M${x - w * 0.43} ${y + w * 0.28} H${x + w * 0.43}" stroke="#a1743c" stroke-width="2"/></g>`;

/** A teddy sitting, `s` = head radius. */
export const teddy = (x, y, s = 16, color = '#a1887f') =>
  `<g><circle cx="${x - s * 0.75}" cy="${y - s * 0.75}" r="${s * 0.38}" fill="${color}" stroke="#5d4037" stroke-width="2"/><circle cx="${x + s * 0.75}" cy="${y - s * 0.75}" r="${s * 0.38}" fill="${color}" stroke="#5d4037" stroke-width="2"/><ellipse cx="${x}" cy="${y + s * 1.25}" rx="${s * 0.95}" ry="${s * 0.85}" fill="${color}" stroke="#5d4037" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${s}" fill="${color}" stroke="#5d4037" stroke-width="2"/><ellipse cx="${x}" cy="${y + s * 0.35}" rx="${s * 0.42}" ry="${s * 0.3}" fill="#d7ccc8"/><circle cx="${x - s * 0.35}" cy="${y - s * 0.2}" r="${s * 0.11}" fill="#3e2723"/><circle cx="${x + s * 0.35}" cy="${y - s * 0.2}" r="${s * 0.11}" fill="#3e2723"/><circle cx="${x}" cy="${y + s * 0.25}" r="${s * 0.12}" fill="#3e2723"/></g>`;

/** A small round bird sitting, looking right (or left with `flip`). */
export const bird = (x, y, s = 12, color = '#42a5f5', flip = false) =>
  `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)"><ellipse cx="0" cy="0" rx="${s}" ry="${s * 0.85}" fill="${color}" stroke="#0d47a1" stroke-width="2"/><path d="M${-s * 0.2} ${-s * 0.05} q${-s * 0.5} ${s * 0.1} ${-s * 0.7} ${s * 0.5} q${s * 0.5} 0 ${s * 0.75} ${-s * 0.3}" fill="#1e88e5"/><circle cx="${s * 0.45}" cy="${-s * 0.25}" r="${s * 0.13}" fill="#12343b"/><path d="M${s * 0.9} ${-s * 0.15} l${s * 0.35} ${s * 0.12} l${-s * 0.35} ${s * 0.12}z" fill="#fb8c00"/><path d="M${-s * 0.2} ${s * 0.8} v${s * 0.3} M${s * 0.2} ${s * 0.8} v${s * 0.3}" stroke="#fb8c00" stroke-width="2"/></g>`;

/** A branch from left to right at y, `w` wide. */
export const branch = (x, y, w = 220) =>
  `<g><path d="M${x - w / 2} ${y + 4} Q${x} ${y - 4} ${x + w / 2} ${y + 2}" stroke="#6d4c41" stroke-width="9" fill="none" stroke-linecap="round"/><ellipse cx="${x - w * 0.3}" cy="${y + 12}" rx="10" ry="5" fill="#66bb6a" transform="rotate(30 ${x - w * 0.3} ${y + 12})"/><ellipse cx="${x + w * 0.35}" cy="${y + 11}" rx="10" ry="5" fill="#66bb6a" transform="rotate(-25 ${x + w * 0.35} ${y + 11})"/></g>`;

/** A label that states the claim to check (a little sign beside the thing it is about): `body` inside. */
export const claim = (x, y, w, h, body) =>
  `<g class="u-claim"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="12" fill="#fff8e1" stroke="#f9a825" stroke-width="3" stroke-dasharray="7 4"/>${body}</g>`;

/**
 * Yes or no, in a 100 × 100 box: the game's marks (src/stages/src/stage/marks.js), a green
 * circle with a white tick for yes, a white circle with a red cross for no.
 */
export const thumb = (up) => (up ? okSvg('yes-run') : noSvg());

/** The sign for "weiter" (done here, go on): the game's green tick, the same as on every button. */
export const arrowNext = () => okSvg('next-run');

/** Spots of core/amounts.js (units of one) placed in a box of w × h around (x, y), drawn by `draw(x, y, r)`. */
export function spread(spots, draw, { x = 0, y = 0, w = 120, h = 60, max = 26 } = {}) {
  if (!spots.length) return '';
  const ex = Math.max(...spots.map((s) => Math.abs(s.x))) + 0.6;
  const ey = Math.max(...spots.map((s) => Math.abs(s.y))) + 0.6;
  const u = Math.min(max, w / 2 / ex, h / 2 / ey);
  return spots.map((s) => draw(x + s.x * u, y + s.y * u, u * 0.45)).join('');
}

/** The flower that grows in the row of dots for a sheet: `full` for a clean sheet, else a bud. */
export function flower(full = true) {
  if (!full)
    return `<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0 18 V2" stroke="#43a047" stroke-width="3"/><ellipse cx="0" cy="-4" rx="7" ry="10" fill="#f8bbd0" stroke="#ad1457" stroke-width="2"/></svg>`;
  const petals = [0, 72, 144, 216, 288]
    .map(
      (a) =>
        `<ellipse cx="0" cy="-10" rx="6" ry="9" fill="#f48fb1" stroke="#ad1457" stroke-width="1.5" transform="rotate(${a})"/>`,
    )
    .join('');
  return `<svg viewBox="-20 -20 40 40" aria-hidden="true">${petals}<circle r="6" fill="#ffca28" stroke="#f57f17" stroke-width="1.5"/></svg>`;
}

/** A spoon lying slanted. */
export const spoon = (x, y, s = 12) =>
  `<g transform="translate(${x} ${y}) rotate(-30)"><ellipse cx="0" cy="${-s * 0.9}" rx="${s * 0.45}" ry="${s * 0.6}" fill="#cfd8dc" stroke="#607d8b" stroke-width="${s * 0.12}"/><rect x="${-s * 0.12}" y="${-s * 0.35}" width="${s * 0.24}" height="${s * 1.4}" rx="${s * 0.12}" fill="#b0bec5" stroke="#607d8b" stroke-width="${s * 0.08}"/></g>`;

/** A cup (Becher), `s` = half its width. */
export const cup = (x, y, s = 12, color = '#4fc3f7') =>
  `<g><path d="M${x - s} ${y - s} H${x + s} L${x + s * 0.8} ${y + s} H${x - s * 0.8} Z" fill="${color}" stroke="#01579b" stroke-width="${s * 0.14}" stroke-linejoin="round"/><path d="M${x + s * 0.95} ${y - s * 0.5} q${s * 0.7} ${s * 0.2} ${s * 0.05} ${s * 0.9}" fill="none" stroke="#01579b" stroke-width="${s * 0.14}"/></g>`;

/** A ladybug seen from above with dots at `spots` (units of core/amounts.js), `r` its radius. */
export function ladybug(spots, r = 60) {
  const u = Math.min(r * 0.3, (r * 0.62) / (Math.max(0.5, ...spots.map((s) => Math.hypot(s.x, s.y))) + 0.5));
  const dots = spots
    .map(
      (s) =>
        `<circle cx="${(s.x * u).toFixed(1)}" cy="${(s.y * u + r * 0.12).toFixed(1)}" r="${(u * 0.55).toFixed(1)}" fill="#1b1b1b"/>`,
    )
    .join('');
  return `<g><circle cx="0" cy="${-r * 0.9}" r="${r * 0.32}" fill="#1b1b1b"/><circle cx="${-r * 0.12}" cy="${-r * 1.02}" r="${r * 0.06}" fill="#fff"/><circle cx="${r * 0.12}" cy="${-r * 1.02}" r="${r * 0.06}" fill="#fff"/><ellipse cx="0" cy="${r * 0.12}" rx="${r}" ry="${r * 0.95}" fill="#e53935" stroke="#1b1b1b" stroke-width="${r * 0.05}"/>${dots}</g>`;
}

/** A big leaf, the cover that hides what was shown for a moment. */
export const leaf = (w = 220, h = 140) =>
  `<g><path d="M${-w / 2} 0 Q0 ${-h * 0.75} ${w / 2} 0 Q0 ${h * 0.75} ${-w / 2} 0 Z" fill="#66bb6a" stroke="#2e7d32" stroke-width="4"/><path d="M${-w / 2 + 6} 0 H${w / 2 - 6}" stroke="#2e7d32" stroke-width="3"/></g>`;

/** A candle standing at (x, y) (its foot), `h` high. */
export const candle = (x, y, h = 30, color = '#64b5f6') =>
  `<g><rect x="${x - h * 0.13}" y="${y - h}" width="${h * 0.26}" height="${h}" rx="${h * 0.06}" fill="${color}" stroke="#1565c0" stroke-width="${h * 0.05}"/><path d="M${x} ${y - h - h * 0.4} q${h * 0.15} ${h * 0.22} 0 ${h * 0.36} q${-h * 0.15} ${-h * 0.14} 0 ${-h * 0.36} Z" fill="#ffb300" stroke="#e65100" stroke-width="${h * 0.04}"/></g>`;

/** A round cake seen from the side, its top at y, `w` wide, with `label` (SVG) on its front. */
export const cake = (x, y, w = 200, label = '') =>
  `<g><rect x="${x - w / 2}" y="${y}" width="${w}" height="${w * 0.32}" rx="${w * 0.04}" fill="#f8bbd0" stroke="#ad1457" stroke-width="4"/><ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${w * 0.1}" fill="#fce4ec" stroke="#ad1457" stroke-width="4"/><path d="M${x - w / 2} ${y + w * 0.12} q${w / 8} ${w * 0.06} ${w / 4} 0 t${w / 4} 0 t${w / 4} 0 t${w / 4} 0" fill="none" stroke="#fff" stroke-width="5"/><g transform="translate(${x} ${y + w * 0.2})">${label}</g></g>`;

/** A paper bag, `w` wide, its middle at (x, y); `inside` (SVG) shows through its window. */
export const bag = (x, y, w = 110, inside = '', tag = '') =>
  `<g><path d="M${x - w / 2} ${y - w * 0.55} H${x + w / 2} L${x + w * 0.46} ${y + w * 0.55} H${x - w * 0.46} Z" fill="#d7b98e" stroke="#8d6e63" stroke-width="3" stroke-linejoin="round"/><path d="M${x - w / 2} ${y - w * 0.55} l${w * 0.08} ${-w * 0.1} h${w * 0.84} l${w * 0.08} ${w * 0.1}" fill="#c8a776" stroke="#8d6e63" stroke-width="3"/><rect x="${x - w * 0.38}" y="${y - w * 0.4}" width="${w * 0.76}" height="${w * 0.66}" rx="${w * 0.08}" fill="#fffde7" stroke="#bcaaa4" stroke-width="2"/>${inside}${tag}</g>`;

/** A wrapped sweet. */
export const candy = (x, y, r = 8, color = '#ab47bc') =>
  `<g><path d="M${x - r * 1.9} ${y - r * 0.6} L${x - r} ${y} L${x - r * 1.9} ${y + r * 0.6} Z M${x + r * 1.9} ${y - r * 0.6} L${x + r} ${y} L${x + r * 1.9} ${y + r * 0.6} Z" fill="${color}" opacity=".75"/><circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#4a148c" stroke-width="${r * 0.15}"/></g>`;

/** A front door with its house number (SVG `face`), `w` wide, centred at (x, y). */
export const door = (x, y, w = 70, face = '', color = '#8d6e63') =>
  `<g><rect x="${x - w / 2}" y="${y - w * 0.75}" width="${w}" height="${w * 1.5}" rx="${w * 0.12}" fill="${color}" stroke="#4e342e" stroke-width="3"/><rect x="${x - w * 0.36}" y="${y - w * 0.6}" width="${w * 0.72}" height="${w * 0.5}" rx="${w * 0.08}" fill="#fff8e1" stroke="#4e342e" stroke-width="2"/><circle cx="${x + w * 0.3}" cy="${y + w * 0.25}" r="${w * 0.06}" fill="#ffca28"/><g transform="translate(${x} ${y - w * 0.35})">${face}</g></g>`;

/** A coloured pencil lying flat, its tip to the right, `len` long, its left end at x. */
export const pencil = (x, y, len, color = '#ef5350', h = 14) =>
  `<g><rect x="${x}" y="${y - h / 2}" width="${len - h}" height="${h}" fill="${color}" stroke="#37474f" stroke-width="2"/><path d="M${x + len - h} ${y - h / 2} L${x + len} ${y} L${x + len - h} ${y + h / 2} Z" fill="#ffe0b2" stroke="#37474f" stroke-width="2" stroke-linejoin="round"/><path d="M${x + len - h * 0.35} ${y - h * 0.17} L${x + len} ${y} L${x + len - h * 0.35} ${y + h * 0.17} Z" fill="${color}"/></g>`;

/** A muffin. */
export const muffin = (x, y, r = 12) =>
  `<g><path d="M${x - r * 0.8} ${y} L${x - r * 0.6} ${y + r} H${x + r * 0.6} L${x + r * 0.8} ${y} Z" fill="#ffcc80" stroke="#8d5a2b" stroke-width="${r * 0.12}"/><path d="M${x - r} ${y + r * 0.05} q0 ${-r * 1.1} ${r} ${-r * 1.1} q${r} 0 ${r} ${r * 1.1} Z" fill="#8d6e63" stroke="#4e342e" stroke-width="${r * 0.12}"/><circle cx="${x}" cy="${y - r * 1.05}" r="${r * 0.2}" fill="#e53935"/></g>`;

/** A box with `n` hollows in rows of five (an egg or muffin box), `u` = the size of a hollow; returns { svg, spots } with each hollow's centre. */
export function box(n, u = 30, { cols = 5, color = '#bcaaa4' } = {}) {
  const rows = Math.ceil(n / cols);
  const w = Math.min(n, cols) * u + u * 0.4;
  const h = rows * u + u * 0.4;
  const spots = Array.from({ length: n }, (_, i) => ({
    x: -w / 2 + u * 0.7 + (i % cols) * u,
    y: -h / 2 + u * 0.7 + Math.floor(i / cols) * u,
  }));
  const hollows = spots
    .map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${u * 0.4}" fill="#8d6e63" opacity=".45"/>`)
    .join('');
  return {
    svg: `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${u * 0.2}" fill="${color}" stroke="#6d4c41" stroke-width="3"/>${hollows}`,
    spots,
    w,
    h,
  };
}

/** An arrow pointing down at (x, y), its tip there: "this one". */
export const pointer = (x, y, s = 1) =>
  `<g class="u-focus" transform="translate(${x} ${y}) scale(${s})"><path d="M0 -34 v28 M-12 -18 l12 13 l12 -13" stroke="#f57f17" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;

/** A gummy bear of a colour (number or CSS). */
export const gummy = (x, y, s = 10, color = '#e53935') =>
  `<g fill="${color}" stroke="#12343b" stroke-width="${s * 0.12}"><circle cx="${x - s * 0.45}" cy="${y - s * 1.05}" r="${s * 0.28}"/><circle cx="${x + s * 0.45}" cy="${y - s * 1.05}" r="${s * 0.28}"/><circle cx="${x}" cy="${y - s * 0.7}" r="${s * 0.55}"/><ellipse cx="${x}" cy="${y + s * 0.25}" rx="${s * 0.62}" ry="${s * 0.75}"/></g>`;

/** A butterfly body (the line of the mirror), `h` long, centred at x. */
export const butterflyBody = (x, y, h) =>
  `<g><ellipse cx="${x}" cy="${y + h / 2}" rx="7" ry="${h / 2 + 8}" fill="#5d4037"/><path d="M${x - 3} ${y - 6} q-8 -16 -16 -18 M${x + 3} ${y - 6} q8 -16 16 -18" stroke="#5d4037" stroke-width="3" fill="none"/></g>`;

/**
 * A butterfly with the dots of `spots` (core/amounts.js) on its left wing. The right wing is the mirror image:
 * a question mark until the sheet is solved, then the same dots (`both`: the dots from the start).
 */
export function butterfly(spots, { both = false } = {}) {
  const wing = (dir) =>
    `<path d="M0 -8 C${dir * 30} -96 ${dir * 142} -96 ${dir * 138} -28 C${dir * 136} 6 ${dir * 104} 16 ${dir * 84} 20 C${dir * 124} 46 ${dir * 92} 92 ${dir * 56} 82 C${dir * 26} 74 ${dir * 8} 48 0 30 Z" fill="#ffb74d" stroke="#e65100" stroke-width="4" stroke-linejoin="round"/>`;
  const dots = (dir) =>
    spread(
      spots.map((s) => ({ ...s, x: s.x * -dir })),
      (x, y, r) =>
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#283593" stroke="#fff" stroke-width="2"/>`,
      { x: dir * 72, y: -30, w: 84, h: 72, max: 26 },
    );
  const left = `<g class="u-count">${dots(-1)}</g>`;
  const right = both
    ? `<g class="u-count">${dots(1)}</g>`
    : `<text x="74" y="-10" font-size="54" font-weight="800" text-anchor="middle" fill="#e65100" class="u-away" style="--dx:0px;--dy:0px">?</text><g class="u-come">${dots(1)}</g>`;
  return `<g class="u-focus">${wing(-1)}${wing(1)}</g>${butterflyBody(0, -40, 96)}${left}${right}`;
}
