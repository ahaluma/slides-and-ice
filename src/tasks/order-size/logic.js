import config from '../../data/tasks/order-size.json';
import { kindRule } from '../../machines/magic/logic.js';

/**
 * Stairs bridge: a high bridge stands over the river, and a stair leads up to it from the near
 * bank. The stair is broken: some of its steps are missing, also in the middle. Each step is one
 * unit higher than the step before. Blocks of different lengths lie above the bridge; a block
 * fits a gap when it is exactly as long as that step. On levels 1 and 2 each block carries as
 * many dots as it is units long (a length always comes with its number); level 3 has more steps,
 * no dots, and one block too many. Up to 5, 7 and 10 steps on the three levels.
 */
export const orderSize = {
  id: 'order-size',
  skills: ['order-size'],
  obstacles: ['stairs'],
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const steps = rng.int(lvl.steps[0], lvl.steps[1]);
    const lengths = Array.from({ length: steps }, (_, i) => lvl.first + i);
    const gaps = rng
      .shuffle(lengths.map((_, i) => i))
      .slice(0, Math.min(lvl.missing, steps - 1))
      .sort((a, b) => a - b);
    const extra = [];
    // A block that fits nowhere: as long as a step that is already there.
    const standing = lengths.filter((_, i) => !gaps.includes(i));
    for (let i = 0; i < lvl.extra; i++) extra.push(rng.pick(standing));
    const blocks = rng.shuffle([...gaps.map((i) => lengths[i]), ...extra]).map((len, id) => ({ id, len }));
    return { lengths, gaps, blocks, dots: lvl.dots };
  },
  /**
   * The stairs with the minus-1 machine (machines/magic, kind `minus`): the block of one missing
   * step is not on the rack. Instead lies a block one unit longer; through the machine it comes
   * out one shorter and fits. Where it can, the rack keeps as many blocks as before, with blocks
   * that fit nowhere, not even through the machine. A test block (`tester`) shows what the machine
   * does. A block's id stays its index (see `check`).
   */
  withMachine(params, { rng }) {
    const rule = { feature: 'len', ...kindRule('minus') };
    const wanted = params.gaps.map((g) => params.lengths[g]);
    // A block of a missing step one longer than another missing step could go through the machine
    // and take that step, and its own would have none. So the machine's step is one where that
    // cannot happen; where every step could (three missing side by side), such a block lies twice.
    const risky = (w) => wanted.filter((x) => x !== w && x - 1 !== w && wanted.includes(x - 1));
    // Not the top step where another will do: its raw block would be longer than the rack.
    const safe = wanted.filter((w) => !risky(w).length);
    const low = safe.filter((w) => w < params.lengths.at(-1));
    const want = rng.pick(low.length ? low : safe.length ? safe : wanted);
    const lens = params.blocks.map((b) => b.len);
    lens.splice(lens.indexOf(want), 1);
    // Always a block of its own: the block one longer may be needed for its own step too.
    lens.push(want + 1, ...risky(want));
    const fitsNowhere = (n) => n >= 2 && !wanted.includes(n) && !wanted.includes(n - 1);
    for (const n of params.lengths)
      if (lens.length < params.blocks.length && !lens.includes(n) && fitsNowhere(n)) lens.push(n);
    const blocks = rng.shuffle(lens).map((len, id) => ({ id, len }));
    const top = params.lengths.at(-1);
    const len =
      Array.from({ length: top - 1 }, (_, i) => i + 2).find((n) => !lens.includes(n) && !wanted.includes(n - 1)) ?? 2;
    return { ...params, blocks, machine: { kind: 'minus', level: 1, rules: [rule], tester: { id: 'tester', len } } };
  },
  /** Does block `id` fit as step `step`? Exactly the length that step needs. */
  check(params, step, id) {
    return params.blocks[id]?.len === params.lengths[step];
  },
};
