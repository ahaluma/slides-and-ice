import Phaser from '../phaser.js';
import { sfx } from '../core/sfx.js';

/**
 * A basket of balls the child drags into a machine: the door and the two-funnel automat share it.
 *
 * The basket knows its spots and which balls lie in it (`free`, filled in place, so a scene may
 * keep a reference). It does the hands' part that is the same everywhere: picking a ball up,
 * letting it roll back to its spot, filling gaps from above, and taking balls back from the
 * machine. Where a ball goes when it is let go over the machine is the scene's business.
 *
 * options:
 *   texture  the ball's picture
 *   r        a ball's radius in the basket
 *   spots    the places in the basket, bottom row first
 *   depth    { ball, drag, fall }: in the basket, in the hand, while it rolls back
 *   ground   the y of the ground balls roll back on
 *   rollFrom the x beside the basket where a rolling ball jumps in
 *   settle   false for balls on a board, where a gap stays a gap (true: balls from above fill it)
 */
export class Basket {
  constructor(scene, { texture, r, spots, depth, ground, rollFrom, settle = true }) {
    this.scene = scene;
    this.texture = texture;
    this.r = r;
    this.spots = spots;
    this.depth = depth;
    this.ground = ground;
    this.rollFrom = rollFrom;
    this.settles = settle;
    this.free = [];
  }

  /** Fills the first `n` spots with balls. */
  fill(n) {
    for (let i = 0; i < n; i++) {
      const ball = this.scene.add
        .image(this.spots[i].x, this.spots[i].y, this.texture)
        .setDisplaySize(this.r * 2, this.r * 2)
        .setDepth(this.depth.ball);
      ball.spot = i;
      this.makeFree(ball);
    }
  }

  /** A ball in the basket can be dragged; its grip is bigger than the ball. */
  makeFree(ball) {
    if (!this.free.includes(ball)) this.free.push(ball);
    ball.setInteractive({
      draggable: true,
      hitArea: new Phaser.Geom.Circle(ball.width / 2, ball.height / 2, ball.width * 0.72),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: true,
    });
  }

  holding() {
    return this.free.some((b) => b.held);
  }

  /** A ball not in the hand, or undefined. */
  any() {
    return this.free.find((b) => !b.held);
  }

  /** The child picks a ball up: it grows a little in the hand. Returns false for a ball that is not in the basket. */
  pickUp(ball) {
    if (!this.free.includes(ball)) return false;
    ball.held = true;
    ball.setDepth(this.depth.drag);
    this.scene.tweens.killTweensOf(ball);
    ball.setDisplaySize(this.r * 2.4, this.r * 2.4);
    sfx.tap();
    return true;
  }

  /** The child lets go. Returns false when the ball was not in the hand. */
  letGo(ball) {
    if (!ball.held) return false;
    ball.held = false;
    return true;
  }

  /** Every ball still in a hand goes back (the button was pressed meanwhile). */
  dropAll() {
    for (const ball of this.free) if (this.letGo(ball)) this.home(ball);
  }

  /** The ball rolls back to its spot. */
  home(ball, delay = 0) {
    const s = this.spots[ball.spot];
    ball.setDepth(this.depth.ball);
    this.scene.tweens.add({
      targets: ball,
      x: s.x,
      y: s.y,
      displayWidth: this.r * 2,
      displayHeight: this.r * 2,
      delay,
      duration: 260,
      ease: 'Quad.easeOut',
    });
  }

  /** The ball leaves the basket for the machine; the others fill the gap. */
  take(ball) {
    this.free.splice(this.free.indexOf(ball), 1);
    ball.disableInteractive();
    if (this.settles) this.settle();
  }

  /** Balls in the basket never hang in the air: one from the top rolls down into a gap below it. */
  settle() {
    const taken = new Set(this.free.map((b) => b.spot));
    for (const ball of [...this.free].sort((a, b) => b.spot - a.spot)) {
      const gap = this.spots.findIndex((s, k) => !taken.has(k));
      if (ball.held || gap < 0 || gap >= ball.spot) continue;
      taken.delete(ball.spot);
      taken.add(gap);
      ball.spot = gap;
      this.home(ball, 120);
    }
  }

  /**
   * Balls come back out of the machine: each falls to the ground at `drop` (a point, or a
   * function of the ball), rolls to the basket and jumps in at a free spot. Resolves when the
   * last one lies in the basket.
   */
  rollIn(balls, drop) {
    return new Promise((resolve) => {
      if (!balls.length) return resolve();
      const taken = new Set(this.free.map((b) => b.spot));
      const floor = this.ground - this.r;
      balls.forEach((ball, i) => {
        ball.spot = this.spots.findIndex((s, k) => !taken.has(k));
        taken.add(ball.spot);
        const s = this.spots[ball.spot];
        const at = typeof drop === 'function' ? drop(ball) : drop;
        this.scene.tweens.chain({
          targets: ball,
          delay: i * 110,
          tweens: [
            {
              x: at.x,
              y: floor,
              displayWidth: this.r * 2,
              displayHeight: this.r * 2,
              duration: 420,
              ease: 'Bounce.easeOut',
              onStart: () => ball.setDepth(this.depth.fall),
            },
            { x: this.rollFrom, angle: -360, duration: 260, ease: 'Sine.easeIn' },
            { x: s.x, y: s.y, angle: -540, duration: 300, ease: 'Back.easeOut', onStart: () => sfx.pop() },
          ],
          onComplete: () => {
            ball.setAngle(0).setDepth(this.depth.ball);
            this.makeFree(ball);
            if (i === balls.length - 1) resolve();
          },
        });
      });
    });
  }
}
