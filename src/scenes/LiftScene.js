import Phaser from '../phaser.js';
import { app } from '../app.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { digits, speakNumber } from '../core/i18n.js';
import { arrange } from '../core/amounts.js';
import { createSlots, place, nextSlot, fitting, pikoPicks, rescuePick } from '../obstacles/slots.js';
import { AT, MAGIC_AT, STAGE, BUTTON_MAX, floorYs, buttonR, shelfSpots, gapAt } from '../obstacles/lift/layout.js';
import { cabinKey, shelfKey } from '../view/liftart.js';
import {
  createMagic,
  feed,
  revert,
  taken,
  isChanged,
  transform,
  rightPiece,
  pikoPicksMagic,
  fitsAfter,
} from '../machines/magic/logic.js';
import { magicLayout, overMachine, magicSpot } from '../machines/magic/layout.js';
import { machineKey, STAR_KEY } from '../view/magicart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';
import { machineRun } from './magicrig.js';

const TESTER = 0.62; // the test button is drawn smaller than the buttons of the shelf

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const REST_MS = 1500;

/**
 * The close-up of the lift automat. An orange tower stands in front of the door: the shaft with
 * the cabin, and beside it a column of buttons, the highest number at the top, 1 at the bottom.
 * Some buttons are missing; loose buttons lie on the shelf. The child puts each missing button in.
 *
 * Right: the button clicks in. When all are there, the cabin rides down floor by floor, each button
 * lights up as it passes and its number is said: a countdown to the ground, and the door opens.
 * Not right: the cabin jerks, the button wobbles back to the shelf and the buttons rest a moment.
 * On level 2 the cabin stands at a floor (its button lit), and the button below it is missing.
 *
 * Help after a pause or a mistake (core/help.js): Piko's hand goes down the column from the top to
 * the gap; then Piko puts a button in himself (right only about half the time); at the end the
 * right button blinks, or Piko offers another way.
 *
 * With the minus-1 machine (machines/magic) one button is not on the shelf; the button one higher
 * lies there instead. The machine stands under the shelf: a button dropped on it comes out at its
 * mouth one less. A test button on its roof may go through as often as the child likes. Using the
 * machine is never a mistake; a changed button that goes back to the shelf goes back as it was.
 */
export class LiftScene extends CloseUp {
  constructor() {
    super('Lift');
  }

  create() {
    // With the machine the buttons change, so the scene plays on its own copy of the task.
    const p = this.task.params.machine ? structuredClone(this.task.params) : this.task.params;
    this.params = p;
    this.AT = p.machine ? MAGIC_AT : AT;
    this.setStage();
    this.slots = createSlots(p, {
      count: p.gaps.length,
      pieces: p.pieces.map((x) => x.id),
      check: (params, slot, id) => params.numbers[params.gaps[slot]] === params.pieces.find((x) => x.id === id)?.n,
    });
    this.magic = p.machine ? createMagic({ rules: p.machine.rules, pieces: p.pieces }) : null;
    this.mlay = p.machine ? magicLayout({ x: this.AT.machine.x }) : null;
    this.tester = null;
    this.testerRuns = 0;
    this.slideAt = this.AT.slide;
    this.figuresAt = this.AT;
    this.resting = false;
    this.blink = null;
    this.ys = floorYs(p.top);
    this.r = buttonR(p.top);
    drawDoorway(this, this.AT);
    this.drawSlide();
    this.drawTower();
    this.drawShelf();
    this.drawMachine();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.pieces.some((x) => x.held) || !!this.tester?.held;
  }

  // ---------- drawing ----------

  /** A button as a container: the round button and its digit or dots, `r` its radius. */
  makeButton(x, y, n, r) {
    const base = this.add
      .image(0, 0, 'lift-button')
      .setDisplaySize(r * 2 + 8 * (r / BUTTON_MAX), r * 2 + 8 * (r / BUTTON_MAX));
    const c = this.add.container(x, y, [base]).setDepth(Z.slot);
    c.base = base;
    c.r = r;
    c.face = [];
    this.setNumber(c, n);
    return c;
  }

  /** The button shows `n`: its dots or its digit. */
  setNumber(c, n) {
    const r = c.r;
    c.face.forEach((f) => f.destroy());
    c.face = [];
    if (this.params.dots && n <= 6) {
      const unit = r * 0.36;
      for (const s of arrange(n, 'dice'))
        c.face.push(this.add.image(s.x * unit, s.y * unit, 'lift-dot').setDisplaySize(r * 0.38, r * 0.38));
    } else
      c.face.push(
        this.add
          .text(0, 2, digits(n), {
            fontFamily: FONT,
            fontSize: `${Math.round(r * (n >= 10 ? 1.05 : 1.25))}px`,
            fontStyle: 'bold',
            color: '#12343b',
          })
          .setOrigin(0.5),
      );
    c.add(c.face);
    if (c.star) c.bringToTop(c.star);
    c.n = n;
  }

