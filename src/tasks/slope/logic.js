import one from '../../data/tasks/slope-one.json';
import diff from '../../data/tasks/slope-diff.json';
import meadow from '../../data/regions/meadow.json';
import forest from '../../data/regions/forest.json';

/** All items the regions know (an apple, a berry, ...). */
const ITEMS = [meadow.source.item, forest.source.item];

/**
 * The ladder bridge (Leiterbrücke, in the code `slope`): a drawbridge that meets the far path
 * only when one side is heavier, by exactly as many as the far path lies higher (more) or lower
 * (fewer) than the near path. The far basket holds `count` things; the far path lies `target`
 * steps over the near path. Every thing of difference moves the board's far end by one step, so
 * the child puts `count + target` things into the near basket.
 *
 * params: { far: { [kind]: n }, count, target, answer, pin, dots, item, items, pile }
 *   target: +1 one more, -1 one less, +2 two more, ... never 0
 *   pin:    a pin holds the board level while the child fills; the board tilts only when the
 *           child pulls it (so filling one by one until it clicks does not work)
 *   dots:   each stone (or missing stone) of the far bank carries a dot; without, a sign shows the digit
 *
 * Eased: the lower half of the level's numbers, and the nearest targets only.
 */
const fits = (params, itemId) => (params.far[itemId] ?? 0) > 0;

function slopeTask(id, skill, config) {
  return {
    id,
    skills: [skill],
    obstacles: ['slope'],
    eases: true,
    generate({ difficulty, rng, region, eased = false }) {
      const lvl = config.levels[difficulty] ?? config.levels[1];
      const item = region?.source?.item ?? ITEMS[0];
      const near = Math.min(...lvl.targets.map(Math.abs));
      const targets = eased ? lvl.targets.filter((t) => Math.abs(t) === near) : lvl.targets;
      const target = rng.pick(targets);
      const max = eased ? lvl.min + Math.floor((lvl.max - lvl.min) / 2) : lvl.max;
      // At least one thing goes into the near basket: "two fewer than two" would ask for nothing.
      const count = rng.int(Math.max(lvl.min, 1 - target), Math.max(max, 1 - target));
      const answer = count + target;
      // Enough to go one past the far path: one too many, or as many as on the far side.
      const pile = Array(Math.max(answer + lvl.extra, count + 1)).fill(item.id);
      return {
        far: { [item.id]: count },
        count,
        target,
        answer,
        pin: lvl.pin,
        dots: lvl.dots,
        item,
        items: Object.fromEntries(ITEMS.map((i) => [i.id, i])),
        pile,
      };
    },
    /** Tilt of the board, as on the seesaw: positive when the far side is heavier and down. */
    tilt(params, near) {
      return params.count - near.length;
    },
    /** Only the kind of the far basket goes in. */
    fits,
    /** Solved when the near basket holds `target` more (or fewer) than the far one. */
    solved(params, near) {
      return near.length - params.count === params.target && near.every((n) => fits(params, n));
    },
  };
}

export const slopeOne = slopeTask('slope-one', 'one-more', one);
export const slopeDiff = slopeTask('slope-diff', 'difference', diff);
