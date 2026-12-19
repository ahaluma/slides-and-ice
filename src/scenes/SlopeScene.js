import { director } from '../game.js';
import { content } from '../content.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import { createSlope, putIn, takeOut, emptyOut, judge, shownRung, pull, pinBack, missing, pikoFills, rescueFills } from '../obstacles/slope/logic.js';
import { AT, BOARD, BASKET, ITEM, PILE, RUNG, RUNGS, angleAt, rungY, onBoard, farEnd, nearEnd, basketSpots, pileLayout, pileCounts } from '../obstacles/slope/layout.js';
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
const STILL = 1300; // so long the board stands still before it is judged (without the pin)
const SWING = 800; // how long the board swings to its rung
const PIN = { r: 34 }; // how far from the pin's head a finger may touch it
const GREEN = 0x3fae5a;

/**
 * The close-up of the ladder bridge (Leiterbrücke; in the code `slope`). The seesaw of the seesaw bridge, with a
 * ladder on the far bank. Its light rung is "the same"; one green rung carries a flag, and only
 * there the board's far end catches. Every apple of difference moves the far end one rung, so
 * the flag over the light rung asks for one more (two more, ...), under it for fewer. When the
 * far end has caught, the board is a bridge with a slope; both walk over it, down the ladder,
 * and slide.
 *
 * On the first level the board tilts with every apple and is judged when it stands still, as the
 * seesaw. From the second level a red pin through the rock holds the board level while the child
 * fills; the child pulls the pin when done, and only then it tilts. So the child has to think
 * "three over there, one more: four" instead of adding until it clicks.
 *
 * Not at the flag yet is no mistake while the board tilts live; past the flag is one, and after
 * the pin is pulled every miss is one (the board swings back and the pin goes in again). What is
 * right is decided by obstacles/slope/logic.js, where things lie by obstacles/slope/layout.js.
 * Help: the hand points at the far basket and climbs the rungs from "the same" to the flag (never
 * how many apples), then Piko fills the basket and counts aloud (right about every second time),
 * and at the end the right apples go in by themselves or Piko offers another way.
 */
