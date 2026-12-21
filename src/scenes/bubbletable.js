import { sfx } from '../core/sfx.js';
import { STAGE } from '../obstacles/stage.js';
import * as paint from '../view/paint.js';
import { EDGE, PLATE } from '../view/place.js';
import { bubbleKey } from '../view/bubblesart.js';
import { Bubbles, dealBubbles, cellAt, sizeOf, FIELD, MAX_ANGLE } from '../playground/bubbles.js';

const SPEED = 1500; // of a flying bubble, in stage pixels a second
const DOT = 24; // from one dot of the line to the next
const NEXT = { x: 150, y: 8, scale: 0.72 }; // where the next bubble waits, seen from the loaded one
const DEMO_MS = 1100;

/**
 * The table of the bubbles (src/playground/bubbles.js), a part of the playground's scene as
 * scenes/magicrig.js is of the bridges: it draws the game on the scene's layer, lets the child aim
 * and shoot, and calls `onDone` when no bubble hangs any more.
 *
 * - The child puts a finger anywhere on the field: a line of dots shows where the bubble would fly,
 *   off the walls too, and a dashed ring where it would stop. The line follows the finger; letting
 *   go shoots. So a tap on a bubble is a shot at it. Letting go below the loaded bubble does nothing.
 * - A tap on the next bubble, beside the loaded one, changes the two.
 * - Until the child has shot once ever (`demo`), a hand shows the pull upwards again and again.
 *
 * `onShot` runs at every shot.
 */