  drawTower() {
    const p = this.params;
    const t = this.AT.tower;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(t.x + t.width / 2, STAGE.ground + 4, t.width + 70, 30);
    this.add
      .image(t.x - 10, t.y - 10, 'lift-tower')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    // A line for every floor in the shaft.
    const lines = this.add.graphics().setDepth(Z.machine + 0.1);
    lines.fillStyle(0x5d6f79, 1);
    const step = this.ys[1] - this.ys[0];
    for (const y of this.ys) lines.fillRect(this.AT.shaft.x + 6, y + step / 2 - 2, this.AT.shaft.width - 12, 4);
    this.buttons = p.numbers.map((n, i) => {
      if (p.gaps.includes(i)) {
        this.add
          .image(this.AT.column.x, this.ys[i], 'lift-hole')
          .setDisplaySize(this.r * 2 + 8, this.r * 2 + 8)
          .setDepth(Z.tube);
        return null;
      }
      return this.makeButton(this.AT.column.x, this.ys[i], n, this.r);
    });
    this.cabin = this.add
      .image(this.AT.shaft.x + this.AT.shaft.width / 2, this.ys[p.at], cabinKey(p.top))
      .setScale(0.5)
      .setDepth(Z.tube);
    this.litFloor(p.at);
  }

  /** The button of floor `i` lights up (the cabin is there); all others are dark. */
  litFloor(i) {
    this.buttons.forEach((b, k) => b?.base.setTexture(k === i ? 'lift-button-lit' : 'lift-button'));
  }

