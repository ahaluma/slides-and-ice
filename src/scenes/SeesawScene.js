import { director } from '../game.js';
import { content } from '../content.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import {
  createSeesaw,
  tilt,
  putIn,
  takeOut,
  difference,
  judge,
  emptyOut,
  pikoFills,
  rescueFills,
} from '../obstacles/seesaw/logic.js';
import {
  AT,
  BOARD,
  BASKET,
  ITEM,
  PILE,
  angleOf,
  onBoard,
  basketSpots,
  pileLayout,
  pileCounts,
} from '../obstacles/seesaw/layout.js';
import { nearest } from '../core/drop.js';
import { STAGE } from '../obstacles/stage.js';
import { seesawSheet, itemKey, ITEM_ORIGIN } from '../view/seesawart.js';
import { FINE } from '../view/svg.js';
import * as paint from '../view/paint.js';
import { CloseUp, Z, CHILD, PIKO, SMALL } from './CloseUp.js';

const HALF = 0.5; // the pictures are drawn twice as fine as their size
const THING = (HALF * ITEM) / 17; // the things are drawn with a radius of 17
const ON_PILE = (HALF * PILE.r) / 17; // on the pile they are bigger, for small fingers
const HELD = ON_PILE * 1.15;
const BASKET_WIDE = (BASKET.width + 8) / 200; // the basket is drawn 200 wide
const STILL = 1300; // so long the seesaw stands still before it is judged

/**
 * The close-up of the seesaw bridge. A board lies over a rock in the river. The basket on its
 * far end holds apples that stay there, so that end is down. The child drags apples from the
 * pile into the near basket, and may take them out again. The board tilts with every apple:
 * it shows "fewer", "more" and "the same" without a word. When both sides hold the same and
 * the board has stood level for a moment, it is a bridge, and both walk across to the slide.
 *
 * Nothing stops at the right amount: one apple too many tips the board the other way. What is
 * right is decided by obstacles/seesaw/logic.js, where things lie by obstacles/seesaw/layout.js.
 * Help comes after a pause or a mistake, one level at a time: the hand shows the steps and
 * points at the far basket, then Piko fills the basket himself and counts aloud (right only
 * about every second time), and at the end the right apples go in by themselves or Piko offers
 * another way.
 */
export class SeesawScene extends CloseUp {
  constructor() {
    super('Seesaw');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.see = createSeesaw(p, content.catalog.taskType(this.task.type));
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.angle = angleOf(tilt(this.see));
    this.onBoard = []; // what tilts with the board: images with a place `at` on it
    this.near = []; // the things in the near basket, in the order they came
    this.pile = []; // the things on the pile
    this.held = null;
    this.won = false;
    this.still = null;
    this.stillMs = STILL;
    this.cutSheet();
    this.drawBackdrop();
    this.drawSlide();
    this.drawSeesaw();
    this.drawPile();
    this.placeFigures();
    // The finger takes the thing nearest to it, not the one that lies on top (see grab).
    this.input.on('pointerdown', (pointer) => this.grab(pointer));
    this.input.on('pointermove', (pointer) => this.drag(pointer));
    this.input.on('pointerup', (pointer) => this.release(pointer));
    this.input.on('pointerupoutside', (pointer) => this.release(pointer));
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.won || Boolean(this.held);
  }

  // ---------- drawing ----------

  cutSheet() {
    const { key, frames } = seesawSheet(this.task.params);
    this.sheet = key;
    const texture = this.textures.get(key);
    for (const [name, f] of Object.entries(frames))
      if (!texture.has(name)) texture.add(name, 0, f.x * FINE, f.y * FINE, f.width * FINE, f.height * FINE);
  }

