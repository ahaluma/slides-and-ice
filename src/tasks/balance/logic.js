import config from '../../data/tasks/balance.json';
import meadow from '../../data/regions/meadow.json';
import forest from '../../data/regions/forest.json';

/** All items the regions know (an apple, a berry, ...). */
const ITEMS = [meadow.source.item, forest.source.item];

/**
 * Balance: a seesaw. On the far end a basket holds items that stay there; the child puts the
 * same items, in the same number, into the near basket until the seesaw lies level. The tilt shows "more", "fewer" and "the same" without words.
 *
 * Level 1: one kind, up to 3, only that kind in the pile.
 * Level 2: one kind, up to 5, and a second kind in the pile that does not belong (it rolls back).
 * Level 3: two kinds in different numbers on the far side (for example 2 apples and 3 berries);
 *          each kind has to match.
 */
export const balance = {
  id: 'balance',
  skills: ['compare-sets'],
  obstacles: ['seesaw'],
  generate({ difficulty, rng, region }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const main = region?.source?.item ?? ITEMS[0];
    const other = ITEMS.find((i) => i.id !== main.id);
    const far = {};
    far[main.id] = rng.int(lvl.min, lvl.max);
    if (lvl.farKinds > 1 && other) {
      // A different number of the second kind, so the child has to look at each kind.
      let n = rng.int(lvl.min, lvl.max);
      if (n === far[main.id]) n = n < lvl.max ? n + 1 : n - 1;
      far[other.id] = n;
    }
    const pile = [];
    for (const [id, n] of Object.entries(far)) for (let i = 0; i < n + lvl.extra; i++) pile.push(id);
    if (lvl.pileKinds > Object.keys(far).length && other) for (let i = 0; i < lvl.extra + 1; i++) pile.push(other.id);
    const count = Object.values(far).reduce((a, b) => a + b, 0);
    return { far, count, item: main, items: Object.fromEntries(ITEMS.map((i) => [i.id, i])), pile: rng.shuffle(pile) };
  },
  /** Tilt of the seesaw: positive when the far side is heavier, 0 when both hold as many items. */
  tilt(params, near) {
    return params.count - near.length;
  },
  /** An item kind belongs in the near basket only if the far basket has it too. */
  fits(params, itemId) {
    return (params.far[itemId] ?? 0) > 0;
  },
  /** Solved when every kind matches: as many apples and as many berries as on the far side. */
  solved(params, near) {
    const kinds = new Set([...Object.keys(params.far), ...near]);
    return [...kinds].every((id) => (params.far[id] ?? 0) === near.filter((n) => n === id).length);
  },
};
