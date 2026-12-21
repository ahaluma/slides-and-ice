import { director } from '../game.js';
import { content } from '../content.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import {
  createSlope,
  putIn,
  takeOut,
  emptyOut,
  judge,
  shownRung,
  pull,
  pinBack,
  missing,
  pikoFills,
  rescueFills,
} from '../obstacles/slope/logic.js';
import {
  AT,
  NEAR,
  BOARD,
  BASKET,
  ITEM,
  PILE,
  RUNG,
  angleAt,
  farGround,
  slideAt,
  onBoard,
  farEnd,
  basketSpots,
  pileLayout,
  pileCounts,
} from '../obstacles/slope/layout.js';
import { nearest } from '../core/drop.js';
import { STAGE } from '../obstacles/stage.js';
import { seesawSheet, itemKey, ITEM_ORIGIN } from '../view/seesawart.js';
import { FINE } from '../view/svg.js';
import * as paint from '../view/paint.js';
import { drawPlace } from '../view/place.js';
import { CloseUp, Z, CHILD, PIKO, SMALL } from './CloseUp.js';

const HALF = 0.5; // the pictures are drawn twice as fine as their size
const THING = (HALF * ITEM) / 17; // the things are drawn with a radius of 17
const ON_PILE = (HALF * PILE.r) / 17; // on the pile they are bigger, for small fingers
const HELD = ON_PILE * 1.15;
const BASKET_WIDE = (BASKET.width + 8) / 200; // the basket is drawn 200 wide
const STILL = 1300; // so long the board stands still before it is judged (without the pin)
const SWING = 800; // how long the board swings to its step
const PIN = { r: 34 }; // how far from the pin's head a finger may touch it

/**
 * The close-up of the ladder bridge (Leiterbrücke; in the code `slope`). A drawbridge: the
 * child's path ends at a hinge on the edge of the near bank. The board's long arm reaches over
 * the river with a basket of apples at its end that stay there; its short arm lies behind the
 * hinge over a pit, with the basket the child fills from the fruit stand. On the far bank the path
 * goes on, but higher (a step of stones for each apple more) or lower (the stones are missing,
 * an empty place for each apple fewer) than the near path; the white dashed line on the far bank
 * is the height of the near path, "as many". Every apple of difference moves the far end one
 * step, so only the right load brings it exactly to the far path. Then both walk over and slide.
 *
 * On the first level the board tilts with every apple and is judged when it stands still. From
 * the second level a red pin through the hinge holds the board level while the child fills; the
 * child pulls the pin when done, so it has to think "three over there, one more: four" instead of
 * adding until it fits.
 *
 * Not at the path yet is no mistake while the board tilts live; past it is one, and after the
 * pin is pulled every miss is one (the board swings back and the pin goes in again). What is
 * right is decided by obstacles/slope/logic.js, where things lie by obstacles/slope/layout.js.
 * Help: the hand points at the far basket and climbs the steps from the dashed line to the far
 * path (never how many apples), then Piko fills the basket and counts aloud (right about every
 * second time), and at the end the right apples go in by themselves or Piko offers another way.
 */
