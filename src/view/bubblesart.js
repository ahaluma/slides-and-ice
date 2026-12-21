import { svg } from './svg.js';
import { ink } from '../core/colors.js';
import { KINDS, RAINBOW } from '../playground/bubbles.js';
import { COLORS } from '../playground/symbols.js';
import { shapePoints } from './playgroundart.js';

/**
 * The bubbles of the playground's third game (src/playground/bubbles.js), as SVG: a glossy ball in
 * its colour with its shape on it, so it is known by the shape alone too. The rainbow has all four
 * colours and no shape.
 */
const SIZE = 96;
const EDGE = '#12343b';

export const bubbleKey = (kind) => `bubble-${kind}`;

const ball = (fill) =>
  '<defs><radialGradient id="shine" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient></defs>' +
  `${fill}<circle cx="48" cy="48" r="45" fill="url(#shine)" stroke="${EDGE}" stroke-width="4"/>`;
const gloss = '<ellipse cx="33" cy="20" rx="13" ry="7" transform="rotate(-32 33 20)" fill="#fff" opacity=".85"/>';

function bubble({ shape, color }) {
  const points = shapePoints(shape)
    .map((p) => `${(48 + p.x * 50).toFixed(1)},${(50 + p.y * 50).toFixed(1)}`)
    .join(' ');
  const mark = `<polygon points="${points}" fill="${ink(color)}" stroke="${ink(color)}" stroke-width="3" stroke-linejoin="round"/>`;
  return svg(SIZE, SIZE, ball(`<circle cx="48" cy="48" r="45" fill="${color}"/>`) + mark + gloss);
}

function rainbow() {
  const quarters = COLORS.map(
    (c, i) => `<path d="M48 48 V3 A45 45 0 0 1 93 48Z" fill="${c}" transform="rotate(${i * 90 + 45} 48 48)"/>`,
  ).join('');
  return svg(SIZE, SIZE, ball(quarters) + '<circle cx="48" cy="48" r="13" fill="#fff"/>' + gloss);
}

/** The pictures as { key: svg } for makeTextures. */
export const bubbleTextures = () => ({
  ...Object.fromEntries(KINDS.map((kind, i) => [bubbleKey(i), bubble(kind)])),
  [bubbleKey(RAINBOW)]: rainbow(),
});
