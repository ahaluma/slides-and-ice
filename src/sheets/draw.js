/** Small SVG helpers for the practice app. Every picture is drawn in code, so it works offline. */
import { css } from '../core/colors.js';

/** Things to count: the help lights them up one after another (main.js, the hint "count"). */
export const counted = (body, { big = false, still = false } = {}) =>
  `<g class="u-count${big ? ' is-big' : ''}${still ? ' is-still' : ''}">${body}</g>`;
/**
 * Frames around the parts of a pattern that come again and again (`period` places each), over the
 * first `n` places of a row (place i at x0 + i * step): hidden until the help shows them one after
 * the other.
 */
export function repeats(n, period, { x0, step, y, h }) {
  const out = [];
  for (let s = 0; s < n; s += period) {
    const k = Math.min(period, n - s);
    out.push(
      `<rect x="${x0 + s * step - step / 2 + 2}" y="${y}" width="${k * step - 4}" height="${h}" rx="10" fill="none" stroke="#f9a825" stroke-width="3"/>`,
    );
  }
  return `<g class="u-count is-gaps">${out.join('')}</g>`;
}

/** Empty places to count, at `spots` ({x, y}) with radius `r`: hidden until the help lights them up. */
export const gaps = (spots, r) =>
  `<g class="u-count is-gaps">${spots.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#fff59d" stroke="#f9a825" stroke-width="3"/>`).join('')}</g>`;

export const SIZES = { small: 0.55, medium: 0.8, big: 1.1 };

/** A shape (circle, square, triangle) of colour `color` (a name from colors.json, or CSS), centred at cx, cy. */
export function shape(kind, { cx = 0, cy = 0, r = 30, color = 'red', stroke = '#12343b', extra = '' } = {}) {
  const fill = color.startsWith('#') || color === 'none' ? color : css(color);
  const common = `fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round" ${extra}`;
  if (kind === 'circle') return `<circle cx="${cx}" cy="${cy}" r="${r}" ${common}/>`;
  if (kind === 'rectangle')
    return `<rect x="${cx - r * 1.25}" y="${cy - r * 0.62}" width="${r * 2.5}" height="${r * 1.24}" rx="4" ${common}/>`;
  if (kind === 'diamond')
    return `<polygon points="${cx},${cy - r * 1.15} ${cx + r * 0.95},${cy} ${cx},${cy + r * 1.15} ${cx - r * 0.95},${cy}" ${common}/>`;
  if (kind === 'square')
    return `<rect x="${cx - r * 0.88}" y="${cy - r * 0.88}" width="${r * 1.76}" height="${r * 1.76}" rx="4" ${common}/>`;
  if (kind === 'triangle') {
    const h = r * 1.9;
    return `<polygon points="${cx},${cy - h * 0.58} ${cx + r * 1.1},${cy + h * 0.42} ${cx - r * 1.1},${cy + h * 0.42}" ${common}/>`;
  }
  throw new Error(`unknown shape ${kind}`);
}

/** A basket with something drawn on its front (`front`: SVG, centred at 0,0). viewBox 0 0 160 150. */
export function basket(front = '', { fixed = false } = {}) {
  return `<svg viewBox="0 0 160 150" ${fixed ? 'class="u-fixed" style="width:calc(160px * var(--u));height:calc(150px * var(--u))"' : ''} aria-hidden="true">
    <path d="M30 60 Q80 0 130 60" fill="none" stroke="#8d5a2b" stroke-width="7" stroke-linecap="round"/>
    <path d="M14 58 H146 L130 140 H30 Z" fill="#d7a35f" stroke="#8d5a2b" stroke-width="5" stroke-linejoin="round"/>
    <path d="M22 84 H138 M26 110 H134" stroke="#b9853f" stroke-width="4"/>
    <g transform="translate(80 98)">${front}</g>
  </svg>`;
}