export class SlopeScene extends CloseUp {
  constructor() {
    super('Slope');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.see = createSlope(p, content.catalog.taskType(this.task.type));
    this.slideAt = slideAt(p.target);
    this.figuresAt = AT;
    this.angle = angleAt(shownRung(this.see));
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
    this.drawBanks();
    this.drawBoard();
    this.drawPin();
    this.drawPile();
    this.placeFigures();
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
    const { hinge, pit, water } = AT;
    const edge = hinge.x + 10;
    const top = farGround(this.task.params.target);
    // The river in its gorge.
    g.fillGradientStyle(0x7fd4f7, 0x7fd4f7, 0x2f8fe0, 0x2f8fe0, 1);
    g.fillRect(edge - 20, water, AT.far - edge + 40, 300);
    g.fillStyle(0x2f8fe0, 1);
    g.fillRect(edge - 20, water + 300, AT.far - edge + 40, 1500);
    g.lineStyle(4, 0xffffff, 0.7);
    for (const [x, y] of [
      [edge + 50, water + 30],
      [edge + 170, water + 44],
      [edge + 260, water + 26],
    ])
      g.strokePoints(
        paint.curve({ x, y }, { x: x + 12, y: y - 10 }, { x: x + 24, y: y + 10 }, { x: x + 40, y }, 10),
        false,
      );
    // The banks: grass on top, earth under it.
    for (const [from, to, y] of [
      [-far, edge, NEAR],
      [AT.far, far + STAGE.width, top],
    ]) {
      g.fillStyle(0x5fb552, 1);
      g.fillRect(from, y, to - from, 30);
      g.fillGradientStyle(0xb9834d, 0xb9834d, 0x8a5a2f, 0x8a5a2f, 1);
      g.fillRect(from, y + 26, to - from, 260);
      g.fillStyle(0x8a5a2f, 1);
      g.fillRect(from, y + 286, to - from, 1500);
    }
    // The pit behind the hinge, where the short arm swings.
    g.fillStyle(0x5e4126, 1);
    g.fillRoundedRect(pit.left, NEAR + 2, pit.right - pit.left, pit.bottom - NEAR, 10);
    g.fillStyle(0x4a321c, 1);
    g.fillRect(pit.left + 8, NEAR + 2, pit.right - pit.left - 16, 18);
    // The paths: on the near bank up to the pit, a plank walk over the pit to the hinge, and on the far bank on.
    g.fillStyle(0xf2d7a0, 1);
    g.fillRoundedRect(-far, NEAR - 6, far + pit.left + 4, 20, 9);
    g.fillRoundedRect(AT.far + 6, top - 6, far, 20, 9);
    g.fillStyle(0xf9e7bd, 0.8);
    g.fillRoundedRect(-far, NEAR - 3, far + pit.left - 4, 7, 4);
    g.fillRoundedRect(AT.far + 12, top - 3, far, 7, 4);
    const walk = this.add.graphics().setDepth(Z.inside);
    walk.fillStyle(0x8a5a2f, 1);
    walk.fillRect(pit.left - 4, NEAR - 6, AT.hinge.x - pit.left + 4, 12);
    walk.fillStyle(0xc98a4c, 1);
    for (let x = pit.left; x < AT.hinge.x - 10; x += 26) walk.fillRoundedRect(x, NEAR - 6, 22, 9, 3);
  }

  /**
   * The far bank's steps. The white dashed line is the height of the near path: "as many". For
   * more, the far path lies on stones over it, one stone for each apple more; for fewer, the
   * stones are missing, an empty place for each. With `dots` each stone carries a dot, so the
   * difference is an amount too; without, a sign on the far path shows the digit.
   */
  drawBanks() {
    const { target, dots } = this.task.params;
    const x = AT.far;
    const w = 70;
    const g = this.add.graphics().setDepth(Z.inside);
    for (let k = 1; k <= Math.abs(target); k++) {
      const y = target > 0 ? NEAR - k * RUNG : NEAR + (k - 1) * RUNG;
      if (target > 0) {
        g.fillStyle(0x9aa3ad, 1);
        g.fillRoundedRect(x, y + 2, w, RUNG - 3, 6);
        g.fillStyle(0xb9c1c9, 1);
        g.fillRoundedRect(x + 3, y + 4, w - 6, 8, 4);
      } else {
        // A stone that is missing: an empty place, as everywhere in the game (view/place.js).
        drawPlace(g, x, y + 2, w, RUNG - 3, 6);
      }
      if (dots) {
        g.fillStyle(0x1f7a35, 1);
        g.fillCircle(x + w / 2, y + RUNG / 2 + 1, 7);
      }
    }
    // "As many": the height of the near path, dashed across the gorge to the far bank.
    g.lineStyle(4, 0xffffff, 0.9);
    for (let d = AT.far - 90; d < AT.far + w; d += 18) g.lineBetween(d, NEAR, d + 10, NEAR);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(AT.far - 124, NEAR - 9, 22, 5, 2);
    g.fillRoundedRect(AT.far - 124, NEAR + 3, 22, 5, 2);
    if (!dots) {
      const y = farGround(target);
      g.fillStyle(0x8a5a2f, 1);
      g.fillRect(x + 40, y - 70, 6, 70);
      g.fillStyle(0xf3ead8, 1);
      g.fillRoundedRect(x + 18, y - 104, 50, 40, 8);
      this.add
        .text(x + 43, y - 84, String(Math.abs(target)), {
          fontFamily: 'sans-serif',
          fontSize: '26px',
          fontStyle: 'bold',
          color: '#1f5130',
        })
        .setOrigin(0.5)
        .setDepth(Z.inside + 1);
    }
  }