export class BubbleTable {
  constructor(scene, level, { demo = false, onShot = () => {}, onDone = () => {} } = {}) {
    this.scene = scene;
    this.onShot = onShot;
    this.onDone = onDone;
    this.size = sizeOf(level);
    this.game = new Bubbles(dealBubbles(level, scene.rng), scene.rng);
    this.home = this.toStage(this.game.start);
    this.busy = false;
    this.finger = null; // the pointer that aims
    this.gone = false;

    this.drawField();
    this.images = new Map(); // "row,col" -> the picture of the bubble that hangs there
    for (const { row, col, kind } of this.game.hanging())
      this.images.set(`${row},${col}`, this.picture(kind, this.toStage(cellAt(row, col))));
    this.loaded = this.picture(this.game.loaded, this.home);
    this.next = this.picture(this.game.next, this.nextAt(), NEXT.scale);

    const field = scene.add
      .zone(FIELD.x + FIELD.width / 2, FIELD.y + FIELD.height / 2, FIELD.width, FIELD.height)
      .setInteractive();
    const swap = scene.add.zone(this.nextAt().x, this.nextAt().y, 110, 100).setInteractive({ useHandCursor: true });
    scene.layer.add([field, swap.setName('swap')]);
    field.on('pointerdown', (p) => this.press(p));
    swap.on('pointerup', () => this.swap());
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.release, this);
    scene.input.on('pointerupoutside', this.release, this);
    if (demo) this.showHow();
  }

  /** The scene shows something else: no more listening. The pictures go with the scene's layer. */
  destroy() {
    this.gone = true;
    this.endDemo();
    this.scene.input.off('pointermove', this.move, this);
    this.scene.input.off('pointerup', this.release, this);
    this.scene.input.off('pointerupoutside', this.release, this);
  }

  // ---------- pictures ----------

  toStage({ x, y }) {
    return { x: FIELD.x + x * this.size, y: FIELD.y + y * this.size };
  }

  nextAt() {
    return { x: this.home.x + NEXT.x, y: this.home.y + NEXT.y };
  }

  /** A light plate, so every colour stands out, the seat of the loaded bubble and the way to swap. */
  drawField() {
    const { scene, home } = this;
    const g = scene.add.graphics();
    g.fillStyle(PLATE, 1);
    g.fillRoundedRect(FIELD.x, FIELD.y, FIELD.width, FIELD.height, 32);
    g.fillStyle(0xc98a4c, 1);
    g.fillRoundedRect(home.x - 62, home.y + 12, 124, 50, { tl: 26, tr: 26, bl: 0, br: 0 });
    g.fillStyle(0xe7b077, 1);
    g.fillRoundedRect(home.x - 62, home.y + 12, 124, 14, { tl: 14, tr: 14, bl: 0, br: 0 });
    // Two arrows between the loaded bubble and the next one: they change places.
    const x = home.x + NEXT.x / 2 + 16;
    for (const [y, dir] of [
      [home.y - 2, 1],
      [home.y + 18, -1],
    ]) {
      g.lineStyle(5, EDGE, 0.55);
      g.lineBetween(x - 13, y, x + 13, y);
      g.fillStyle(EDGE, 0.55);
      g.fillTriangle(x + dir * 21, y, x + dir * 9, y - 8, x + dir * 9, y + 8);
    }
    this.line = scene.add.graphics();
    scene.layer.add([g, this.line]);
  }

  picture(kind, at, scale = 1) {
    const image = this.scene.add.image(at.x, at.y, bubbleKey(kind));
    image.setDisplaySize(this.size * scale, this.size * scale);
    image.full = image.scale / scale;
    this.scene.layer.add(image);
    return image;
  }

  // ---------- aiming ----------

  /** Where the finger is on the stage, whatever camera saw it last. */
  at(pointer) {
    return this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  /** The angle from the loaded bubble to a point, or null below it. */
  angleTo({ x, y }) {
    if (y > this.home.y - 8) return null;
    return Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.atan2(x - this.home.x, this.home.y - y)));
  }

  press(pointer) {
    if (this.finger !== null || this.gone) return;
    this.endDemo();
    this.finger = pointer.id;
    this.aim(this.angleTo(this.at(pointer)));
  }

  move(pointer) {
    if (pointer.id === this.finger) this.aim(this.angleTo(this.at(pointer)));
  }

  release(pointer) {
    if (pointer.id !== this.finger) return;
    this.finger = null;
    this.line.clear();
    const angle = this.angleTo(this.at(pointer));
    if (angle !== null) this.shoot(angle);
  }

  /** The line of dots for a shot at this angle; no line for null, or while a bubble flies. */
  aim(angle) {
    this.angle = angle;
    this.line.clear();
    if (angle === null || this.busy) return;
    const { path, bounces, cell } = this.game.trace(angle);
    const whole = this.game.plan.line === 'whole' || !bounces;
    const points = (whole ? path : path.slice(0, 2)).map((p) => this.toStage(p));
    this.line.fillStyle(EDGE, 0.75);
    let left = this.size * 0.8; // the first dots would lie on the loaded bubble
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      for (; left < len; left += DOT)
        this.line.fillCircle(a.x + ((b.x - a.x) * left) / len, a.y + ((b.y - a.y) * left) / len, 5);
      left -= len;
    }
    if (!whole) return;
    const stop = this.toStage(cellAt(cell.row, cell.col));
    this.line.lineStyle(4, EDGE, 0.75);
    for (let k = 0; k < 10; k++) {
      this.line.beginPath();
      this.line.arc(stop.x, stop.y, this.size * 0.44, (k * Math.PI) / 5, ((k + 0.6) * Math.PI) / 5);
      this.line.strokePath();
    }
  }

  // ---------- shooting ----------

  async shoot(angle) {
    if (this.busy || this.gone) return;
    this.busy = true;
    this.onShot();
    const shot = this.game.shoot(angle);
    const flying = this.loaded;
    this.scene.layer.bringToTop(flying);
    sfx.whoosh();
    await this.fly(flying, shot);
    if (this.gone) return;
    if (shot.result === 'stay') {
      sfx.tap();
      this.images.set(`${shot.cell.row},${shot.cell.col}`, flying);
    } else {
      if (shot.result === 'burst') sfx.pop();
      await this.clear(flying, shot);
      if (this.gone) return;
    }
    if (this.game.done) {
      this.next.destroy();
      return this.onDone();
    }
    this.reload();
    this.busy = false;
    // A finger that aimed meanwhile sees its line now.
    if (this.finger !== null) this.aim(this.angle);
  }

  async fly(flying, { path, cell, result }) {
    const points = path.slice(1).map((p) => this.toStage(p));
    if (result === 'stay') points.push(this.toStage(cellAt(cell.row, cell.col)));
    for (const p of points) {
      if (this.gone) return;
      const duration = Math.max(30, (Math.hypot(p.x - flying.x, p.y - flying.y) / SPEED) * 1000);
      await this.tween({ targets: flying, x: p.x, y: p.y, duration });
    }
  }

  /** The bubble that was shot and those that pop burst one after another; then the loose ones fall. */
  async clear(flying, { popped, dropped }) {
    const take = (b) => {
      const key = `${b.row},${b.col}`;
      const image = this.images.get(key);
      this.images.delete(key);
      return image;
    };
    const bursts = [flying, ...popped.map(take)].map((image, i) =>
      this.tween({
        targets: image,
        scale: image.full * 1.35,
        alpha: 0,
        delay: Math.min(i, 9) * 55,
        duration: 150,
        onStart: () => popped.length && sfx.bubble(Math.min(i, 9)),
      }).then(() => image.destroy()),
    );
    const falls = dropped.map(take).map((image, i) => {
      this.scene.layer.bringToTop(image);
      return this.tween({
        targets: image,
        y: STAGE.height + 80,
        angle: i % 2 ? 50 : -50,
        delay: 180 + (i % 5) * 40,
        duration: 520,
        ease: 'Quad.easeIn',
      }).then(() => image.destroy());
    });
    if (popped.length + dropped.length >= 6) this.scene.hop(this.scene.child);
    await Promise.all([...bursts, ...falls]);
  }

  /** The next bubble moves up, and a new one comes after it. A bubble whose kind is gone changes. */
  reload() {
    this.loaded = this.next;
    this.loaded.setTexture(bubbleKey(this.game.loaded));
    this.tween({ targets: this.loaded, ...this.home, scale: this.loaded.full, duration: 160 });
    this.next = this.picture(this.game.next, this.nextAt(), 0.01);
    this.tween({ targets: this.next, scale: this.next.full * NEXT.scale, duration: 200, ease: 'Back.easeOut' });
  }

  async swap() {
    if (this.busy || this.gone || this.finger !== null) return;
    this.endDemo();
    this.busy = true;
    sfx.tap();
    this.game.swap();
    [this.loaded, this.next] = [this.next, this.loaded];
    const { loaded, next } = this;
    await Promise.all([
      this.tween({ targets: loaded, ...this.home, scale: loaded.full, duration: 200 }),
      this.tween({ targets: next, ...this.nextAt(), scale: next.full * NEXT.scale, duration: 200 }),
    ]);
    this.busy = false;
    if (this.finger !== null) this.aim(this.angle);
  }

  tween(config) {
    return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: resolve }));
  }

  // ---------- how it is played ----------

  /** A hand pulls the line up from the loaded bubble, again and again, until the child touches. */
  showHow() {
    const to = this.toStage({ x: this.game.start.x - 1.5, y: this.game.start.y * 0.55 });
    this.demoHand = paint.hand(this.scene, this.home.x, this.home.y, { edge: EDGE }).setAngle(180);
    this.scene.tweens.killTweensOf(this.demoHand); // it taps on its own; here it pulls
    this.demoHand.setPosition(this.home.x, this.home.y);
    this.scene.layer.add(this.demoHand);
    this.demo = this.scene.tweens.add({
      targets: this.demoHand,
      ...to,
      duration: DEMO_MS,
      hold: 500,
      repeatDelay: 700,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.aim(this.angleTo(this.demoHand)),
    });
  }

  endDemo() {
    if (!this.demo) return;
    this.demo.stop();
    this.demo = null;
    this.demoHand.destroy();
    this.line.clear();
  }
}
