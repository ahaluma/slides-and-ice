import config from '../../data/tasks/chance.json';
import { colorSet, colorValue } from '../../core/colors.js';

const COLORS = colorSet(config.colors).map(colorValue);

/**
 * Ball bridge: the deck is made of coloured balls, and some are missing; each gap shows the colour
 * that belongs there. Beside the bridge stand ball machines with glass globes: the child sees how
 * many balls of each colour are in each. A tap on a machine turns its crank, and a random ball
 * rolls out: the right colour rolls into the next gap, any other into a tray. Every ball taken
 * changes what is left, so before each turn the child chooses again.
 *
 * What is measured is the choice of machine, not the luck: choosing a machine with a smaller
 * chance of the wanted colour is a mistake, even if the right colour comes by chance; a wrong
 * colour from the better machine is only bad luck. After three wrong balls in a row the better
 * machine surely gives the wanted colour. Level 1: sure and impossible; level 2: more and less
 * likely; level 3: close ratios, three machines, filled differently (share, not number).
 */
export const chance = {
  id: 'chance',
  skills: ['chance'],
  obstacles: ['balls'],
  /** Guessing turns any machine for each place: the best one each time, one time in machines^places. */
  guess: (params) => (1 / params.machines.length) ** params.gaps.length,
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const n = rng.pick(lvl.gaps);
    const palette = rng.shuffle(COLORS.map((_, i) => i));
    for (let tries = 0; tries < 200; tries++) {
      const wanted = palette.slice(0, lvl.colors);
      let gaps;
      if (lvl.mode === 'clear' && wanted.length > 1)
        gaps = Array.from({ length: n }, (_, i) => wanted[i < Math.ceil(n / 2) ? 0 : 1]);
      else gaps = Array.from({ length: n }, () => rng.pick(wanted));
      let machines;
      if (lvl.mode === 'sure') {
        // One machine has only the wanted colour, the other none of it.
        const c = gaps[0];
        const others = palette.filter((x) => x !== c).slice(0, 2);
        machines = rng.shuffle([counts({ [c]: 6 }), counts({ [others[0]]: 3, [others[1]]: 3 })]);
      } else if (lvl.mode === 'clear') {
        const [a, b] = wanted.length > 1 ? wanted : [wanted[0], palette[1]];
        machines = rng.shuffle([counts({ [a]: 5, [b]: 1 }), counts({ [a]: 1, [b]: 5 })]);
      } else {
        const mix = palette.slice(0, 3);
        machines = Array.from({ length: 3 }, () => {
          const total = rng.int(4, 10);
          const m = {};
          for (let i = 0; i < total; i++) {
            const c = rng.pick(mix);
            m[c] = (m[c] ?? 0) + 1;
          }
          return counts(m);
        });
      }
      if (feasible(machines, gaps, lvl.mode)) return { gaps, machines, colors: COLORS, seed: rng.int(1, 2 ** 30) };
    }
    // Fallback: level 1.
    return chance.generate({ difficulty: 1, rng });
  },
};

function counts(m) {
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [String(k), v]));
}

const total = (m) => Object.values(m).reduce((a, b) => a + b, 0);

/** The chance that machine `m` gives colour `c`. */
export function chanceOf(m, c) {
  const t = total(m);
  return t ? (m[c] ?? 0) / t : 0;
}

/** The machines (indices) with the best chance for colour `c`, among those that are not empty. */
export function bestMachines(machines, c) {
  const live = machines.map((m, i) => [i, chanceOf(m, c), total(m)]).filter(([, , t]) => t > 0);
  const top = Math.max(...live.map(([, p]) => p));
  return live.filter(([, p]) => p >= top - 1e-9).map(([i]) => i);
}

/** Choosing machine `i` for colour `c` is a mistake when another machine has a better chance. */
export function isMistake(machines, i, c) {
  return !bestMachines(machines, c).includes(i);
}

/**
 * Takes a random ball out of machine `i` (changes it). `force` (three wrong balls in a row from
 * the better machine): the wanted colour `c`, if it has one. Returns the colour, or null when empty.
 */
export function drawBall(machines, i, { random, c = null, force = false }) {
  const m = machines[i];
  const t = total(m);
  if (!t) return null;
  let pick = null;
  if (force && (m[c] ?? 0) > 0) pick = String(c);
  else {
    let r = random() * t;
    for (const [k, v] of Object.entries(m)) {
      if (r < v) {
        pick = k;
        break;
      }
      r -= v;
    }
    pick ??= Object.keys(m).find((k) => m[k] > 0);
  }
  m[pick] -= 1;
  return Number(pick);
}

/** Enough balls of every wanted colour, a clearly better machine for the first gap, and a real choice. */
function feasible(machines, gaps, mode) {
  const need = {};
  for (const c of gaps) need[c] = (need[c] ?? 0) + 1;
  for (const [c, k] of Object.entries(need)) {
    const have = machines.reduce((a, m) => a + (m[c] ?? 0), 0);
    if (have < k + (mode === 'close' ? 2 : 0)) return false;
  }
  const c = gaps[0];
  const ps = machines.map((m) => chanceOf(m, c)).sort((a, b) => b - a);
  if (mode === 'close') return ps[0] - ps[1] >= 0.08 && ps[0] - ps[1] <= 0.4 && ps[0] < 1;
  return ps[0] > ps[1];
}