  /** A picture that tilts with the board; `at` is its place on the board. */
  boardPart(name, at, origin, depth) {
    const image = this.add.image(0, 0, this.sheet, name).setOrigin(origin.x, origin.y).setScale(HALF).setDepth(depth);
    image.at = at;
    this.onBoard.push(image);
    return image;
  }

  drawBoard() {
    const { hinge } = AT;
    const long = BOARD.arm + BOARD.back;
    const g = this.add.graphics().setDepth(Z.inside);
    g.fillStyle(0x7c8792, 1);
    g.fillRoundedRect(hinge.x - 12, hinge.y + 8, 24, 140, 6);
    // The board is drawn 544 wide; it turns about the hinge.
    this.boardPart('seesaw-board', { x: 0, y: 0 }, { x: BOARD.back / long, y: 2 / 32 }, Z.leaf).setScale(
      (HALF * long) / 544,
      HALF,
    );
    const axle = this.add.graphics().setDepth(Z.leaf + 1);
    axle.fillStyle(0x3b3b3b, 1);
    axle.fillCircle(hinge.x, hinge.y + 10, 9);
    for (const side of ['near', 'far'])
      this.boardPart('seesaw-basket', { x: BASKET[side], y: BASKET.rim }, { x: 0.5, y: 2 / 46 }, Z.basket).setScale(
        HALF * BASKET_WIDE,
        HALF,
      );
    const far = Array(this.task.params.count).fill(this.task.params.item.id);
    const spots = basketSpots('far', far.length);
    this.far = far.map((id, i) => {
      const thing = this.boardPart(itemKey(id), spots[i], ITEM_ORIGIN, Z.basket + 1);
      thing.setScale(THING);
      thing.id = id;
      return thing;
    });
    this.place();
  }

  /** The red pin through the board over the rock, from the second level. Tapped, it comes out. */
  drawPin() {
    if (!this.task.params.pin) return;
    const c = this.add.container(AT.hinge.x, AT.hinge.y).setDepth(Z.basket + 2);
    const g = this.add.graphics();
    g.fillStyle(0x7b1f16, 1);
    g.fillRoundedRect(-9, -14, 18, 60, 6);
    g.fillStyle(0xd2453a, 1);
    g.fillRoundedRect(-7, -14, 12, 58, 5);
    g.fillStyle(0x7b1f16, 1);
    g.fillCircle(0, -20, 17);
    g.fillStyle(0xe5574b, 1);
    g.fillCircle(-1, -22, 14);
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(-5, -27, 4);
    c.add(g);
    this.pin = c;
  }

  /** The pin is in: in its hole over the rock. */
  pinIn() {
    if (!this.pin) return;
    this.pin.setVisible(true).setAlpha(1);
    this.tweens.add({ targets: this.pin, x: AT.hinge.x, y: AT.hinge.y, angle: 0, duration: 300, ease: 'Back.easeOut' });
  }