/** A colour kept as a number (0xc62828) as CSS. */
export const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * An SVG picture. `fixed`: drawn at a fixed size (one viewBox unit = var(--u) pixels, style.css),
 * the same on the sheet and on the cards, where sizes or lengths are compared across them.
 */
export const svg = (viewBox, body, { fixed = false } = {}) => {
  if (!fixed) return `<svg viewBox="${viewBox}" aria-hidden="true">${body}</svg>`;
  const [, , w, h] = viewBox.split(/\s+/).map(Number);
  return `<svg class="u-fixed" viewBox="${viewBox}" style="width:calc(${w}px * var(--u));height:calc(${h}px * var(--u))" aria-hidden="true">${body}</svg>`;
};

/**
 * Balls at the spots of core/amounts.js (units of one ball), scaled to fit a box of w × h
 * around 0,0. Returns SVG.
 */
export function fitUnit(spots, { w = 180, h = 100, max = 26 } = {}) {
  const ex = Math.max(0, ...spots.map((s) => Math.abs(s.x))) + 0.6;
  const ey = Math.max(0, ...spots.map((s) => Math.abs(s.y))) + 0.6;
  return Math.min(max, w / 2 / ex, h / 2 / ey);
}

export function balls(spots, { w = 180, h = 100, color = '#c62828', max = 26, unit = null } = {}) {
  if (!spots.length) return '';
  unit ??= fitUnit(spots, { w, h, max });
  return spots
    .map(
      (s) =>
        `<circle cx="${(s.x * unit).toFixed(1)}" cy="${(s.y * unit).toFixed(1)}" r="${(unit * 0.45).toFixed(1)}" fill="${color}" stroke="#12343b" stroke-width="2"/>`,
    )
    .join('');
}

/** Fingers up for 1 to 10: one hand up to five, two hands above (the first one all up). */
export function hands(n) {
  if (n <= 5) return fingers(n);
  return `<g transform="translate(-52 0)">${fingers(5)}</g><g transform="translate(52 0)">${fingers(n - 5)}</g>`;
}

/** A hand with `n` fingers up (1 to 5), centred at 0,0, about 90 high. */
export function fingers(n) {
  const out = [`<rect x="-30" y="0" width="60" height="44" rx="18" fill="#f6c89f" stroke="#8d5a2b" stroke-width="3"/>`];
  const xs = [-24, -12, 0, 12, 24];
  // The thumb is the fifth: fingers come up from the index finger, the thumb last.
  const order = [1, 2, 3, 4, 0];
  // The fingers that are up, in the order they come up, are the things to count (the help).
  const ups = [];
  for (let k = 0; k < 5; k++) {
    const i = order[k];
    const up = k < n;
    const to = up ? ups : out;
    if (i === 0)
      to.push(
        `<rect x="-46" y="${up ? -6 : 14}" width="14" height="${up ? 34 : 16}" rx="7" fill="#f6c89f" stroke="#8d5a2b" stroke-width="3" transform="rotate(-30 -39 20)"/>`,
      );
    else
      to.push(
        `<rect x="${xs[i] - 6 - 6}" y="${up ? -44 : -6}" width="12" height="${up ? 50 : 12}" rx="6" fill="#f6c89f" stroke="#8d5a2b" stroke-width="3"/>`,
      );
  }
  return `<g>${out.join('')}${ups.length ? counted(ups.join('')) : ''}</g>`;
}

/** A big digit (or number) in the middle of 0,0. */
export const digit = (n, { size = 60, color = '#12343b', y = 0 } = {}) =>
  `<text x="0" y="${y + size * 0.36}" font-size="${size}" font-weight="800" text-anchor="middle" fill="${color}" font-family="system-ui, sans-serif">${n}</text>`;

/** Dots for an amount on a card: a row up to five, rows of five above. */
export const amount = (n, { w = 110, h = 70, color = '#1f3a9e', max = 22 } = {}) =>
  balls(arrangeCard(n), { w, h, color, max });

import { arrange } from '../core/amounts.js';
const arrangeCard = (n) => arrange(n, n <= 5 ? 'row' : 'fives');
