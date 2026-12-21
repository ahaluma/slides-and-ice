import config from '../../data/tasks/shapes.json';
import { MAGIC } from '../../machines/magic/logic.js';
import { colorSet, colorValue } from '../../core/colors.js';

/** The stones' colours: one allowed set (core/colors.js), as numbers. */
const COLORS = colorSet(config.colors).map(colorValue);

const FORMS = ['circle', 'square', 'triangle', 'rectangle'];

/**
 * Shape bridge: the deck is a row of plates, each with a hole in the form of a circle, square,
 * triangle or rectangle. Stones in those forms wait above the bridge; only the stone of the same
 * form and size fits into a hole. On level 2 one stone is too big or too small; on level 3 the
 * stones lie turned, and a hole takes a turned stone too.
 * The colours of the stones say nothing about their form, so the child looks at the form.
 */
export const shapes = {
  id: 'shapes',
  skills: ['shapes'],
  obstacles: ['stones'],
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const forms = rng.shuffle(lvl.shapes).slice(0, lvl.holes);
    const holes = forms.map((shape) => ({ shape, size: rng.pick(lvl.sizes) }));
    const rotate = lvl.rotate;
    const kinds = holes.map((h) => ({ ...h }));
    for (let i = 0; i < lvl.extra; i++) {
      // A stone of a form that is there, in the other size: it looks right but does not fit.
      const h = rng.pick(holes);
      const other = Object.keys(config.sizes).find((s) => s !== h.size);
      kinds.push({ shape: h.shape, size: other });
    }
    const colors = rng.shuffle(COLORS);
    const stones = rng.shuffle(kinds).map((k, id) => ({
      id,
      ...k,
      color: colors[id % colors.length],
      angle: rotate && k.shape !== 'circle' ? rng.pick([-1, 1]) * rng.int(25, 45) : 0,
    }));
    return { holes, stones, sizes: config.sizes, rotate };
  },
  /** Does stone `stoneId` fit into hole `hole`? Same form, same size, and the same colour when the hole has one; the turn does not matter. */
  check(params, hole, stoneId) {
    const h = params.holes[hole];
    const s = params.stones.find((x) => x.id === stoneId);
    return !!h && !!s && h.shape === s.shape && h.size === s.size && (h.color == null || h.color === s.color);
  },
  /**
   * The same bridge with the magic machine (machines/magic): every hole shows the colour of its
   * stone, and one or two stones are missing. Instead lie raw stones that differ from the missing
   * ones only in what the machine changes (level 1: the colour, level 2: the form, level 3: both,
   * one machine behind the other). One more stone never fits, not even after the machine, so a
   * mistake is possible. A little test stone (`tester`) shows what the machine does.
   */
  withMachine(params, { level, rng }) {
    const lvl = MAGIC.levels[level] ?? MAGIC.levels[1];
    const holes = params.holes.map((h) => ({ ...h }));
    const stones = params.stones.map((s) => ({ ...s }));
    const of = (h) => stones.find((s) => s.shape === h.shape && s.size === h.size);
    // The stones take their colours anew from the set. The colour machine makes a colour no stone
    // has, so the stones share the others. The stones of the holes differ in colour as far as the
    // set allows, and a stone of no hole never has the colour of a hole's stone of its size: so
    // the form machine cannot turn it into a stone that a hole wants.
    const color = lvl.rules.includes('color') ? rng.pick(COLORS) : null;
    const rest = COLORS.filter((c) => c !== color);
    const own = holes.map(of);
    const palette = rng.shuffle(rest);
    own.forEach((s, k) => (s.color = palette[k % palette.length]));
    for (const s of stones) {
      if (own.includes(s)) continue;
      const free = rest.filter((c) => !own.some((o) => o.size === s.size && o.color === c));
      s.color = rng.pick(free.length ? free : rest);
    }
    holes.forEach((h) => (h.color = of(h).color));
    const picked = rng.shuffle(holes.map((_, i) => i)).slice(0, Math.min(lvl.raw, holes.length));
    const shape = lvl.rules.includes('shape') ? holes[picked[0]].shape : null;
    const rules = [];
    if (color != null) rules.push({ feature: 'color', to: color });
    if (shape != null) rules.push({ feature: 'shape', to: shape });
    if (shape != null && color != null) {
      // Two machines turn every stone of the right size into the wanted one, so the hole that
      // needs them is the only small one: no stone that belongs to another hole can be lost to it.
      const mine = new Set(holes.map(of));
      for (let k = stones.length - 1; k >= 0; k--) if (!mine.has(stones[k])) stones.splice(k, 1);
      holes.forEach((h, i) => {
        const s = of(h);
        h.size = s.size = picked.includes(i) ? 'small' : 'big';
      });
    }
    const raw = picked.map((i) => of(holes[i]));
    picked.forEach((i, k) => {
      const s = raw[k];
      if (shape != null) {
        s.shape = rng.pick(FORMS.filter((f) => f !== shape));
        holes[i].shape = shape;
        if (s.shape === 'circle') s.angle = 0;
      }
      if (color != null) holes[i].color = color;
    });
    // One stone that never fits: a form and size no hole has (colour machine), a colour no hole
    // has (form machine), or the other size (both).
    const odd = { size: holes[picked[0]].size, angle: 0 };
    const otherSize = Object.keys(config.sizes).find((z) => z !== odd.size);
    if (shape != null && color != null)
      Object.assign(odd, { shape: rng.pick(FORMS.filter((f) => f !== shape)), size: otherSize });
    else if (shape != null) odd.shape = rng.pick(FORMS.filter((f) => f !== shape));
    else {
      const free = FORMS.filter((f) => !holes.some((h) => h.shape === f && h.size === odd.size));
      Object.assign(odd, free.length ? { shape: rng.pick(free) } : { shape: holes[picked[0]].shape, size: otherSize });
    }
    // Its colour fits no hole of its form or of the machine's form in its size, before or after.
    const clash = (c) =>
      holes.some((h) => (h.shape === odd.shape || h.shape === shape) && h.size === odd.size && h.color === c);
    odd.color = rng.pick(COLORS.filter((c) => c !== color && !clash(c)));
    const all = rng.shuffle([...stones, odd]).map((s, id) => ({ ...s, id }));
    // With two machines the size is all that stays, so small is clearly small: half of big.
    const sizes =
      shape != null && color != null ? { ...params.sizes, small: Math.round(params.sizes.big / 2) } : params.sizes;
    const tester = {
      id: 'tester',
      size: shape != null && color != null ? 'big' : 'small',
      angle: 0,
      shape: shape != null ? rng.pick(FORMS.filter((f) => f !== shape)) : rng.pick(FORMS),
      color: rng.pick(COLORS.filter((c) => c !== color)),
    };
    return { ...params, sizes, holes, stones: all, machine: { level, rules, tester } };
  },
};