  /** The fruit stand, as on the seesaw bridge: a shelf for every three. */
  drawPile() {
    const counts = pileCounts(this.see.pile, [this.task.params.item.id]);
    const { spots, shelves } = pileLayout(counts);
    this.spots = spots;
    const half = (PILE.perRow * PILE.step) / 2;
    const top = shelves.at(-1);
    const g = this.add.graphics().setDepth(Z.ball - 1);
    g.fillStyle(0x000000, 0.13);
    g.fillEllipse(AT.pile.x, AT.pile.y + 4, 2 * half + 30, 22);
    g.fillStyle(0xb07a43, 1);
    for (const x of [AT.pile.x - half + 4, AT.pile.x + half - 4])
      g.fillRoundedRect(x - 5, top - 2 * PILE.r - 10, 10, AT.pile.y - top + 2 * PILE.r + 14, 4);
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
    this.pileTop = top;
    this.settlePile();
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

  /** The middle of a basket's opening on the stage, now. */
  basketAt(side = 'near') {
    return onBoard({ x: BASKET[side], y: BASKET.rim - ITEM }, this.angle);
  }

  // ---------- the question shows itself ----------

  /** The far basket, the far bank's steps, the pile, the near basket and the pin light up; then the arrow. */
  intro() {
    const far = this.basketAt('far');
    const near = this.basketAt();
    const step = (NEAR + farGround(this.task.params.target)) / 2;
    director.play([
      this.wait(450),
      ...this.lightUp([
        [far.x, far.y - 6, 112],
        [AT.far + 70, step, (Math.abs(this.task.params.target) * RUNG) / 2 + 70],
        [AT.pile.x, (AT.pile.y + this.pileTop) / 2 - 20, Math.max(100, (AT.pile.y - this.pileTop) / 2 + 40)],
        [near.x, near.y - 6, 112],
        ...(this.pin ? [[AT.hinge.x, AT.hinge.y - 10, 50]] : []),
      ]),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }

  /** The arrow: over the near basket while it is empty (or, live, while the far end is short of the far path); at the pin once something is in. */
  pointArrow() {
    this.arrow?.destroy();
    this.arrow = null;
    if (!this.guide || this.won) return;
    let p;
    if (this.see.pinned && this.near.length) p = { x: AT.hinge.x, y: AT.hinge.y - 50 };
    else if (!this.near.length || (!this.see.pinned && missing(this.see) < 0))
      p = { ...this.basketAt(), y: this.basketAt().y - 48 };
    if (!p) return;
    this.arrow = this.add
      .image(p.x, p.y, 'door-arrow')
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

  /** A finger touches the stage: the pin, or the thing of the pile or the near basket nearest to it. */
  grab(pointer) {
    if (this.held || this.busy || this.won) return;
    if (this.see.pinned && Math.hypot(pointer.worldX - AT.hinge.x, pointer.worldY - (AT.hinge.y - 14)) < PIN.r)
      return this.pullPin();
    const free = [...this.pile, ...this.near].filter((t) => !t.flying);
    const thing = nearest(free, pointer.worldX, pointer.worldY, PILE.reach);
    if (!thing) return;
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
    if (!result?.fits) return this.toPile(thing);
    this.enterBasket(thing);
    this.changed();
  }

  /** The basket changed: the things in it move up, the board tilts (unless the pin holds it), and after a still moment it is judged. */
  changed() {
    this.clearSigns();
    this.arrangeNear();
    this.settlePile();
    this.tiltBoard();
    this.still?.remove();
    if (this.see.pinned) return this.pointArrow();
    this.still = this.time.delayedCall(this.stillMs, () => this.settle());
  }

  /** The pin comes out: the board swings to its step and is judged. */
  pullPin(byHelper = false) {
    if (!this.see.pinned) return;
    this.busy = true;
    this.help.activity();
    this.clearSigns();
    this.still?.remove();
    pull(this.see);
    sfx.tap();
    this.tweens.add({
      targets: this.pin,
      y: AT.hinge.y - 70,
      angle: -30,
      alpha: 0,
      duration: 320,
      ease: 'Quad.easeOut',
    });
    this.tiltBoard();
    this.time.delayedCall(SWING + 250, () => this.settle(byHelper, true));
  }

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

  arrangeNear() {
    const spots = basketSpots('near', this.near.length);
    this.near.forEach((thing, i) => {
      thing.at = spots[i];
      this.settleIn(thing);
    });
  }

  settleIn(thing, sound = false) {
    const p = onBoard(thing.at, angleAt(shownRung(this.see)));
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

  toPile(thing, delay = 0) {
    if (!this.pile.includes(thing)) this.pile.push(thing);
    this.pile.splice(this.pile.indexOf(thing), 1);
    this.pile.push(thing);
    this.settlePile(delay);
  }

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

  /** The board swings to the step of its load (level while the pin holds it). */
  tiltBoard() {
    const to = angleAt(shownRung(this.see));
    this.tweens.killTweensOf(this);
    if (to === this.angle) return;
    this.tweens.add({
      targets: this,
      angle: to,
      duration: SWING,
      ease: 'Back.easeOut',
      onUpdate: () => this.place(),
      onComplete: () => this.place(),
    });
  }

  // ---------- the board stands still: it is judged ----------

  settle(byHelper = false, pulled = false) {
    if (this.won || this.held || (this.busy && !byHelper && !pulled)) return;
    const { state, mistake } = judge(this.see, { byHelper });
    if (state === 'held') {
      this.won = true;
      this.busy = true;
      this.result = this.round.solve();
      director.play(this.crossAndSlide());
      return;
    }
    if (mistake) this.round.mistake();
    const after = () => {
      if (pulled) this.backIn();
      this.busy = false;
      this.pointArrow();
      if (mistake) this.help.mistake();
    };
    if (state === 'short' && !pulled) return this.pointArrow();
    if (!mistake && !pulled) return;
    this.busy = true;
    director.play([this.miss(state), this.wait(300), after]);
  }

  /** After a pulled try that did not hold: the board swings back level and the pin goes in again. */
  backIn() {
    pinBack(this.see);
    this.pinIn();
    this.tiltBoard();
    this.near.forEach((t) => this.settleIn(t));
  }

  /** The far end does not catch: it jiggles at its rung, the flag's rung blinks, and what is too many wobbles. */
  miss(state) {
    return {
      name: 'miss',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          sfx.boing();
          const end = farEnd(this.angle);
          const ring = this.add.graphics().setDepth(Z.sign);
          ring.lineStyle(5, 0xffcf3a, 1);
          ring.strokeCircle(AT.far + 6, farGround(this.task.params.target), 26);
          this.tweens.add({
            targets: ring,
            alpha: 0.2,
            duration: 220,
            yoyo: true,
            repeat: 3,
            onComplete: () => ring.destroy(),
          });
          const extra = state === 'past' ? this.near.slice(-Math.max(0, missing(this.see))) : [];
          if (extra.length)
            this.tweens.add({
              targets: extra,
              scale: THING * 1.3,
              duration: 170,
              yoyo: true,
              repeat: 3,
              ease: 'Sine.easeInOut',
              onComplete: () => extra.forEach((t) => t.setScale(THING)),
            });
          const from = this.angle;
          this.tweens.add({
            targets: this,
            angle: from + (end.y < farGround(this.task.params.target) ? 1.2 : -1.2),
            duration: 120,
            yoyo: true,
            repeat: 3,
            onUpdate: () => this.place(),
            onComplete: () => ((this.angle = from), this.place(), resolve()),
          });
        }),
    };
  }

  // ---------- help, one level at a time ----------

  /** Level 1: the hand points at the far basket, then climbs the far bank from the dashed line to the far path, step by step, and taps the pin. Never how many apples. */
  showSteps() {
    return [
      {
        name: 'hand shows the steps',
        limit: 14000,
        run: () =>
          new Promise((resolve) => {
            const far = this.basketAt('far');
            const t = this.task.params.target;
            const hand = this.hand(far.x + 6, far.y - 44);
            const x = AT.far + 60;
            const climb = Array.from({ length: Math.abs(t) + 1 }, (_, k) => ({
              x,
              y: NEAR - Math.sign(t) * k * RUNG + 6,
              duration: k ? 420 : 800,
              ease: 'Sine.easeInOut',
              onComplete: () => sfx.tap(),
            }));
            const pin = this.see.pinned
              ? [
                  { x: AT.hinge.x + 6, y: AT.hinge.y - 10, duration: 900, ease: 'Sine.easeInOut' },
                  { y: '-=18', duration: 200, yoyo: true, repeat: 1 },
                ]
              : [];
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=22', duration: 200, yoyo: true, repeat: 2 },
                ...climb,
                { y: '-=14', duration: 200, yoyo: true, repeat: 1 },
                ...pin,
              ],
              onComplete: () => (hand.destroy(), resolve()),
            });
          }),
      },
      () => this.pointArrow(),
    ];
  }