  drawBackdrop() {
    const g = this.drawLandscape();
    const far = 2600;
    const { left, right } = AT;
    const top = STAGE.ground - 12;
    g.fillGradientStyle(0x86d060, 0x86d060, 0x4ea84b, 0x4ea84b, 1);
    g.fillRect(-far, 540, 2 * far + STAGE.width, top + 30 - 540);
    g.fillGradientStyle(0x7fd4f7, 0x7fd4f7, 0x2f8fe0, 0x2f8fe0, 1);
    g.fillRect(left - 30, top + 10, right - left + 60, 420);
    g.fillStyle(0x2f8fe0, 1);
    g.fillRect(left - 30, top + 430, right - left + 60, 1500);
    for (const [from, to] of [
      [-far, left],
      [right, far + STAGE.width],
    ]) {
      g.fillStyle(0x5fb552, 1);
      g.fillRect(from, top, to - from, 34);
      g.fillGradientStyle(0xb9834d, 0xb9834d, 0x8a5a2f, 0x8a5a2f, 1);
      g.fillRect(from, top + 30, to - from, 240);
      g.fillStyle(0x8a5a2f, 1);
      g.fillRect(from, top + 270, to - from, 1500);
    }
    g.fillStyle(0x5fb552, 1);
    g.fillCircle(left - 4, top + 17, 17);
    g.fillCircle(right + 4, top + 17, 17);
    g.lineStyle(4, 0xffffff, 0.7);
    for (const [x, y] of [
      [left + 60, 692],
      [left + 190, 706],
      [left + 380, 690],
      [left + 490, 704],
    ])
      g.strokePoints(
        paint.curve({ x, y }, { x: x + 12, y: y - 10 }, { x: x + 24, y: y + 10 }, { x: x + 40, y }, 10),
        false,
      );
    g.fillStyle(0xf2d7a0, 1);
    g.fillRoundedRect(-far, STAGE.ground - 22, far + left - 22, 44, 20);
    g.fillRoundedRect(right + 22, STAGE.ground - 22, 150, 44, 20);
    g.fillStyle(0xf9e7bd, 0.8);
    g.fillRoundedRect(-far, STAGE.ground - 18, far + left - 30, 10, 5);
  }

  /** A picture that tilts with the board; `at` is its place on the board. */
  boardPart(name, at, origin, depth) {
    const image = this.add.image(0, 0, this.sheet, name).setOrigin(origin.x, origin.y).setScale(HALF).setDepth(depth);
    image.at = at;
    this.onBoard.push(image);
    return image;
  }

  drawSeesaw() {
    this.add
      .image(AT.pivot.x, AT.pivot.y + BOARD.thick - 6, this.sheet, 'seesaw-rock')
      .setOrigin(0.5, 0)
      .setScale(HALF * 1.5)
      .setDepth(Z.inside);
    this.boardPart('seesaw-board', { x: 0, y: 0 }, { x: 0.5, y: 2 / 32 }, Z.leaf);
    for (const side of ['near', 'far'])
      this.boardPart('seesaw-basket', { x: BASKET[side], y: BASKET.rim }, { x: 0.5, y: 2 / 46 }, Z.basket).setScale(
        HALF * BASKET_WIDE,
        HALF,
      );
    // What the far basket holds, kind by kind, each thing to be counted.
    const far = Object.entries(this.task.params.far).flatMap(([id, n]) => Array(n).fill(id));
    const spots = basketSpots('far', far.length);
    this.far = far.map((id, i) => {
      const thing = this.boardPart(itemKey(id), spots[i], ITEM_ORIGIN, Z.basket + 1);
      thing.setScale(THING);
      thing.id = id;
      return thing;
    });
    this.place();
  }

  /** The fruit stand: a shelf for every row, one kind per shelf, the things apart from each other. */
  drawPile() {
    const counts = pileCounts(this.see.pile, Object.keys(this.task.params.far));
    const { spots, shelves } = pileLayout(counts);
    this.spots = spots;
    const half = (PILE.perRow * PILE.step) / 2;
    const top = shelves.at(-1);
    const g = this.add.graphics().setDepth(Z.ball - 1);
    g.fillStyle(0x000000, 0.13);
    g.fillEllipse(AT.pile.x, STAGE.ground + 4, 2 * half + 30, 22);
    g.fillStyle(0xb07a43, 1);
    for (const x of [AT.pile.x - half + 4, AT.pile.x + half - 4])
      g.fillRoundedRect(x - 5, top - 2 * PILE.r - 10, 10, STAGE.ground - top + 2 * PILE.r + 14, 4);
    for (const y of shelves) {
      g.fillStyle(0x8a5a2f, 1);
      g.fillRoundedRect(AT.pile.x - half, y, 2 * half, 10, 4);
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(AT.pile.x - half, y, 2 * half, 5, 3);
    }
    for (const id of this.see.pile) {
      const thing = this.add
        .image(0, 0, this.sheet, itemKey(id))
        .setOrigin(ITEM_ORIGIN.x, ITEM_ORIGIN.y)
        .setScale(ON_PILE)
        .setDepth(Z.ball);
      thing.id = id;
      this.pile.push(thing);
    }
    this.pile.sort((a, b) => counts.findIndex(([k]) => k === a.id) - counts.findIndex(([k]) => k === b.id));
    this.pileTop = top;
    this.settlePile();
    // At the start everything already lies in its place.
    for (const thing of this.pile) {
      this.tweens.killTweensOf(thing);
      thing.setPosition(thing.goal.x, thing.goal.y);
      thing.flying = false;
    }
  }