  drawShelf() {
    const p = this.params;
    const sh = this.AT.shelf;
    this.add
      .image(sh.x - sh.width / 2 - 10, sh.board - 4, shelfKey(p))
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.basket - 1);
    const spots = shelfSpots(p.pieces.length, this.AT);
    this.pieces = p.pieces.map((x, i) => {
      const c = this.makeButton(spots[i].x, spots[i].y, x.n, BUTTON_MAX).setDepth(Z.ball);
      Object.assign(c, { id: x.id, home: spots[i] });
      c.setSize(BUTTON_MAX * 2, BUTTON_MAX * 2);
      c.setInteractive({
        draggable: true,
        hitArea: new Phaser.Geom.Circle(BUTTON_MAX, BUTTON_MAX, BUTTON_MAX + 14),
        hitAreaCallback: Phaser.Geom.Circle.Contains,
        useHandCursor: true,
      });
      return c;
    });
  }

  // ---------- the question shows itself ----------

  /** The column of buttons, the gap and the shelf light up; an arrow points at the first gap. */
  intro() {
    const p = this.params;
    director.play([
      this.wait(450),
      ...this.lightUp([
        [this.AT.column.x, (this.ys[0] + this.ys.at(-1)) / 2, 150],
        [this.AT.column.x, this.ys[p.gaps[0]], 60],
        [this.AT.shelf.x, this.AT.shelf.board - 40, 120],
      ]),
      ...(this.magicGuide
        ? [
            this.light(this.mlay.x + this.mlay.width / 2, this.mlay.y + this.mlay.height / 2 - 30, 130),
            this.runMachine(this.tester),
          ]
        : []),
      () => {
        if (this.guide) this.arrowAtGap();
        this.busy = false;
      },
    ]);
  }
  tourExtras() {
    return this.magic
      ? [
          this.light(this.mlay.x + this.mlay.width / 2, this.mlay.y + this.mlay.height / 2 - 30, 130),
          this.runMachine(this.tester),
        ]
      : [];
  }

  pointTheWay() {
    this.arrowAtGap();
  }

  arrowAtGap() {
    const g = nextSlot(this.slots);
    if (g === null) return;
    const y = this.ys[this.params.gaps[g]];
    this.arrow = this.add
      .image(this.AT.column.x + this.r + 40, y, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setScale(-0.5, 0.5)
      .setDepth(Z.sign);
    this.tweens.add({
      targets: this.arrow,
      x: this.arrow.x - 14,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ---------- the child's hand ----------

  pickUp(piece) {
    if (this.busy || this.resting || piece.placed) return;
    piece.held = true;
    this.help.activity();
    piece.setDepth(Z.drag);
    this.tweens.killTweensOf(piece);
    sfx.tap();
  }

  toShelf(piece, duration = 300) {
    if (piece === this.tester) return this.testerHome(duration);
    this.returned(piece);
    return new Promise((resolve) => {
      piece.setDepth(Z.ball);
      this.tweens.add({
        targets: piece,
        x: piece.home.x,
        y: piece.home.y,
        angle: 0,
        scale: 1,
        duration,
        ease: 'Quad.easeOut',
        onComplete: resolve,
      });
    });
  }

  /** A tapped button may go into every gap that is open, and into the machine; the test button only into the machine. */
  tapSpots(piece) {
    const machine = this.magic ? [magicSpot(this.mlay)] : [];
    if (piece === this.tester) return machine;
    const { gaps } = this.params;
    const x = this.AT.column.x;
    return [...this.slots.open.map((k) => ({ x, y: this.ys[gaps[k]], r: this.r + 6 })), ...machine];
  }

  letGo(piece) {
    if (!piece.held) return;
    piece.held = false;
    this.help.activity();
    if (this.busy || this.resting) return this.toShelf(piece);
    if (this.magic && overMachine(this.mlay, piece.x, piece.y)) {
      this.busy = true;
      director.play([this.runMachine(piece), () => this.afterMachine()]);
      return;
    }
    if (piece === this.tester) return this.testerHome();
    this.clearSigns();
    const p = this.params;
    const slot = gapAt(p.gaps, this.ys, piece.x, piece.y);
    if (slot < 0 || !this.slots.open.includes(slot)) return this.toShelf(piece);
    this.put(piece, slot, place(this.slots, slot, piece.id));
  }

  /** What a button put into a gap does: clicks in, or jerks the cabin and goes back. */
  put(piece, slot, answer) {
    const p = this.params;
    const y = this.ys[p.gaps[slot]];
    const into = this.together({
      targets: piece,
      x: this.AT.column.x,
      y,
      scale: this.r / BUTTON_MAX,
      duration: 180,
      ease: 'Quad.easeOut',
    });
    this.busy = true;
    if (answer?.fits) {
      this.goneIn(piece);
      piece.placed = true;
      this.buttons[p.gaps[slot]] = piece;
      piece.setDepth(Z.slot);
      if (!answer.whole) return director.play([into, () => sfx.pop(), () => (this.busy = false)]);
      this.result = this.round.solve();
      director.play([
        into,
        () => sfx.pop(),
        this.wait(300),
        ...this.rideDown(),
        this.wait(200),
        ...this.openAndSlide(),
      ]);
      return;
    }
    this.round.mistake();
    director.play([
      into,
      {
        name: 'the cabin jerks',
        limit: 3000,
        run: () =>
          new Promise((resolve) => {
            sfx.boing();
            this.tweens.add({ targets: this.cabin, y: this.cabin.y + 8, duration: 70, yoyo: true, repeat: 2 });
            this.tweens.add({
              targets: piece,
              angle: { from: -14, to: 14 },
              duration: 110,
              yoyo: true,
              repeat: 2,
              onComplete: () => (piece.setAngle(0), resolve()),
            });
          }),
      },
      { name: 'button back', limit: 3000, run: () => this.toShelf(piece, 380) },
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** The cabin rides down floor by floor; each button lights as it passes and its number is said. */
  rideDown() {
    const p = this.params;
    const steps = [];
    for (let i = p.at; i < p.numbers.length; i++)
      steps.push({
        name: `floor ${p.numbers[i]}`,
        limit: 15000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.add({
              targets: this.cabin,
              y: this.ys[i],
              duration: i === p.at ? 1 : 380,
              ease: 'Sine.easeInOut',
              onComplete: () => {
                this.litFloor(i);
                sfx.tap();
                speakNumber(p.numbers[i], { voice: 'machine', onEnd: resolve });
              },
            });
          }),
      });
    return [...steps, () => sfx.chime()];
  }

  rest() {
    const loose = () => this.pieces.filter((x) => !x.placed);
    return [
      () => {
        this.resting = true;
        loose().forEach((x) => x.base.setTint(0xaab4b8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        this.pieces.forEach((x) => x.base.clearTint());
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.pieces?.forEach((x) => !x.placed && x.setScale(1));
  }

  /** Level 1: Piko's hand goes down the column from the top, button by button, to the next gap. It shows the order, never the button. */
  showSteps() {
    const p = this.params;
    const g = p.gaps[nextSlot(this.slots) ?? 0];
    let hand;
    const glide = (y, duration) =>
      this.together({ targets: () => hand, x: this.AT.column.x + 6, y: y + 6, duration, ease: 'Sine.easeInOut' });
    return [
      () => {
        hand = this.hand(this.AT.column.x + 6, this.ys[0] - 40);
      },
      ...this.ys.slice(0, g + 1).map((y) => glide(y, 360)),
      this.together({ targets: {}, duration: 300 }),
      ...this.machineWay(() => hand),
      () => hand.destroy(),
    ];
  }

  /** With the machine, when the next gap needs it: the hand goes on from the gap to the shelf, into the funnel, to the mouth and back to the gap. */
  machineWay(hand) {
    if (!this.magic || !rightPiece(this.slots, this.magic)?.via) return [];
    const L = this.mlay;
    const y = this.ys[this.params.gaps[nextSlot(this.slots)]];
    const go = (x, yy, duration) =>
      this.together({ targets: hand, x: x + 6, y: yy + 6, duration, ease: 'Sine.easeInOut' });
    return [
      go(this.AT.shelf.x, this.AT.shelf.board - 30, 800),
      go(L.funnel.x, L.funnel.top + 10, 700),
      go(L.out.x, L.out.y, 600),
      go(this.AT.column.x, y, 900),
      this.together({ targets: {}, duration: 300 }),
    ];
  }

  /** Level 2: Piko puts a button in himself: right only about half the time; the child sees what happens. */
  pikoTries() {
    const pick = this.magic ? pikoPicksMagic(this.slots, this.magic) : pikoPicks(this.slots);
    const piece = this.pieces.find((x) => x.id === pick.id);
    const mistakes = this.slots.mistakes;
    return [
      this.say('piko.myTry'),
      ...this.throughMachine(pick, piece),
      this.together({
        targets: piece,
        x: this.AT.column.x,
        y: this.ys[this.params.gaps[pick.slot]],
        duration: 700,
        ease: 'Sine.easeInOut',
        onStart: () => piece.setDepth(Z.drag),
      }),
      {
        name: 'piko puts the button in',
        limit: 30000,
        run: () =>
          new Promise((resolve) => {
            const answer = place(this.slots, pick.slot, pick.id);
            if (answer?.fits) {
              this.slots.mistakes = mistakes;
              this.goneIn(piece);
              piece.placed = true;
              this.buttons[this.params.gaps[pick.slot]] = piece;
              this.tweens.add({ targets: piece, scale: this.r / BUTTON_MAX, duration: 160 });
              sfx.pop();
              if (answer.whole) {
                this.result = this.round.solve();
                director.play([...this.rideDown(), ...this.openAndSlide()]);
              }
              return resolve();
            }
            // Piko's slip is not the child's mistake.
            this.slots.mistakes = mistakes;
            sfx.boing();
            this.tweens.add({ targets: this.cabin, y: this.cabin.y + 8, duration: 70, yoyo: true, repeat: 2 });
            this.toShelf(piece, 380).then(resolve);
          }),
      },
    ];
  }

  /** Level 3, only where there is no other way: the right button blinks. */
  rescue() {
    const pick = this.magic ? rightPiece(this.slots, this.magic) : rescuePick(this.slots);
    const piece = this.pieces.find((x) => x.id === pick?.id);
    return [
      ...this.throughMachine(pick, piece),
      () => {
        if (piece)
          this.blink = this.tweens.add({
            targets: piece,
            scale: { from: 1, to: 1.2 },
            duration: 360,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
      },
    ];
  }

  /** A helper's button: back to the shelf first when it was changed in vain, through the machine when that makes it fit. */
  throughMachine(pick, piece) {
    if (!this.magic || !pick || !piece) return [];
    return [
      ...(pick.back ? [{ name: 'button back as it was', limit: 3000, run: () => this.toShelf(piece, 380) }] : []),
      ...(pick.via ? [this.runMachine(piece)] : []),
    ];
  }

  openAndSlide() {
    return openDoorAndSlide(this, this.AT);
  }

  // ---------- the minus-1 machine ----------

  drawMachine() {
    if (!this.magic) return;
    // A child who does not know the machine yet sees it work once, and the arrow.
    this.magicGuide = app.needsGuide('magic');
    this.guide ||= this.magicGuide;
    const L = this.mlay;
    this.machineImg = this.add
      .image(L.x - 4, L.funnel.top - 4, machineKey(this.params))
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    const t = this.params.machine.tester;
    const c = this.makeButton(L.tester.x, L.tester.y, t.n, BUTTON_MAX).setDepth(Z.ball).setScale(TESTER);
    c.star = this.add.image(0, 0, STAR_KEY).setDisplaySize(30, 30);
    c.add(c.star);
    Object.assign(c, { id: 'tester', home: { x: L.tester.x, y: L.tester.y } });
    c.setSize(BUTTON_MAX * 2, BUTTON_MAX * 2);
    c.setInteractive({
      draggable: true,
      hitArea: new Phaser.Geom.Circle(BUTTON_MAX, BUTTON_MAX, BUTTON_MAX + 14),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: true,
    });
    this.tester = c;
  }

  testerHome(duration = 300) {
    const t = this.tester;
    this.setNumber(t, this.params.machine.tester.n);
    return new Promise((resolve) =>
      this.tweens.add({
        targets: t,
        x: t.home.x,
        y: t.home.y,
        angle: 0,
        scale: TESTER,
        duration,
        ease: 'Quad.easeOut',
        onComplete: () => (t.setDepth(Z.ball), resolve()),
      }),
    );
  }

  /** A button goes through the machine; the test button shows itself and hops home, a button of the shelf waits at the mouth. */
  runMachine(piece) {
    const tester = piece === this.tester;
    return machineRun(this, piece, {
      lay: this.mlay,
      machineImg: this.machineImg,
      scale: tester ? TESTER : 1,
      tester,
      home: () => this.testerHome(420),
      inside: () => {
        if (tester) {
          this.testerRuns += 1;
          this.setNumber(piece, transform({ n: piece.n }, this.params.machine.rules).n);
          return { again: false };
        }
        const { back, again } = feed(this.magic, piece.id);
        if (back !== null)
          this.toShelf(
            this.pieces.find((x) => x.id === back),
            420,
          );
        piece.atOut = true;
        this.setNumber(piece, this.pieceN(piece));
        return { again };
      },
      at: () =>
        tester
          ? { x: this.mlay.out.x, y: this.mlay.bottom - 32 }
          : { x: this.mlay.out.x, y: this.mlay.bottom - BUTTON_MAX - 6 },
    });
  }

  afterMachine() {
    this.busy = false;
    this.arrow?.destroy();
    this.arrow = null;
    if (this.guide) this.arrowAtGap();
  }

  pieceN(piece) {
    return this.params.pieces.find((x) => x.id === piece.id).n;
  }

  /** A button that goes back to the shelf, for whatever reason, goes back as it was (machines/magic). */
  returned(piece) {
    if (!this.magic || piece === this.tester) return;
    if (isChanged(this.magic, piece.id)) revert(this.magic, piece.id);
    else if (this.magic.out === piece.id) this.magic.out = null;
    piece.atOut = false;
    if (piece.n !== this.pieceN(piece)) this.setNumber(piece, this.pieceN(piece));
  }

  /** A button clicked into a gap: the machine's mouth is free again. */
  goneIn(piece) {
    if (!this.magic) return;
    taken(this.magic, piece.id);
    piece.atOut = false;
  }

  leave(quick) {
    if (this.magic) app.recordControl('magic', this.result);
    super.leave(quick);
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'piece:<id>', 'gap<k>', 'right' (the piece for the next gap), 'wrong' (a piece that fits no open gap), 'back'. */
  screenOf(what) {
    const p = this.params;
    const at = (x) => (x ? this.onScreen({ x: x.x, y: x.y }) : null);
    if (what.startsWith('piece:')) return at(this.pieces.find((x) => x.id === what.slice(6)));
    if (this.magic) {
      const slot = nextSlot(this.slots);
      const free = this.pieces.filter((x) => !x.placed);
      if (what === 'machine') return this.onScreen({ x: this.mlay.funnel.x, y: this.mlay.y + 40 });
      if (what === 'tester') return at(this.tester);
      if (what === 'out') return at(this.pieces.find((x) => x.atOut));
      if (what === 'gap')
        return slot === null ? null : this.onScreen({ x: this.AT.column.x, y: this.ys[p.gaps[slot]] });
      if (what === 'right') {
        const r = rightPiece(this.slots, this.magic);
        return at(r && !r.via && !r.back ? this.pieces.find((x) => x.id === r.id) : null);
      }
      if (what === 'raw')
        return at(
          slot === null
            ? null
            : free.find(
                (x) =>
                  !this.slots.check(p, slot, x.id) &&
                  !isChanged(this.magic, x.id) &&
                  fitsAfter(this.slots, this.magic, slot, x.id),
              ),
        );
    }
    if (what.startsWith('gap'))
      return this.onScreen({ x: this.AT.column.x, y: this.ys[p.gaps[Number(what.slice(3))]] });
    if (what === 'right') return at(this.pieces.find((x) => x.id === fitting(this.slots, nextSlot(this.slots))));
    if (what === 'wrong')
      return at(this.pieces.find((x) => !x.placed && !this.slots.open.some((s) => this.slots.check(p, s, x.id))));
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(this.AT[what]);
  }
}