  /** Everything of the near basket flies back onto the pile, and the pin goes in: the helper starts where the child started. */
  giveBack() {
    return {
      name: 'give back',
      limit: 8000,
      run: () =>
        new Promise((resolve) => {
          pinBack(this.see);
          this.pinIn();
          const n = emptyOut(this.see);
          const things = this.near.slice();
          things.forEach((thing, i) => {
            this.leaveBasket(thing);
            this.toPile(thing, i * 90);
          });
          this.tiltBoard();
          this.time.delayedCall(n ? things.length * 90 + 700 : 200, resolve);
        }),
    };
  }

  /** One thing flies from the pile into the near basket by itself. */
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

  /** A helper fills the basket and, where there is a pin, pulls it; a load that does not hold is not the child's mistake. */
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
      this.wait(700),
      () => (this.see.pinned ? this.pullPin(true) : this.settle(true)),
      this.wait(this.see.pinned ? SWING + 1800 : 400),
    ];
  }

  /** Level 2: Piko has a try: he fills the basket, counting aloud, and pulls the pin. Right only about every second time. */
  pikoTries() {
    return [this.say('piko.myTry'), ...this.fill(pikoFills(this.see), true)];
  }

  /** Level 3, only where there is no other way: the right apples go in by themselves. */
  rescue() {
    return this.fill(rescueFills(this.see), false);
  }

  otherWay() {
    return [...super.otherWay(), () => this.pointArrow()];
  }

  // ---------- the far end meets the far path: over the board and down the slide ----------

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
    const base = { x: this.slideAt.x + this.use.climb.x, y: this.slideAt.y + this.use.climb.base };
    const to = farEnd(this.angle);
    const top = farGround(this.task.params.target);
    const way = [
      { x: AT.pit.left, y: NEAR + 3, ms: 700 },
      { x: AT.hinge.x, y: NEAR + 3, ms: 600 },
      { x: to.x - 20, y: to.y + 3, ms: 2000 },
      { x: AT.far + 60, y: top + 3, ms: 400 },
    ];
    return [
      () => {
        this.busy = true;
        this.clearSigns();
        this.still?.remove();
        this.back?.setVisible(false);
        sfx.chime();
        const ring = this.add.graphics({ x: AT.far + 4, y: top }).setDepth(Z.sign);
        ring.lineStyle(6, 0xffcf3a, 1);
        ring.strokeCircle(0, 0, 26);
        this.tweens.add({ targets: ring, scale: 1.3, alpha: 0, duration: 900, onComplete: () => ring.destroy() });
        this.child.setDepth(Z.leaf + 2);
        this.piko.setDepth(Z.leaf + 1);
      },
      this.wait(450),
      {
        name: 'over the drawbridge',
        limit: 18000,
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
        name: 'to the slide',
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

  /** How many apples too many (+) or too few (-) lie in the near basket. */
  difference() {
    return missing(this.see);
  }

  /** Where something is on the screen, in page pixels: 'thing' (one of the pile), 'inside' (one in the near basket), 'basket', 'pin', 'pile', 'back'. */
  screenOf(what) {
    if (what === 'thing') return this.onScreen(this.pile.find((t) => !t.flying));
    if (what === 'inside') return this.onScreen(this.near.at(-1));
    if (what === 'basket') return this.onScreen(this.basketAt());
    if (what === 'pin') return this.onScreen(this.see.pinned ? { x: AT.hinge.x, y: AT.hinge.y - 14 } : null);
    if (what === 'pile') return this.onScreen({ x: AT.pile.x, y: AT.pile.y - 150 });
    return this.onScreen(what === 'back' ? this.back : null);
  }
}