  /** Puts everything that lies on the board where it is for the board's angle now. */
  place() {
    for (const image of this.onBoard) {
      if (image === this.held || image.flying) continue;
      const p = onBoard(image.at, this.angle);
      image.setPosition(p.x, p.y).setAngle(this.angle);
    }
  }

  /** The middle of the near basket's opening on the stage, now. */
  basketAt(side = 'near') {
    return onBoard({ x: BASKET[side], y: BASKET.rim - ITEM }, this.angle);
  }

  // ---------- the question shows itself ----------

  /** The far basket, the pile and the near basket light up; the arrow stays over the near basket. A child who masters the controls gets neither. */
  intro() {
    const far = this.basketAt('far');
    const near = this.basketAt();
    director.play([
      this.wait(450),
      ...this.lightUp([
        [far.x, far.y - 6, 112],
        [AT.pile.x, (AT.pile.y + this.pileTop) / 2 - 20, Math.max(100, (AT.pile.y - this.pileTop) / 2 + 40)],
        [near.x, near.y - 6, 112],
      ]),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }

  /** The arrow hangs over the near basket while something is missing there. */
  pointArrow() {
    this.arrow?.destroy();
    this.arrow = null;
    if (!this.guide || tilt(this.see) <= 0) return;
    const p = this.basketAt();
    this.arrow = this.add
      .image(p.x, p.y - 48, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setAngle(90)
      .setScale(HALF)
      .setDepth(Z.sign);
    this.tweens.add({
      targets: this.arrow,
      y: this.arrow.y - 16,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ---------- the child's hands ----------

  /** A finger touches the stage: it takes the thing of the pile or the near basket nearest to it. */
  grab(pointer) {
    if (this.held || this.busy || this.won) return;
    const free = [...this.pile, ...this.near].filter((t) => !t.flying);
    const thing = nearest(free, pointer.worldX, pointer.worldY, PILE.reach);
    if (!thing) return;
    // The thing rides a little over the finger, so the finger does not hide it.
    this.grip = { id: pointer.id, dx: thing.x - pointer.worldX, dy: Math.min(thing.y - pointer.worldY, -18) };
    this.pickUp(thing);
  }

  drag(pointer) {
    if (!this.held || pointer.id !== this.grip?.id) return;
    this.held.setPosition(pointer.worldX + this.grip.dx, pointer.worldY + this.grip.dy);
  }

  release(pointer) {
    if (!this.held || pointer.id !== this.grip?.id) return;
    this.drag(pointer);
    this.grip = null;
    this.letGo(this.held);
  }

  pickUp(thing) {
    if (this.busy || this.won || thing.flying || !(this.pile.includes(thing) || this.near.includes(thing))) return;
    this.held = thing;
    this.help.activity();
    this.still?.remove();
    this.pointer?.destroy();
    this.pointer = null;
    this.tweens.killTweensOf(thing);
    thing.setDepth(Z.drag).setAngle(0).setScale(HELD);
    sfx.tap();
  }

  /** Over the near basket a thing goes in (or stays in); anywhere else it goes to the pile. */
  letGo(thing) {
    if (thing !== this.held) return;
    this.held = null;
    this.help.activity();
    const b = this.basketAt();
    const over = Math.abs(thing.x - b.x) < BASKET.reach.x && Math.abs(thing.y - (b.y - 30)) < BASKET.reach.y;
    const inBasket = this.near.includes(thing);
    if (this.busy) return inBasket ? this.settleIn(thing) : this.toPile(thing);
    if (inBasket) {
      if (over) return this.settleIn(thing, true);
      takeOut(this.see, thing.id);
      this.leaveBasket(thing);
      this.toPile(thing);
      return this.changed();
    }
    const result = over ? putIn(this.see, thing.id) : null;
    if (!result) return this.toPile(thing);
    if (result.fits) {
      this.enterBasket(thing);
      return this.changed();
    }
    // A kind that the far basket does not hold: it does not stay.
    this.busy = true;
    this.round.mistake();
    director.play([
      this.bounceOff(thing),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** The basket changed: the things in it move up, the board tilts, and after a still moment it is judged. */
  changed() {
    this.clearSigns();
    this.arrangeNear();
    this.settlePile();
    this.tiltBoard();
    this.still?.remove();
    this.still = this.time.delayedCall(this.stillMs, () => this.settle());
  }

  /** A thing of the pile becomes a thing of the near basket. */
  enterBasket(thing) {
    this.pile.splice(this.pile.indexOf(thing), 1);
    this.near.push(thing);
    this.onBoard.push(thing);
    thing.setDepth(Z.basket + 1).setScale(THING);
    sfx.pop();
  }

  leaveBasket(thing) {
    this.near.splice(this.near.indexOf(thing), 1);
    this.onBoard.splice(this.onBoard.indexOf(thing), 1);
    this.pile.push(thing);
  }

  /** Every thing of the near basket gets its place in the row; one that is elsewhere flies there. */
  arrangeNear() {
    const spots = basketSpots('near', this.near.length);
    this.near.forEach((thing, i) => {
      thing.at = spots[i];
      this.settleIn(thing);
    });
  }

  /** A thing flies to its place on the board and lies there from then on. */
  settleIn(thing, sound = false) {
    const p = onBoard(thing.at, angleOf(tilt(this.see)));
    thing.flying = true;
    thing.setDepth(Z.basket + 1);
    if (sound) sfx.pop();
    this.tweens.add({
      targets: thing,
      x: p.x,
      y: p.y,
      scale: THING,
      duration: 170,
      ease: 'Quad.easeOut',
      onComplete: () => ((thing.flying = false), this.place()),
    });
  }

  /** Back to the stand, onto the shelf of its kind. */
  toPile(thing, delay = 0) {
    if (!this.pile.includes(thing)) this.pile.push(thing);
    // Back to its own kind's shelves, on top of the others of its kind.
    this.pile.splice(this.pile.indexOf(thing), 1);
    this.pile.push(thing);
    this.settlePile(delay);
  }

  /**
   * The things on the stand move together, kind by kind, from the bottom shelf up, so nothing
   * hangs in the air and every kind keeps its own shelves. A thing that has to move rolls there.
   */
  settlePile(delay = 0) {
    const next = {};
    for (const thing of this.pile) {
      const i = (next[thing.id] = (next[thing.id] ?? -1) + 1);
      const s = this.spots[thing.id][i];
      thing.goal = s;
      if (thing === this.held || (thing.x === s.x && thing.y === s.y)) continue;
      thing.flying = true;
      this.tweens.killTweensOf(thing);
      this.tweens.add({
        targets: thing,
        x: s.x,
        y: s.y,
        angle: 0,
        scale: ON_PILE,
        delay,
        duration: 280,
        ease: 'Quad.easeOut',
        onComplete: () => ((thing.flying = false), thing.setDepth(Z.ball)),
      });
    }
  }

  bounceOff(thing) {
    return {
      name: 'does not belong',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          const b = this.basketAt();
          sfx.boing();
          this.tweens.chain({
            targets: thing,
            tweens: [
              { x: b.x, y: b.y - 6, scale: THING, duration: 150 },
              { y: b.y - 90, angle: 200, duration: 260, ease: 'Quad.easeOut' },
            ],
            onComplete: () => {
              this.toPile(thing);
              this.time.delayedCall(320, resolve);
            },
          });
        }),
    };
  }

  /** The board swings to the angle of its load. */
  tiltBoard() {
    const to = angleOf(tilt(this.see));
    this.tweens.killTweensOf(this);
    if (to === this.angle) return;
    this.tweens.add({
      targets: this,
      angle: to,
      duration: 700,
      ease: 'Back.easeOut',
      onUpdate: () => this.place(),
      onComplete: () => this.place(),
    });
  }

  // ---------- the board stands still: it is judged ----------

  settle(byHelper = false) {
    if (this.won || this.held || (this.busy && !byHelper)) return;
    const { state, mistake } = judge(this.see, { byHelper });
    if (state === 'level') {
      this.won = true;
      this.busy = true;
      this.result = this.round.solve();
      director.play(this.crossAndSlide());
    } else if (state === 'few') {
      this.pointArrow();
    } else if (mistake) {
      this.busy = true;
      this.round.mistake();
      director.play([
        this.wobble(),
        () => {
          this.busy = false;
          this.help.mistake();
        },
      ]);
    }
  }

  /** What does not match wobbles: the things too many in the near basket, the things of the far basket that have no partner. */
  wobble() {
    return {
      name: 'wobble',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          const lonely = [];
          for (const [id, d] of Object.entries(difference(this.see))) {
            const side = d > 0 ? this.near : this.far;
            lonely.push(...side.filter((t) => t.id === id).slice(-Math.abs(d)));
          }
          if (!lonely.length) return resolve();
          sfx.boing();
          this.tweens.add({
            targets: lonely,
            scale: THING * 1.3,
            duration: 170,
            yoyo: true,
            repeat: 3,
            ease: 'Sine.easeInOut',
            onComplete: () => (lonely.forEach((t) => t.setScale(THING)), resolve()),
          });
        }),
    };
  }

  // ---------- help, one level at a time ----------

  /** Level 1: Piko's hand carries a thing from the pile to the near basket, then points at the far basket: look there. Never how many. */
  showSteps() {
    return [
      {
        name: 'hand shows the steps',
        limit: 12000,
        run: () =>
          new Promise((resolve) => {
            const from = this.pile.find((t) => this.see.type.fits(this.task.params, t.id)) ?? {
              x: AT.pile.x,
              y: AT.pile.y - 30,
              id: this.task.params.item.id,
            };
            const near = this.basketAt();
            const far = this.basketAt('far');
            const hand = this.hand(from.x + 6, from.y - 4);
            const ghost = this.add
              .image(from.x, from.y, this.sheet, itemKey(from.id))
              .setOrigin(ITEM_ORIGIN.x, ITEM_ORIGIN.y)
              .setScale(ON_PILE)
              .setAlpha(0.6)
              .setDepth(Z.drag);
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=14', duration: 220, yoyo: true, repeat: 1 },
                {
                  x: near.x + 6,
                  y: near.y - 30,
                  duration: 900,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => ghost.setPosition(hand.x - 6, hand.y + 4),
                },
                {
                  y: '+=0',
                  duration: 250,
                  onStart: () => this.tweens.add({ targets: ghost, alpha: 0, duration: 240 }),
                },
                { x: far.x + 6, y: far.y - 44, duration: 800, ease: 'Sine.easeInOut' },
                { y: '-=22', duration: 200, yoyo: true, repeat: 2 },
              ],
              onComplete: () => {
                hand.destroy();
                ghost.destroy();
                resolve();
              },
            });
          }),
      },
      () => this.pointArrow(),
    ];
  }

  /** Everything of the near basket flies back onto the pile: the helper starts where the child started. */
  giveBack() {
    return {
      name: 'give back',
      limit: 8000,
      run: () =>
        new Promise((resolve) => {
          if (!emptyOut(this.see)) return resolve();
          const things = this.near.slice();
          things.forEach((thing, i) => {
            this.leaveBasket(thing);
            this.toPile(thing, i * 90);
          });
          this.tiltBoard();
          this.time.delayedCall(things.length * 90 + 700, resolve);
        }),
    };
  }

  /** One thing of a kind flies from the pile into the near basket by itself. */
  flyIn(id) {
    return new Promise((resolve) => {
      const thing = this.pile.find((t) => t.id === id && !t.flying);
      if (!thing || !putIn(this.see, id)?.fits) return resolve();
      thing.setDepth(Z.drag);
      const b = this.basketAt();
      thing.flying = true;
      this.tweens.add({
        targets: thing,
        x: b.x,
        y: b.y - 80,
        duration: 420,
        ease: 'Sine.easeOut',
        onComplete: () => {
          this.enterBasket(thing);
          this.arrangeNear();
          this.settlePile();
          this.tiltBoard();
          this.time.delayedCall(520, resolve);
        },
      });
    });
  }

  /** A helper fills the basket; then the board is judged, and a wrong load is not the child's mistake. */
  fill(things, aloud) {
    return [
      this.giveBack(),
      {
        name: 'fill the basket',
        limit: 60000,
        run: async (signal) => {
          for (let i = 0; i < things.length && !signal.aborted; i++) {
            if (aloud)
              this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' });
            await Promise.all([
              this.flyIn(things[i]),
              aloud ? new Promise((resolve) => speakNumber(i + 1, { onEnd: resolve })) : null,
            ]);
          }
        },
      },
      this.wait(900),
      () => this.settle(true),
    ];
  }

  /** Level 2: Piko has a try. He fills the basket himself and counts aloud; he is right only about every second time. */
  pikoTries() {
    return [this.say('piko.myTry'), ...this.fill(pikoFills(this.see), true)];
  }

  /** Level 3, only where there is no other way: the right things go in by themselves. */
  rescue() {
    return this.fill(rescueFills(this.see), false);
  }

  /** Level 4: Piko offers the other way. The child may also stay, so the arrow shows the basket again. */
  otherWay() {
    return [...super.otherWay(), () => this.pointArrow()];
  }

  // ---------- the board is level: across and down the slide ----------

  /** One figure walks through points, bobbing. */
  walkThrough(figure, points, lift, delay) {
    return new Promise((resolve) => {
      const rest = figure.body.y;
      this.tweens.chain({
        targets: figure,
        delay,
        tweens: points.map((p) => ({
          x: p.x,
          y: p.y - lift,
          duration: p.ms,
          onUpdate: (tween) => ((figure.body.y = rest - Math.abs(Math.sin(tween.progress * 9)) * 10), this.stepSound()),
        })),
        onComplete: () => ((figure.body.y = rest), resolve()),
      });
    });
  }

  crossAndSlide() {
    const base = { x: AT.slide.x + this.use.climb.x, y: AT.slide.y + this.use.climb.base };
    const top = AT.pivot.y + 6;
    const way = [
      { x: AT.left + 30, y: top, ms: 600 },
      { x: AT.right - 30, y: top, ms: 2000 },
      { x: AT.right + 30, y: STAGE.ground + 3, ms: 350 },
    ];
    return [
      () => {
        this.busy = true;
        this.clearSigns();
        this.still?.remove();
        this.back?.setVisible(false);
        sfx.chime();
        // They walk over the board behind the baskets.
        this.child.setDepth(Z.leaf + 2);
        this.piko.setDepth(Z.leaf + 1);
      },
      this.wait(450),
      {
        name: 'over the seesaw',
        limit: 16000,
        run: () =>
          Promise.all([
            this.walkThrough(this.child, way, 0, 0),
            this.walkThrough(
              this.piko,
              way.map((p) => ({ ...p, x: p.x - 20 })),
              54 * PIKO,
              420,
            ),
          ]),
      },
      {
        name: 'to the ladder',
        limit: 6000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.add({
              targets: this.child,
              x: base.x,
              y: base.y,
              scale: CHILD * SMALL,
              duration: 600,
              ease: 'Sine.easeInOut',
              onUpdate: () => this.stepSound(),
            });
            this.tweens.add({
              targets: this.piko,
              x: base.x - 30,
              y: base.y - 54 * PIKO * SMALL,
              scale: PIKO * SMALL,
              duration: 700,
              ease: 'Sine.easeInOut',
              onComplete: resolve,
            });
          }),
      },
      ...this.slideSteps(),
    ];
  }

  // ---------- for the browser tests ----------

  /** What the near basket has too many (+) or too few (-) of each kind. */
  difference() {
    return difference(this.see);
  }

  /** Where something is on the screen, in page pixels: 'thing' (one of the pile that belongs), 'other' (one that does not), 'inside' (one in the near basket), 'put:<kind>', 'take:<kind>', 'basket', 'pile', 'back'. */
  screenOf(what) {
    const fits = (t) => this.see.type.fits(this.task.params, t.id);
    if (what === 'thing') return this.onScreen(this.pile.find((t) => fits(t) && !t.flying));
    if (what === 'other') return this.onScreen(this.pile.find((t) => !fits(t) && !t.flying));
    if (what === 'inside') return this.onScreen(this.near.at(-1));
    if (what.startsWith('put:')) return this.onScreen(this.pile.find((t) => t.id === what.slice(4) && !t.flying));
    if (what.startsWith('take:')) return this.onScreen(this.near.findLast((t) => t.id === what.slice(5)));
    if (what === 'basket') return this.onScreen(this.basketAt());
    if (what === 'pile') return this.onScreen({ x: AT.pile.x, y: AT.pile.y - 150 });
    return this.onScreen(what === 'back' ? this.back : null);
  }
}
