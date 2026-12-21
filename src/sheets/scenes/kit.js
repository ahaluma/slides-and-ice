/** Small helpers shared by the scenes. */

/** A number as words the speech says ("fünf"), for prompts with {n}. */
export const num = (n) => ({ key: `number.${n}` });

/** The answer fields of a claim to check with thumbs: yes (0) when `truth`, else no (1). */
export const thumbs = (truth) => ({ thumbs: true, cards: [true, false], answer: truth ? 0 : 1, guess: 1 / 2 });

/** An SVG document (from draw.js or art.js) placed into another one at x, y, w × h. */
export const nest = (doc, x, y, w, h) =>
  doc.replace(/^<svg\b[^>]*?(viewBox="[^"]*")[^>]*>/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" $1>`);

/** A number on a little sign (for a claim): the dashed note of art.js with a big digit. */
export const numberNote = (claim, x, y, n, s = 60) =>
  claim(
    x,
    y,
    s,
    s,
    `<text x="${x}" y="${y + s * 0.27}" font-size="${s * 0.66}" font-weight="800" text-anchor="middle" fill="#12343b">${n}</text>`,
  );
