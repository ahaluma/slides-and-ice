import config from '../../data/tasks/plank-pair.json';

/**
 * Pier bridge (Plankenbrücke mit Pfeiler): a stone pier stands in the river and splits the gap in
 * two. One plank goes from the near bank to the pier, one from the pier to the far bank; the two
 * meet on the pier. So the whole width (`total` units) is made of two parts (`parts`), and the
 * child finds a plank for each part. Every plank shows its length as dots, one dot for each
 * unit; on level 3 its digit stands over the dots.
 *
 * Level 1: both parts show their units as dashed squares, so the child can count them.
 * Level 2: a sign over the river shows the whole (as dots), and only the near part shows its
 * units: the far part is what is left of the whole. Level 3: the sign shows the whole as a digit,
 * and no part shows its units.
 *
 * Wrong planks are one unit longer or shorter than a part, so the child has to count or look
 * closely. Too short, a plank drops into the water at its far end; too long, it does not fit.
 */
export const plankPair = {
  id: 'plank-pair',
  skills: ['split'],
  obstacles: ['pier'],
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const total = rng.int(lvl.total[0], lvl.total[1]);
    const left = rng.int(1, total - 1);
    const parts = [left, total - left];
    const lengths = [...parts];
    const near = [];
    for (const d of [1, -1]) for (const p of parts) near.push(p + d);
    for (const len of rng.shuffle(near)) {
      if (lengths.length >= lvl.planks) break;
      if (len < 1 || len > total - 1 || lengths.includes(len)) continue;
      lengths.push(len);
    }
    // Small wholes leave few near lengths: then any other length that is not there yet.
    for (let len = 1; lengths.length < lvl.planks && len < total + 2; len++)
      if (!lengths.includes(len)) lengths.push(len);
    const planks = rng.shuffle(lengths).map((len, id) => ({ id, len }));
    return { total, parts, planks, marks: lvl.marks, sign: lvl.sign, digits: lvl.digits };
  },
  /** Does plank `id` fit part `place` (0 from the near bank to the pier, 1 from the pier to the far bank)? */
  check(params, place, id) {
    const plank = params.planks[id];
    return !!plank && params.parts[place] !== undefined && plank.len === params.parts[place];
  },
};
