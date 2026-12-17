import { bestMachines, isMistake, drawBall } from '../../tasks/chance/logic.js';
import { PIKO_RIGHT } from '../../core/piko.js';

/**
 * The ball bridge without pictures. The deck is a row of empty places, each showing the colour of
 * the ball that belongs there. Ball machines with glass globes stand above the bridge: the child
 * sees how many balls of each colour are in each. A tap on a machine gives a random ball (the
 * task's `drawBall`): the wanted colour rolls into the next place, any other into the tray.
 *
 * What is measured is the choice, not the luck (tasks/chance/logic.js): a machine with a smaller
 * chance of the wanted colour is a mistake, even when the colour comes; a wrong colour from the
 * better machine is bad luck and no mistake. After three wrong balls in a row the better machine
 * surely gives the wanted colour. A ball of a colour that a place still wants rolls back into its
 * machine instead of into the tray, so no colour the bridge needs is ever lost and the bridge can
 * always be finished, however the child chooses.
 */
export function createBalls(params) {
  return { params, machines: params.machines.map((m) => ({ ...m })), next: 0, tray: [], misses: 0, mistakes: 0 };
}

/** The colour the next place wants; null when the bridge is whole. */
export const wanted = (b) => b.params.gaps[b.next] ?? null;
export const whole = (b) => b.next >= b.params.gaps.length;
const left = (m) => Object.values(m).reduce((a, n) => a + n, 0);

/**
 * Machine `i` is turned. Returns { color, fits, mistake, whole }, or null when the bridge is whole
 * or the machine is empty (nothing happens then, and it is no mistake). `byHelper`: Piko or the
 * rescue turned it, so a bad choice is not the child's mistake.
 */
export function turn(b, i, { random = Math.random, byHelper = false, force = false } = {}) {
  const c = wanted(b);
  if (c === null || !b.machines[i] || !left(b.machines[i])) return null;
  const mistake = isMistake(b.machines, i, c);
  if (mistake && !byHelper) b.mistakes += 1;
  const sure = force || (!mistake && b.misses >= 3);
  const color = drawBall(b.machines, i, { random, c, force: sure });
  const fits = color === Number(c);
  if (fits) {
    b.next += 1;
    b.misses = 0;
  } else {
    // A colour that a place further on still wants is never lost: it rolls back into its machine,
    // so the bridge can always be finished. Any other colour lies in the tray.
    if (stillWanted(b, color)) b.machines[i][color] = (b.machines[i][color] ?? 0) + 1;
    else b.tray.push(color);
    if (!mistake) b.misses += 1;
  }
  return { color, fits, mistake, whole: whole(b), ...(fits ? {} : { back: stillWanted(b, color) }) };
}

/** Does a place that is still open want colour `c`? */
const stillWanted = (b, c) => b.params.gaps.slice(b.next).some((g) => Number(g) === Number(c));

/** The machines with the best chance for the next place (never an empty one). */
export const better = (b) => (whole(b) ? [] : bestMachines(b.machines, wanted(b)));

/** Piko's choice: a machine with the best chance about every second time, otherwise another one that is not empty. */
export function pikoChooses(b, random = Math.random) {
  const best = better(b);
  const others = b.machines.map((m, i) => i).filter((i) => !best.includes(i) && left(b.machines[i]));
  if (!best.length) return null;
  if (!others.length || random() < PIKO_RIGHT) return best[0];
  return others[Math.floor(random() * others.length)];
}

/** The rescue: the better machine, and it surely gives the colour. */
export const rescueChooses = (b) => better(b)[0] ?? null;
