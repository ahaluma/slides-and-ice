import { svg } from './svg.js';
import { form, hex, stone, stoneKey } from './stonesart.js';
import { transform } from '../machines/magic/logic.js';
import shapesConfig from '../data/tasks/shapes.json';
import { colorSet, colorValue } from '../core/colors.js';

// The stones' colours, as the shape task uses them: one allowed set (core/colors.js), as numbers.
const COLORS = colorSet(shapesConfig.colors).map(colorValue);
import { magicLayout } from '../machines/magic/layout.js';

/**
 * The pictures of the magic machine, in the drawn style of the automats: a night-blue body with little
 * gold stars (no stone has its colour), a grey funnel on top, on its face a picture of
 * what it does (three different stones before -> the one they all become) and a round window with its tool: a paint
 * pot in the new colour, or a stamp with the new form. Two machines one behind the other are two
 * such faces stacked in one body. And every stone a task can make with it.
 *
 * The minus-1 and the plus-1 machine (a rule with `add`) have the same body; the picture shows one
 * example in balls, before above and after below (3 -> 2 and an empty place; or 2 -> 3, the new
 * ball with a yellow ring), so it
 * reads "one less" or "one more"; the tool is a disc from which one dot flies
 * away, or onto which one more dot flies.
 */
const EDGE = '#1c2550';

const FORMS = ['circle', 'square', 'triangle', 'rectangle'];

/**
 * What the picture on each stacked part shows: three different stones before and the one stone
 * they all become, so it reads "every colour becomes red", not "yellow becomes red". The three
 * differ only in what the machine changes (three colours, or three forms); the first is the test
 * stone (or what the machine above made of it). Returns [{ before: [3 stones], after, rule }].
 */
export function signs(tester, rules) {
  const out = [];
  let p = tester;
  for (const r of rules) {
    const next = transform(p, [r]);
    const values =
      r.feature === 'color'
        ? COLORS.filter((c) => c !== r.to && c !== p.color)
        : FORMS.filter((f) => f !== r.to && f !== p.shape);
    const before = [p, ...values.slice(0, 2).map((v) => ({ ...p, [r.feature]: v, angle: 0 }))];
    out.push({ before, after: next, rule: r });
    p = next;
  }
  return out;
}

function icon(piece, cx, cy, r) {
  return `<g transform="translate(${cx - 40} ${cy - 40})">${form(piece.shape, 40, r, `fill="${hex(piece.color)}" stroke="#fff" stroke-width="${r > 14 ? 4 : 3}"`)}</g>`;
}

/** Three small stones in a little heap: two above, one below. */
function heap(stones, cx, cy, r) {
  const d = r * 1.2;
  const at = [
    [-d, -d * 0.55],
    [d, -d * 0.55],
    [0, d * 0.75],
  ];
  return stones.map((st, i) => icon(st, cx + at[i][0], cy + at[i][1], r)).join('');
}

/** A rule that counts (the minus-1 machine) rather than setting a colour or a form. */
export const counts = (rule) => rule.add != null || rule.partner != null;

/**
 * The example a counting machine shows, as [before, after]: [2, 3] for plus 1, [3, 2] for minus 1
 * (small, so it fits as balls on the machine's face).
 */
export const example = (rule) => {
  const n = (rule.add ?? 0) > 0 ? 2 : 3;
  return [n, transform({ n }, [{ ...rule, feature: 'n' }]).n];
};

