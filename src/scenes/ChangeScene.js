import Phaser from 'phaser';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { guessAmount } from '../core/piko.js';
import {
  createChange,
  putIn,
  takeOut,
  press,
  amount,
  trayPlaces,
  piecesFor,
  REST_MS,
} from '../obstacles/change/logic.js';
import { AT, STAGE, BALL, ROD, GRAB, TRAY, cells, shelfSpots, catches } from '../obstacles/change/layout.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const TAP = 14; // a piece in the tray moved less than this was tapped: it comes out again
const IN = (BALL.r * TRAY) / BALL.one; // a single ball in the frame is as big as a ball of a rod there

/**
 * The close-up of the change automat. A silver machine stands in front of the door: a display
 * that wants an amount, a slot, a glass ten-frame and the green button. On a high shelf lie
 * five-rods (five balls fixed in a row) and single balls, more than needed. The child drags pieces
 * onto the machine; in the ten-frame a rod fills a whole row and the singles fill on. A piece in
 * the frame can be tapped to take it out again. Then the child presses the button.
 *
 * Right: the door opens. Not right: the cells the display wants light up, what is too many
 * wobbles, the missing cells blink, every piece goes back to the shelf and the pieces rest for a
 * moment. There are never enough singles for 6 or more, so the child takes a rod: "five and more".
 *
 * Nobody speaks. Help after a pause or a mistake (core/help.js): the dots come back on the display,
 * and Piko's hand carries a rod to the machine and taps the button; then Piko fills the frame
 * himself (right only about half the time) and the hand points at the button; at the end the frame
 * fills itself right and the button blinks, or Piko offers another way.
 */
export class ChangeScene extends CloseUp {
  constructor() {
    super('Change');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.change = createChange(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    this.dotsShown = p.dots;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.drawShelf();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.pieces.some((x) => x.held);
  }

  // ---------- drawing ----------

  drawMachine() {
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 70, 30);
    this.add
      .image(m.x - 10, m.y - 10, 'change-machine')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    this.drawDisplay();
    this.cells = cells();
    // Rings for the cells of the ten-frame, and the lights for comparing.
    this.rings = this.cells.flat().map((c) => this.add.graphics({ x: c.x, y: c.y }).setDepth(Z.tube - 0.5));
    this.drawRings();
    this.button = this.add.image(AT.button.x, AT.button.y, 'door-button').setScale(0.5).setDepth(Z.slot);
    this.add
      .zone(AT.button.x, AT.button.y, AT.button.r * 2.5, AT.button.r * 2.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.tapButton());
  }

  /** The display: the digit, and the dots as a full row of five and the rest, while they are shown. */
  drawDisplay() {
    const p = this.task.params;
    const d = AT.display;
    const x = this.dotsShown ? d.x + 62 : d.x + d.width / 2;
    this.digit?.destroy();
    this.digit = this.add
      .text(x, d.y + d.height / 2 + 2, String(p.target), {
        fontFamily: FONT,
        fontSize: '62px',
        fontStyle: 'bold',
        color: '#12343b',
      })
      .setOrigin(0.5)
      .setDepth(Z.shown);
    this.dots?.forEach((x) => x.destroy());
    this.dots = [];
    if (!this.dotsShown) return;
    for (let i = 0; i < p.target; i++) {
      const row = Math.floor(i / 5);
      this.dots.push(
        this.add
          .image(d.x + 128 + (i % 5) * 34, d.y + 30 + row * 36, 'change-dot')
          .setDisplaySize(26, 26)
          .setDepth(Z.shown),
      );
    }
  }

  drawRings(light = -1) {
    this.rings.forEach((ring, i) => {
      ring.clear();
      if (i < light) {
        ring.fillStyle(0xffe45c, 0.6);
        ring.fillCircle(0, 0, BALL.one * IN + 6);
      }
      ring.lineStyle(3, 0x9db8c0, 1);
      ring.strokeCircle(0, 0, BALL.one * IN);
    });
  }

