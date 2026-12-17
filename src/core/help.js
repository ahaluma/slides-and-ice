/**
 * Help ladder for one active task. Pure logic, the scene drives it.
 *
 * 1 hint: Piko shows *where* with his hand (the tree, the basket, the gap); always right
 * 2 try: Piko has a go at the math himself, and is right only about half the time (core/piko.js);
 *   the child has to check his try
 * 3 solve: the emergency solution, only where no other way is left: always right, not Piko's
 *   skill and not part of his rate; it only makes sure the game goes on
 * 4 avoid: suggest another route, the task comes back later
 *
 * A mistake or a long pause climbs one level. Activity resets the pause timer.
 *
 * `canFail`: the place has a way around it. Then Piko does not solve it for the child: after
 * Piko's try comes avoid, and the child may fail here and try the other way.
 */
export const HELP = { NONE: 0, HINT: 1, TRY: 2, SOLVE: 3, AVOID: 4 };
/** So long without a move, and the help climbs one level (the documents say 9 seconds). */
export const IDLE_MS = 9000;

export class HelpLadder {
  constructor({ idleMs = IDLE_MS, onLevel = () => {}, canFail = false } = {}) {
    this.idleMs = idleMs;
    this.canFail = canFail;
    this.onLevel = onLevel;
    this.level = HELP.NONE;
    this.idle = 0;
    this.paused = false;
  }

  activity() {
    this.idle = 0;
  }

  mistake() {
    this.idle = 0;
    this.escalate();
  }

  tick(dtMs) {
    if (this.paused) return;
    this.idle += dtMs;
    if (this.idle >= this.idleMs) {
      this.idle = 0;
      this.escalate();
    }
  }

  escalate() {
    if (this.level >= HELP.AVOID) {
      // Stay on the last level but remind again.
      this.onLevel(this.level);
      return;
    }
    this.level += 1;
    if (this.canFail && this.level === HELP.SOLVE) this.level = HELP.AVOID;
    this.onLevel(this.level);
  }
}