/** A small red ball, as the balls of the automats. */
const ball = (cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ef3b2f" stroke="#7a1a14" stroke-width="${Math.max(1.5, r * 0.22)}"/><circle cx="${cx - r * 0.35}" cy="${cy - r * 0.35}" r="${r * 0.3}" fill="#fff" opacity=".55"/>`;

/**
 * The picture of a counting machine: one example in balls, before above and after below, ball
 * under ball, with an arrow down on the left. A ball that comes new has a yellow ring; where a
 * ball went away an empty dashed place has the yellow ring. (Dice were not clear enough.)
 */
function countSign(rule, X, Y, sg) {
  const [a, b] = example(rule);
  const n = Math.max(a, b);
  const rowGap = (sg.height - 16) / 2;
  const r = Math.min(11, rowGap * 0.42, (sg.width - 40) / (n * 2.6));
  const pitch = r * 2.6;
  const ys = [Y(sg.y) - rowGap / 2, Y(sg.y) + rowGap / 2];
  const arrowX = X(sg.x) - (n * pitch + 22) / 2 + 4;
  const x0 = arrowX + 18 + r;
  const ring = (cx, cy) =>
    `<circle cx="${cx}" cy="${cy}" r="${r + 4}" fill="none" stroke="#f5b400" stroke-width="3.5"/>`;
  let s =
    `<path d="M${arrowX} ${ys[0] - r + 2} V${ys[1] + r - 2}" stroke="#12343b" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M${arrowX - 6} ${ys[1] + r - 8} l6 6 l6 -6" fill="none" stroke="#12343b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (let i = 0; i < a; i++) s += ball(x0 + i * pitch, ys[0], r);
  for (let i = 0; i < n; i++) {
    const x = x0 + i * pitch;
    if (i < Math.min(a, b)) s += ball(x, ys[1], r);
    else if (b > a) s += ball(x, ys[1], r) + ring(x, ys[1]);
    else
      s +=
        `<circle cx="${x}" cy="${ys[1]}" r="${r}" fill="#fff" stroke="#12343b" stroke-width="2" stroke-dasharray="4 3"/>` +
        ring(x, ys[1]);
  }
  return s;
}

function tool(rule, cx, cy, r) {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="${EDGE}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#1d2b4a"/>`;
  const k = r / 38;
  if (counts(rule) && (rule.add ?? 0) > 0) {
    // A disc with dots; one more dot flies in from up right and lands on it.
    s +=
      `<g transform="translate(${cx} ${cy}) scale(${k})">` +
      `<circle cx="-6" cy="6" r="22" fill="#fff"/><circle cx="-16" cy="-2" r="5" fill="#ef3b2f"/><circle cx="-2" cy="14" r="5" fill="#ef3b2f"/>` +
      `<circle cx="6" cy="-2" r="6" fill="#ef3b2f" stroke="#fff" stroke-width="2"/>` +
      `<path d="M14 -10 l9 -8 M20 -2 l11 -6 M8 -16 l6 -10" stroke="#fff6b0" stroke-width="3" stroke-linecap="round"/></g>`;
  } else if (counts(rule)) {
    // A disc with dots; one dot flies away up to the right.
    s +=
      `<g transform="translate(${cx} ${cy}) scale(${k})">` +
      `<circle cx="-8" cy="6" r="20" fill="#fff"/><circle cx="-16" cy="0" r="5" fill="#ef3b2f"/><circle cx="0" cy="12" r="5" fill="#ef3b2f"/>` +
      `<circle cx="20" cy="-20" r="6" fill="#ef3b2f" stroke="#fff" stroke-width="2"/>` +
      `<path d="M4 -10 l7 -5 M8 -2 l9 -6 M-2 -16 l8 -4" stroke="#fff6b0" stroke-width="3" stroke-linecap="round"/></g>`;
  } else if (rule.feature === 'color') {
    const c = hex(rule.to);
    s +=
      `<g transform="translate(${cx} ${cy}) scale(${k})">` +
      `<path d="M-24 -12 h48 v26 a10 10 0 0 1 -10 10 h-28 a10 10 0 0 1 -10 -10Z" fill="#dfe6e8"/>` +
      `<rect x="-27" y="-18" width="54" height="11" rx="5" fill="${c}"/>` +
      `<path d="M10 -8 q5 16 -3 26" stroke="${c}" stroke-width="8" fill="none" stroke-linecap="round"/></g>`;
  } else {
    s +=
      `<g transform="translate(${cx} ${cy}) scale(${k})">` +
      `<rect x="-7" y="-30" width="14" height="22" rx="6" fill="#c98a4b"/><rect x="-24" y="-10" width="48" height="13" rx="5" fill="#8a5a2f"/>` +
      `<g transform="translate(-40 -24)">${form(rule.to, 40, 13, 'fill="#fff"')}</g></g>`;
  }
  return s;
}

/** The machine's body, funnel and mouth: one picture whose top left is (lay.x, lay.funnel.top). */
export function machine(params) {
  const { tester, rules } = params.machine;
  const lay = magicLayout({ stacked: rules.length > 1 });
  const X = (x) => x - lay.x + 4;
  const Y = (y) => y - lay.funnel.top + 4;
  const w = lay.width;
  const f = lay.funnel;
  let s =
    `<defs><linearGradient id="mg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a6fc4"/><stop offset="1" stop-color="#27346f"/></linearGradient></defs>` +
    // funnel
    `<path d="M${X(f.x - f.width / 2)} ${Y(f.top)} h${f.width} l-30 ${f.bottom - f.top + 4} h-${f.width - 60}Z" fill="#dfe6e8" stroke="${EDGE}" stroke-width="6" stroke-linejoin="round"/>` +
    `<ellipse cx="${X(f.x)}" cy="${Y(f.top) + 4}" rx="${f.width / 2 - 8}" ry="7" fill="#9aa8ad"/>` +
    // body
    `<rect x="${X(lay.x)}" y="${Y(lay.y)}" width="${w}" height="${lay.height}" rx="28" fill="url(#mg)" stroke="${EDGE}" stroke-width="7"/>` +
    `<rect x="${X(lay.x) + 12}" y="${Y(lay.y) + 14}" width="16" height="${lay.height - 28}" rx="8" fill="#fff" opacity=".2"/>` +
    `<rect x="${X(lay.x) + 22}" y="${Y(lay.bottom) - 6}" width="44" height="16" rx="7" fill="${EDGE}"/><rect x="${X(lay.x + w) - 66}" y="${Y(lay.bottom) - 6}" width="44" height="16" rx="7" fill="${EDGE}"/>` +
    // the mouth: an opening low on the face, where a changed piece comes out
    `<rect x="${X(lay.mouth.x - 44)}" y="${Y(lay.mouth.y - 20)}" width="88" height="40" rx="16" fill="#0d1330" stroke="#c7a53a" stroke-width="4"/>`;
  // little stars
  for (const [dx, dy, r] of [
    [w - 22, 20, 7],
    [30, lay.height - 30, 6],
    [w - 30, lay.height - 52, 5],
  ])
    s += `<path d="M${X(lay.x) + dx} ${Y(lay.y) + dy - r * 1.6} l${r * 0.45} ${r * 1.15} l${r * 1.15} ${r * 0.45} l-${r * 1.15} ${r * 0.45} l-${r * 0.45} ${r * 1.15} l-${r * 0.45} -${r * 1.15} l-${r * 1.15} -${r * 0.45} l${r * 1.15} -${r * 0.45}Z" fill="#fff6b0"/>`;
  if (rules.length > 1)
    s += `<rect x="${X(lay.x) + 6}" y="${Y(lay.y + lay.height / 2) - 4}" width="${w - 12}" height="8" rx="4" fill="${EDGE}" opacity=".7"/>`;
  const board = (sg) =>
    `<rect x="${X(sg.x - sg.width / 2)}" y="${Y(sg.y - sg.height / 2)}" width="${sg.width}" height="${sg.height}" rx="14" fill="#fffaf0" stroke="${EDGE}" stroke-width="5"/>`;
  if (rules.every(counts)) {
    rules.forEach(
      (rule, i) =>
        (s +=
          board(lay.parts[i].sign) +
          countSign(rule, X, Y, lay.parts[i].sign) +
          tool(rule, X(lay.parts[i].tool.x), Y(lay.parts[i].tool.y), lay.parts[i].tool.r)),
    );
    return svg(w + 12, lay.bottom - f.top + 24, s);
  }
  signs(tester, rules).forEach(({ before, after, rule }, i) => {
    const part = lay.parts[i];
    const sg = part.sign;
    const ir = Math.min(20, sg.height / 2 - 9);
    s +=
      board(sg) +
      heap(before, X(sg.x - sg.width * 0.26), Y(sg.y), ir * 0.55) +
      `<path d="M${X(sg.x - sg.width * 0.03)} ${Y(sg.y)} h${sg.width * 0.17}" stroke="#12343b" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M${X(sg.x + sg.width * 0.14) - 9} ${Y(sg.y) - 9} l9 9 l-9 9" fill="none" stroke="#12343b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` +
      icon(after, X(sg.x + sg.width * 0.33), Y(sg.y), ir) +
      tool(rule, X(part.tool.x), Y(part.tool.y), part.tool.r);
  });
  return svg(w + 12, lay.bottom - f.top + 24, s);
}

export const machineKey = (params) =>
  params.machine.rules.every(counts)
    ? `magic-machine-count-${params.machine.rules.map((r) => `${r.add ?? ''}p${r.partner ?? ''}`).join('-')}`
    : `magic-machine-${params.machine.rules.map((r) => `${r.feature}-${r.to}`).join('-')}-${params.machine.tester.shape}-${params.machine.tester.color}`;

/** The test stone carries a little star, so it is not taken for a stone of the bridge. */
export const testerKey = (t) => `magic-tester-${t.shape}-${t.color}`;
function testStone(t, sizes) {
  return starred(stone(t, sizes));
}

/** The little star of a test piece, on its own (for pieces the scene builds itself, like the lift's buttons). */
export const STAR_KEY = 'magic-star';
const STAR = (cx, cy) =>
  `<path d="M${cx} ${cy - 16} l5 11 l11 5 l-11 5 l-5 11 l-5 -11 l-11 -5 l11 -5Z" fill="#fff6b0" stroke="#8a6a00" stroke-width="2"/>`;

/** A piece's picture with the test star in its middle. */
export function starred(picture) {
  const [w, h] = ['width', 'height'].map((k) => Number(picture.match(new RegExp(`${k}="(\\d+(?:\\.\\d+)?)"`))[1]));
  return picture.replace(/<\/svg>$/, `${STAR(w / 2, h / 2)}</svg>`);
}

/** The machine's own pictures for a scene that draws its pieces itself: the machine and the star. */
export function machineTextures(params) {
  return { [machineKey(params)]: machine(params), [STAR_KEY]: svg(36, 36, STAR(18, 18)) };
}

/** The pictures of the machine for a task, as { key: svg }: the machine, the test stone before and after, and every stone after the machine. */
export function magicTextures(params) {
  const { tester, rules } = params.machine;
  const out = { [machineKey(params)]: machine(params) };
  const made = transform(tester, rules);
  out[testerKey(tester)] = testStone(tester, params.sizes);
  out[testerKey(made)] = testStone(made, params.sizes);
  for (const s of params.stones) {
    const t = transform(s, rules);
    out[stoneKey(t)] = stone(t, params.sizes);
    if (t.angle) out[stoneKey(t, true)] = stone(t, params.sizes, t.angle);
  }
  return out;
}
