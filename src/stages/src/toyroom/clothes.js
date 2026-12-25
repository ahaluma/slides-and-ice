// The clothes of "first and then" (docs/stages.md, the toy room): a foot with a sock and a shoe, and a bear
// with a T-shirt, a sweater and a jacket. Every piece is drawn where it is worn, in the drawing of its wearer,
// so putting it on is laying one picture over the other; its card shows the same piece, cut out (`cut`).
import { INK } from '../practice/kit.js';

export const WEARER = { w: 380, h: 430 };

const line = `stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
// An arm, a leg or a sleeve: a thick line with an outline.
const limb = (d, colour, w) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 12}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"/>`;
const sleeves = (colour, w, part, x = 128) => {
  const [dx, dy] = [62 * part, 112 * part];
  return (
    limb(`M${x} 192 L${x - dx} ${192 + dy}`, colour, w) +
    limb(`M${380 - x} 192 L${380 - x + dx} ${192 + dy}`, colour, w)
  );
};

const FUR = '#B5793F',
  SKIN = '#F2BE94';

const WEARERS = {
  foot:
    `<path d="M102 20 V310 Q92 382 134 384 H300 Q338 380 328 346 Q312 312 236 300 Q200 288 200 250 V20 Z" fill="${SKIN}" ${line}/>` +
    `<path d="M326 352 q-14 -4 -18 8 M304 340 q-12 0 -14 12" fill="none" ${line}/>` +
    `<path d="M78 4 H224 V84 H78 Z" fill="#3D7FD9" ${line}/><path d="M78 64 H224" ${line}/>`,
  bear:
    limb('M156 330 V396', FUR, 50) +
    limb('M224 330 V396', FUR, 50) +
    limb('M128 192 L62 312', FUR, 40) +
    limb('M252 192 L318 312', FUR, 40) +
    `<rect x="112" y="150" width="156" height="206" rx="60" fill="${FUR}" ${line}/>` +
    `<circle cx="130" cy="38" r="26" fill="${FUR}" ${line}/><circle cx="250" cy="38" r="26" fill="${FUR}" ${line}/>` +
    `<circle cx="190" cy="88" r="76" fill="${FUR}" ${line}/>` +
    `<ellipse cx="190" cy="112" rx="36" ry="28" fill="#F0D3A8"/><ellipse cx="190" cy="99" rx="12" ry="9" fill="${INK}"/>` +
    `<path d="M172 118 Q190 134 208 118" fill="none" ${line}/>` +
    `<circle cx="160" cy="76" r="8" fill="${INK}"/><circle cx="220" cy="76" r="8" fill="${INK}"/>`,
};

const PIECES = {
  sock: {
    cut: '84 120 264 276',
    art:
      `<path d="M96 172 V310 Q86 390 134 390 H302 Q346 386 334 342 Q316 306 240 294 Q206 284 206 250 V172 Z" fill="#E5534B" ${line}/>` +
      `<path d="M99 218 H203 M99 258 H204" stroke="#fff" stroke-width="16"/>` +
      `<path d="M88 134 H214 V176 H88 Z" fill="#fff" ${line}/>`,
  },
  shoe: {
    cut: '70 238 296 172',
    art:
      `<path d="M84 254 H216 Q226 290 262 298 L318 314 Q354 328 350 384 H84 Z" fill="#3FA34D" ${line}/>` +
      `<path d="M78 376 H356 V400 H78 Z" fill="#fff" ${line}/>` +
      `<path d="M212 296 L240 270 M238 308 L264 282 M266 316 L288 292" stroke="#fff" stroke-width="10" stroke-linecap="round"/>`,
  },
  shirt: {
    cut: '66 146 248 216',
    art:
      sleeves('#E5534B', 54, 0.42) +
      `<path d="M112 166 H150 Q190 198 230 166 H268 V350 H112 Z" fill="#E5534B" ${line}/>` +
      `<path d="M190 226 l10 21 23 3 -17 16 4 23 -20 -11 -20 11 4 -23 -17 -16 23 -3 Z" fill="#F2C230"/>`,
  },
  sweater: {
    cut: '26 140 328 206',
    art:
      sleeves('#3D7FD9', 56, 0.86) +
      `<path d="M106 164 H274 V334 H106 Z" fill="#3D7FD9" ${line}/>` +
      `<path d="M109 226 H271 M109 262 H271" stroke="#fff" stroke-width="14"/>` +
      `<path d="M106 312 H274 V334 H106 Z" fill="#2B5FA8" ${line}/>` +
      `<rect x="142" y="148" width="96" height="28" rx="14" fill="#2B5FA8" ${line}/>`,
  },
  // Open in front, so what is worn under it stays in sight. Its card shows the inside of the back too, so it
  // reads as one piece.
  jacket: {
    cut: '18 138 344 234',
    inside: `<path d="M130 166 Q190 190 250 166 V350 H130 Z" fill="#B9861A" ${line}/>`,
    art:
      sleeves('#F2C230', 66, 0.8, 114) +
      `<path d="M98 160 H150 L166 360 H98 Z" fill="#F2C230" ${line}/><path d="M282 160 H230 L214 360 H282 Z" fill="#F2C230" ${line}/>` +
      `<path d="M112 294 H146 M234 294 H268" ${line}/>` +
      `<path d="M150 160 L128 150 L118 186 L153 200 Z M230 160 L252 150 L262 186 L227 200 Z" fill="#D9A21B" ${line}/>`,
  },
};

const svg = (box, w, h, art) => `<svg viewBox="${box}" width="${w}" height="${h}">${art}</svg>`;
export const wearer = (who) => svg(`0 0 ${WEARER.w} ${WEARER.h}`, WEARER.w, WEARER.h, WEARERS[who]);
export const worn = (piece) => svg(`0 0 ${WEARER.w} ${WEARER.h}`, WEARER.w, WEARER.h, PIECES[piece].art);
export const cardOf = (piece) => svg(PIECES[piece].cut, 150, 150, (PIECES[piece].inside ?? '') + PIECES[piece].art);