export class SlopeScene extends CloseUp {
  constructor() {
    super('Slope');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.see = createSlope(p, content.catalog.taskType(this.task.type));
    this.slideAt = AT.slide;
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
    this.drawLadder();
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
    for (const [name, f] of Object.entries(frames)) if (!texture.has(name)) texture.add(name, 0, f.x * FINE, f.y * FINE, f.width * FINE, f.height * FINE);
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
    for (const [from, to] of [[-far, left], [right, far + STAGE.width]]) {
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
    for (const [x, y] of [[left + 60, 692], [left + 190, 706], [left + 380, 690], [left + 490, 704]]) g.strokePoints(paint.curve({ x, y }, { x: x + 12, y: y - 10 }, { x: x + 24, y: y + 10 }, { x: x + 40, y }, 10), false);
    g.fillStyle(0xf2d7a0, 1);
    g.fillRoundedRect(-far, STAGE.ground - 22, far + left - 22, 44, 20);
    g.fillRoundedRect(right + 60, STAGE.ground - 22, 150, 44, 20);
    g.fillStyle(0xf9e7bd, 0.8);
    g.fillRoundedRect(-far, STAGE.ground - 18, far + left - 30, 10, 5);
  }

  /** The top of rung `k`'s bar: the board's underside lies on it when the far end is there. */
  rungTop(k) {
    return rungY(k) + BOARD.thick - 3;
  }

  /**
   * The ladder on the far bank: two rails and a rung for every place the far end can stand. The
   * level rung is light and has "=" beside it; the flag's rung is green; with `dots`, each rung
   * from "the same" to the flag carries a dot, so the distance is an amount; without, the flag
   * shows the digit.
   */
  drawLadder() {
    const { x, width, top } = AT.ladder;
    const { target, dots } = this.task.params;
    const l = x - width / 2;
    const r = x + width / 2;
    const ground = STAGE.ground - 10;
    const g = this.add.graphics().setDepth(Z.inside);
    g.fillStyle(0x000000, 0.13);
    g.fillEllipse(x, ground + 4, width + 40, 16);
    for (let k = -RUNGS; k <= RUNGS; k++) {
      const y = this.rungTop(k);
      const goal = k === target;
      const same = k === 0;
      g.fillStyle(goal ? 0x1f7a35 : 0x8a5a2f, 1);
      g.fillRoundedRect(l - 16, y + 1, width + 22, 12, 5);
      g.fillStyle(goal ? GREEN : same ? 0xf3ead8 : 0xd9a86a, 1);
      g.fillRoundedRect(l - 16, y, width + 22, 9, 4);
    }
    for (const rx of [l, r]) {
      g.fillStyle(0x8a5a2f, 1);
      g.fillRoundedRect(rx - 6, top, 12, ground - top, 5);
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(rx - 6, top, 7, ground - top, 4);
    }
    // "The same": two white bars beside the level rung.
    const y0 = this.rungTop(0) + 4;
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(r + 12, y0 - 7, 22, 5, 2);
    g.fillRoundedRect(r + 12, y0 + 3, 22, 5, 2);
    // The flag, on the right rail over the green rung.
    const yt = this.rungTop(target);
    g.fillStyle(0x555555, 1);
    g.fillRect(r + 8, yt - 50, 4, 52);
    g.fillStyle(0xffcf3a, 1);
    g.fillTriangle(r + 12, yt - 50, r + 12, yt - 18, r + 48, yt - 34);
    g.lineStyle(2, 0xc99a12, 1);
    g.strokeTriangle(r + 12, yt - 50, r + 12, yt - 18, r + 48, yt - 34);
    if (dots) {
      g.fillStyle(0x1f7a35, 1);
      for (let k = 1; k <= Math.abs(target); k++) g.fillCircle(r + 22, this.rungTop(Math.sign(target) * k) + 5, 6);
    } else {
      this.add.text(r + 24, yt - 34, String(Math.abs(target)), { fontFamily: 'sans-serif', fontSize: '22px', fontStyle: 'bold', color: '#1f5130' }).setOrigin(0.5).setDepth(Z.inside + 1);
    }
    this.flagAt = { x: r + 28, y: yt - 30 };
  }

  /** A picture that tilts with the board; `at` is its place on the board. */
  boardPart(name, at, origin, depth) {
    const image = this.add.image(0, 0, this.sheet, name).setOrigin(origin.x, origin.y).setScale(HALF).setDepth(depth);
    image.at = at;
    this.onBoard.push(image);
    return image;
  }

  drawBoard() {
    this.add.image(AT.pivot.x, AT.pivot.y + BOARD.thick - 6, this.sheet, 'seesaw-rock').setOrigin(0.5, 0).setScale(HALF * 1.5, HALF * 2.3).setDepth(Z.inside);
    this.boardPart('seesaw-board', { x: 0, y: 0 }, { x: 0.5, y: 2 / 32 }, Z.leaf).setScale((HALF * 2 * BOARD.half) / 544, HALF); // drawn 544 wide
    for (const side of ['near', 'far']) this.boardPart('seesaw-basket', { x: BASKET[side], y: BASKET.rim }, { x: 0.5, y: 2 / 46 }, Z.basket).setScale(HALF * BASKET_WIDE, HALF);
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
    const c = this.add.container(AT.pivot.x, AT.pivot.y).setDepth(Z.basket + 2);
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
    this.tweens.add({ targets: this.pin, x: AT.pivot.x, y: AT.pivot.y, angle: 0, duration: 300, ease: 'Back.easeOut' });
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
    g.fillEllipse(AT.pile.x, STAGE.ground + 4, 2 * half + 30, 22);
    g.fillStyle(0xb07a43, 1);
    for (const x of [AT.pile.x - half + 4, AT.pile.x + half - 4]) g.fillRoundedRect(x - 5, top - 2 * PILE.r - 10, 10, STAGE.ground - top + 2 * PILE.r + 14, 4);
    for (const y of shelves) {
      g.fillStyle(0x8a5a2f, 1);
      g.fillRoundedRect(AT.pile.x - half, y, 2 * half, 10, 4);
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(AT.pile.x - half, y, 2 * half, 5, 3);
    }
    for (const id of this.see.pile) {
      const thing = this.add.image(0, 0, this.sheet, itemKey(id)).setOrigin(ITEM_ORIGIN.x, ITEM_ORIGIN.y).setScale(ON_PILE).setDepth(Z.ball);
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

  /** The far basket, the ladder with its flag, the pile, the near basket and the pin light up; then the arrow. */
  intro() {
    const far = this.basketAt('far');
    const near = this.basketAt();
    const ladder = (this.rungTop(0) + this.rungTop(this.task.params.target)) / 2;
    director.play([
      this.wait(450),
      ...this.lightUp([
        [far.x, far.y - 6, 112],
        [AT.ladder.x + 10, ladder, Math.abs(this.task.params.target) * RUNG / 2 + 60],
        [AT.pile.x, (AT.pile.y + this.pileTop) / 2 - 20, Math.max(100, (AT.pile.y - this.pileTop) / 2 + 40)],
        [near.x, near.y - 6, 112],
        ...(this.pin ? [[AT.pivot.x, AT.pivot.y - 10, 50]] : []),
      ]),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }

  /** The arrow: over the near basket while it is empty (or, live, while the far end is short of the flag); at the pin once something is in. */
  pointArrow() {
    this.arrow?.destroy();
    this.arrow = null;
    if (!this.guide || this.won) return;
    let p;
    if (this.see.pinned && this.near.length) p = { x: AT.pivot.x, y: AT.pivot.y - 50 };
    else if (!this.near.length || (!this.see.pinned && missing(this.see) < 0)) p = { ...this.basketAt(), y: this.basketAt().y - 48 };
    if (!p) return;
    this.arrow = this.add.image(p.x, p.y, 'door-arrow').setOrigin(84 / 90, 0.5).setAngle(90).setScale(HALF).setDepth(Z.sign);
    this.tweens.add({ targets: this.arrow, y: this.arrow.y - 16, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ---------- the child's hands ----------

  /** A finger touches the stage: the pin, or the thing of the pile or the near basket nearest to it. */
  grab(pointer) {
    if (this.held || this.busy || this.won) return;
    if (this.see.pinned && Math.hypot(pointer.worldX - AT.pivot.x, pointer.worldY - (AT.pivot.y - 14)) < PIN.r) return this.pullPin();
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

  /** The pin comes out: the board swings to its rung and is judged. */
  pullPin(byHelper = false) {
    if (!this.see.pinned) return;
    this.busy = true;
    this.help.activity();
    this.clearSigns();
    this.still?.remove();
    pull(this.see);
    sfx.tap();
    this.tweens.add({ targets: this.pin, y: AT.pivot.y - 70, angle: -30, alpha: 0, duration: 320, ease: 'Quad.easeOut' });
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
    this.tweens.add({ targets: thing, x: p.x, y: p.y, scale: THING, duration: 170, ease: 'Quad.easeOut', onComplete: () => ((thing.flying = false), this.place()) });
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
      this.tweens.add({ targets: thing, x: s.x, y: s.y, angle: 0, scale: ON_PILE, delay, duration: 280, ease: 'Quad.easeOut', onComplete: () => ((thing.flying = false), thing.setDepth(Z.ball)) });
    }
  }

  /** The board swings to the rung of its load (level while the pin holds it). */
  tiltBoard() {
    const to = angleAt(shownRung(this.see));
    this.tweens.killTweensOf(this);
    if (to === this.angle) return;
    this.tweens.add({ targets: this, angle: to, duration: SWING, ease: 'Back.easeOut', onUpdate: () => this.place(), onComplete: () => this.place() });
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
          ring.strokeCircle(AT.ladder.x - 6, this.rungTop(this.task.params.target) + 4, 26);
          this.tweens.add({ targets: ring, alpha: 0.2, duration: 220, yoyo: true, repeat: 3, onComplete: () => ring.destroy() });
          const extra = state === 'past' ? this.near.slice(-Math.max(0, missing(this.see))) : [];
          if (extra.length) this.tweens.add({ targets: extra, scale: THING * 1.3, duration: 170, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => extra.forEach((t) => t.setScale(THING)) });
          const from = this.angle;
          this.tweens.add({ targets: this, angle: from + (end.y < this.rungTop(this.task.params.target) ? 1.2 : -1.2), duration: 120, yoyo: true, repeat: 3, onUpdate: () => this.place(), onComplete: () => ((this.angle = from), this.place(), resolve()) });
        }),
    };
  }

  // ---------- help, one level at a time ----------

  /** Level 1: the hand points at the far basket, then climbs the ladder from "the same" to the flag, rung by rung, and taps the pin. Never how many apples. */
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
            const x = AT.ladder.x - 14;
            const climb = Array.from({ length: Math.abs(t) + 1 }, (_, k) => ({ x, y: this.rungTop(Math.sign(t) * k) + 10, duration: k ? 420 : 800, ease: 'Sine.easeInOut', onComplete: () => sfx.tap() }));
            const pin = this.see.pinned ? [{ x: AT.pivot.x + 6, y: AT.pivot.y - 10, duration: 900, ease: 'Sine.easeInOut' }, { y: '-=18', duration: 200, yoyo: true, repeat: 1 }] : [];
            this.tweens.chain({
              targets: hand,
              tweens: [{ y: '-=22', duration: 200, yoyo: true, repeat: 2 }, ...climb, { y: '-=14', duration: 200, yoyo: true, repeat: 1 }, ...pin],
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
            if (aloud) this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' });
            await Promise.all([this.flyIn(things[i]), aloud ? new Promise((resolve) => speakNumber(i + 1, { onEnd: resolve })) : null]);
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

  // ---------- the far end has caught: over the board, down the ladder, and down the slide ----------

  walkThrough(figure, points, lift, delay) {
    return new Promise((resolve) => {
      const rest = figure.body.y;
      this.tweens.chain({
        targets: figure,
        delay,
        tweens: points.map((p) => ({ x: p.x, y: p.y - lift, duration: p.ms, onUpdate: (tween) => ((figure.body.y = rest - Math.abs(Math.sin(tween.progress * 9)) * 10), this.stepSound()) })),
        onComplete: () => ((figure.body.y = rest), resolve()),
      });
    });
  }

  crossAndSlide() {
    const base = { x: AT.slide.x + this.use.climb.x, y: AT.slide.y + this.use.climb.base };
    const from = nearEnd(this.angle);
    const to = farEnd(this.angle);
    const ground = STAGE.ground + 3;
    const way = [
      { x: AT.left - 10, y: ground, ms: 400 },
      { x: from.x + 30, y: from.y + 6, ms: 500 },
      { x: to.x - 30, y: to.y + 6, ms: 2000 },
      { x: AT.ladder.x, y: to.y + 6, ms: 300 },
      { x: AT.ladder.x, y: ground, ms: Math.max(300, (ground - to.y) * 6) },
      { x: AT.ladder.x + 50, y: ground, ms: 300 },
    ];
    return [
      () => {
        this.busy = true;
        this.clearSigns();
        this.still?.remove();
        this.back?.setVisible(false);
        sfx.chime();
        const ring = this.add.graphics().setDepth(Z.sign);
        ring.lineStyle(6, 0xffcf3a, 1);
        ring.strokeCircle(AT.ladder.x - 12, this.rungTop(this.task.params.target) + 4, 26);
        this.tweens.add({ targets: ring, scale: 1.3, alpha: 0, duration: 900, onComplete: () => ring.destroy() });
        this.child.setDepth(Z.leaf + 2);
        this.piko.setDepth(Z.leaf + 1);
      },
      this.wait(450),
      { name: 'over the slope', limit: 18000, run: () => Promise.all([this.walkThrough(this.child, way, 0, 0), this.walkThrough(this.piko, way.map((p) => ({ ...p, x: p.x - 20 })), 54 * PIKO, 420)]) },
      {
        name: 'to the slide',
        limit: 6000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.add({ targets: this.child, x: base.x, y: base.y, scale: CHILD * SMALL, duration: 600, ease: 'Sine.easeInOut', onUpdate: () => this.stepSound() });
            this.tweens.add({ targets: this.piko, x: base.x - 30, y: base.y - 54 * PIKO * SMALL, scale: PIKO * SMALL, duration: 700, ease: 'Sine.easeInOut', onComplete: resolve });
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
    if (what === 'pin') return this.onScreen(this.see.pinned ? { x: AT.pivot.x, y: AT.pivot.y - 14 } : null);
    if (what === 'pile') return this.onScreen({ x: AT.pile.x, y: AT.pile.y - 150 });
    return this.onScreen(what === 'back' ? this.back : null);
  }
}