  drawShelf() {
    const p = this.task.params;
    const sh = AT.shelf;
    this.add
      .image(sh.x - sh.width / 2 - 10, sh.boards[0] - 4, 'change-shelf')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.basket - 1);
    const spots = shelfSpots(p.rods, p.ones);
    this.pieces = this.change.pieces.map((x) => {
      const home = x.kind === 'rod' ? spots.rods[Number(x.id.slice(1))] : spots.ones[Number(x.id.slice(1))];
      const img =
        x.kind === 'rod'
          ? this.makeRod(home)
          : this.add
              .image(home.x, home.y, 'door-ball')
              .setDisplaySize(BALL.one * 2, BALL.one * 2)
              .setDepth(Z.ball);
      Object.assign(img, { id: x.id, kind: x.kind, home });
      // A container's hit area starts at its top left corner.
      if (x.kind === 'rod')
        img.setInteractive({
          draggable: true,
          hitArea: new Phaser.Geom.Rectangle(-14, -18, ROD.width + 28, ROD.height + 36),
          hitAreaCallback: Phaser.Geom.Rectangle.Contains,
          useHandCursor: true,
        });
      else
        img.setInteractive({
          draggable: true,
          hitArea: new Phaser.Geom.Circle(img.width / 2, img.height / 2, GRAB / img.scaleX),
          hitAreaCallback: Phaser.Geom.Circle.Contains,
          useHandCursor: true,
        });
      return img;
    });
  }

  /** A rod is a container: the holder and five balls. On the shelf it is small, in the frame its balls sit on the cells. */
  makeRod(at) {
    const holder = this.add.image(0, 0, 'change-rod').setScale(0.5);
    const c = this.add.container(at.x, at.y, [holder]).setDepth(Z.ball).setSize(ROD.width, ROD.height);
    c.holder = holder;
    return c;
  }

  /** Where a piece sits now: in the frame at its cell, or at home on the shelf. */
  placeOf(piece) {
    const place = trayPlaces(this.change)[piece.id];
    if (!place) return { ...piece.home, scale: 1 };
    const row = this.cells[place.row];
    if (piece.kind === 'rod') return { x: row[2].x, y: row[2].y, scale: TRAY };
    return { x: row[place.cell].x, y: row[place.cell].y, scale: IN };
  }

  /** Every piece moves to where it belongs now. */
  settle(duration = 260) {
    return new Promise((resolve) => {
      let left = this.pieces.length;
      for (const piece of this.pieces) {
        const to = this.placeOf(piece);
        const inside = this.change.inside.includes(piece.id);
        piece.setDepth(inside ? Z.tube : Z.ball);
        const size =
          piece.kind === 'rod'
            ? { scaleX: to.scale, scaleY: to.scale }
            : { displayWidth: BALL.one * 2 * to.scale, displayHeight: BALL.one * 2 * to.scale };
        this.tweens.add({
          targets: piece,
          x: to.x,
          y: to.y,
          angle: 0,
          ...size,
          duration,
          ease: 'Quad.easeOut',
          onComplete: () => --left === 0 && resolve(),
        });
      }
    });
  }

  // ---------- the question shows itself ----------

  /** The display, the shelf, the frame and the button light up; an arrow stays at the slot. */
  intro() {
    const d = AT.display;
    const t = AT.tray;
    director.play([
      this.wait(450),
      ...this.lightUp([
        [d.x + d.width / 2, d.y + d.height / 2, 110],
        [AT.shelf.x, AT.shelf.boards[0] - 30, 140],
        [t.x + t.width / 2, t.y + t.height / 2, 130],
        [AT.button.x, AT.button.y, 60],
      ]),
      () => {
        if (this.guide) this.arrowAtSlot();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtSlot();
  }

  arrowAtSlot() {
    this.arrow = this.add
      .image(AT.slot.x - AT.slot.width / 2 - 30, AT.slot.y, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setScale(0.5)
      .setDepth(Z.sign);
    this.tweens.add({
      targets: this.arrow,
      x: this.arrow.x + 14,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ---------- the child's hands ----------

  pickUp(piece) {
    if (this.busy || this.resting || this.change.open) return;
    piece.held = true;
    piece.from = { x: piece.x, y: piece.y };
    this.help.activity();
    piece.setDepth(Z.drag);
    this.tweens.killTweensOf(piece);
    sfx.tap();
  }

  letGo(piece, pointer) {
    if (!piece.held) return;
    piece.held = false;
    this.help.activity();
    const inside = this.change.inside.includes(piece.id);
    // A tap is measured at the finger: a scaled rod in the frame can jump a little under it.
    const tapped = pointer
      ? Math.hypot(pointer.upX - pointer.downX, pointer.upY - pointer.downY) < TAP
      : Math.hypot(piece.x - piece.from.x, piece.y - piece.from.y) < TAP;
    if (this.busy || this.resting) return this.settle();
    this.clearSigns();
    // A piece in the frame that is tapped or dragged off the machine comes out again.
    if (inside) {
      if (tapped || !catches(piece.x, piece.y)) {
        takeOut(this.change, piece.id);
        sfx.pop();
      }
      return this.settle();
    }
    if (!tapped && !catches(piece.x, piece.y)) return this.settle();
    const answer = putIn(this.change, piece.id);
    if (answer?.result === 'full') {
      sfx.boing();
      this.tweens.add({ targets: piece, y: piece.y - 40, duration: 160, yoyo: true, onComplete: () => this.settle() });
      return;
    }
    sfx.pop();
    this.settle();
  }

  // ---------- the button ----------

  tapButton() {
    if (this.busy || this.resting || this.holding()) return;
    this.busy = true;
    this.clearSigns();
    this.help.activity();
    const answer = press(this.change);
    const push = this.together({ targets: this.button, y: AT.button.y + 5, scale: 0.47, duration: 90, yoyo: true });
    if (answer.open) {
      this.result = this.round.solve();
      director.play([push, this.lightCells(answer.amount), this.wait(300), ...this.openAndSlide()]);
      return;
    }
    this.round.mistake();
    director.play([
      push,
      this.compare(answer),
      { name: 'all back', limit: 3000, run: () => this.settle(320) },
      () => this.drawRings(),
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** The cells the display wants light up, as far as the frame is filled. */
  lightCells(n) {
    return {
      name: 'cells light up',
      limit: 2000,
      run: () => new Promise((resolve) => (this.drawRings(n), sfx.chime(), this.time.delayedCall(500, resolve))),
    };
  }

  /**
   * Not right: the cells the display wants light up. What lies beyond them wobbles; the lit cells
   * that are empty blink. The tray is already empty in the logic; the pieces still sit there.
   */
  compare(answer) {
    return {
      name: 'compare',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const target = this.task.params.target;
          this.drawRings(target);
          sfx.boing();
          const flat = this.cells.flat();
          const extra = this.pieces.filter(
            (x) =>
              x.kind === 'one' && flat.findIndex((c) => Math.abs(c.x - x.x) < 2 && Math.abs(c.y - x.y) < 2) >= target,
          );
          const rodsOver = this.pieces.filter(
            (x) => x.kind === 'rod' && x.y > AT.tray.y && Math.abs(x.y - flat[5].y) < 2 && target <= 5,
          );
          const missing = this.rings.slice(answer.amount, target);
          if (extra.length || rodsOver.length)
            this.tweens.add({
              targets: [...extra, ...rodsOver],
              angle: { from: -12, to: 12 },
              duration: 160,
              yoyo: true,
              repeat: 3,
              ease: 'Sine.easeInOut',
            });
          if (missing.length)
            this.tweens.add({ targets: missing, alpha: { from: 1, to: 0.2 }, duration: 220, yoyo: true, repeat: 3 });
          this.time.delayedCall(1500, () => (missing.forEach((r) => r.setAlpha(1)), resolve()));
        }),
    };
  }

  /** After a wrong amount the pieces are grey for a moment and cannot be taken. */
  rest() {
    const tint = (on) =>
      this.pieces.forEach((x) =>
        x.kind === 'rod'
          ? on
            ? x.holder.setTint(0xaab4b8)
            : x.holder.clearTint()
          : on
            ? x.setTint(0xaab4b8)
            : x.clearTint(),
      );
    return [
      () => {
        this.resting = true;
        tint(true);
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        tint(false);
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.button?.setScale(0.5);
  }

  /** The dots come back on the display. */
  showDots() {
    if (this.dotsShown) return;
    this.dotsShown = true;
    this.drawDisplay();
  }

  /** Level 1: the dots come back; Piko's hand carries a rod (or a ball) to the slot and taps the button. It shows the steps, never the amount. */
  showSteps() {
    const target = this.task.params.target;
    const piece =
      this.pieces.find(
        (x) => (target >= 5 ? x.kind === 'rod' : x.kind === 'one') && !this.change.inside.includes(x.id),
      ) ?? this.pieces[0];
    let hand;
    return [
      () => this.showDots(),
      () => {
        hand = this.hand(piece.x + 6, piece.y - 4);
      },
      this.together({ targets: {}, duration: 1 }),
      {
        name: 'hand shows the way',
        limit: 8000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=14', duration: 220, yoyo: true, repeat: 1 },
                { x: AT.slot.x + 6, y: AT.slot.y, duration: 900, ease: 'Sine.easeInOut' },
                { x: AT.button.x + 6, y: AT.button.y - 6, duration: 650, ease: 'Sine.easeInOut' },
                { y: '-=22', duration: 200, yoyo: true, repeat: 1 },
              ],
              onComplete: () => (hand.destroy(), resolve()),
            });
          }),
      },
    ];
  }

  /** Level 2: Piko fills the frame himself, right only about half the time; then the hand points at the button. The child checks and presses. */
  pikoTries() {
    const target = this.task.params.target;
    let guess = guessAmount(target, { max: 10 });
    let ids = piecesFor(this.change, guess);
    if (!ids) ids = piecesFor(this.change, (guess = target));
    return [
      () => this.showDots(),
      this.say('piko.myTry'),
      this.together({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      {
        name: 'piko fills the frame',
        limit: 6000,
        run: () => {
          this.change.inside = [];
          ids.forEach((id) => putIn(this.change, id));
          sfx.pop();
          return this.settle(420);
        },
      },
      () => this.pointAt(AT.button.x, AT.button.y - 30),
    ];
  }

  /** Level 3, only where there is no other way: the frame fills itself right and the button blinks. */
  rescue() {
    const ids = piecesFor(this.change, this.task.params.target);
    return [
      () => this.showDots(),
      {
        name: 'the frame fills itself',
        limit: 6000,
        run: () => {
          this.change.inside = [];
          ids.forEach((id) => putIn(this.change, id));
          return this.settle(420);
        },
      },
      () => {
        this.blink = this.tweens.add({
          targets: this.button,
          scale: { from: 0.5, to: 0.6 },
          duration: 360,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    ];
  }

  // ---------- right: the door opens, up the ladder and down the slide ----------

  openAndSlide() {
    return openDoorAndSlide(this, AT);
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'rod', 'one' (a piece of that kind still on the shelf), 'piece:<id>', 'slot', 'button', 'back'. */
  screenOf(what) {
    if (what === 'rod' || what === 'one') {
      const piece = this.pieces.find((x) => x.kind === what && !this.change.inside.includes(x.id));
      return piece ? this.onScreen({ x: piece.x, y: piece.y }) : null;
    }
    if (what.startsWith('piece:')) {
      const piece = this.pieces.find((x) => x.id === what.slice(6));
      return this.onScreen({ x: piece.x, y: piece.y });
    }
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }

  /** How many balls are in the frame now. */
  inFrame() {
    return amount(this.change);
  }
}
