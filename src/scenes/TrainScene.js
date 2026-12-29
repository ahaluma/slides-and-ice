import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speakNumber, digits } from '../core/i18n.js';
import { guessChoice } from '../core/piko.js';
import { createTrain, load, REST_MS } from '../obstacles/train/logic.js';
import { AT, WAGON, PARCEL, trainSpots, wagonTop, wagonAt, parcelHome } from '../obstacles/train/layout.js';
import { drawHangingBoard } from '../view/hanging.js';
import { miniKey } from '../view/trainart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/**
 * The close-up of the parcel train. A train of equal wagons stands on its rails in front of the
 * door, its engine on one side. The board that hangs over the train shows which wagon the parcel goes into: a
 * little train with that wagon marked (level 1), or the engine with a number (digit and dots). The
 * parcel lies on a shelf beside the child; the child drags it into a wagon.
 *
 * Right: the parcel stays, the engine whistles and the train drives off; the door opens. Not right:
 * the wagon shakes the parcel off, the parcel goes back and rests for a moment.
 *
 * Nobody speaks. Help after a pause or a mistake (core/help.js): Piko's hand goes from the board to
 * the engine and then wagon by wagon along the train; then Piko counts the wagons from the engine
 * aloud and points at one (right only about half the time); at the end the wagons light up one by
 * one from the engine and the right one blinks, or Piko offers another way.
 */
export class TrainScene extends CloseUp {
  constructor() {
    super('Train');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.train = createTrain(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    this.spots = trainSpots(p.wagons, p.from);
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawBoard();
    this.drawTrain();
    this.drawParcel();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return !!this.parcel?.held;
  }

  // ---------- drawing ----------

  drawBoard() {
    const p = this.task.params;
    const b = AT.board;
    // The board hangs on two ropes from above, and the little shelf with the parcel on two short
    // ropes under it.
    const g = this.add.graphics().setDepth(Z.machine - 0.5);
    g.lineStyle(5, 0xb9783f, 1);
    for (const dx of [-b.width / 2 + 40, b.width / 2 - 40]) g.lineBetween(b.x + dx, -1500, b.x + dx, b.y + 10);
    const sh = AT.shelf;
    for (const dx of [-sh.width / 2 + 20, sh.width / 2 - 20])
      g.lineBetween(sh.x + dx, b.y + b.height - 10, sh.x + dx, sh.board + 4);
    this.add
      .image(b.x - b.width / 2, b.y, 'train-board')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    const mid = { x: b.x, y: b.y + b.height / 2 };
    if (p.display === 'train') {
      this.add
        .image(mid.x, mid.y, miniKey(p))
        .setScale(0.5 * 1.4)
        .setDepth(Z.shown);
      return;
    }
    // The engine on the side it is on, then the digit and its dots, counted from the engine.
    const left = p.from === 'left';
    const engine = this.add
      .image(left ? b.x - 124 : b.x + 124, mid.y, 'train-board-engine')
      .setScale(0.5 * 1.3)
      .setDepth(Z.shown);
    if (!left) engine.setFlipX(true);
    this.add
      .text(left ? b.x - 52 : b.x + 52, mid.y + 2, digits(p.place), {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#12343b',
      })
      .setOrigin(0.5)
      .setDepth(Z.shown);
    const step = 26;
    for (let i = 0; i < p.place; i++) {
      const x = left ? b.x - 6 + i * step : b.x + 6 - i * step;
      this.add.image(x, mid.y, 'train-dot').setDisplaySize(20, 20).setDepth(Z.shown);
    }
  }

  drawTrain() {
    const p = this.task.params;
    const r = AT.rails;
    this.add
      .image(r.from - 60, r.y - 8, 'train-rails')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.inside + 0.5);
    this.engine = this.add
      .image(this.spots.engine.x, r.y + 8, 'train-engine')
      .setOrigin(0.5, 1)
      .setScale(0.5)
      .setDepth(Z.machine);
    if (p.from === 'right') this.engine.setFlipX(true);
    this.wagons = this.spots.wagons.map((w) =>
      this.add
        .image(w.x, r.y + 8, 'train-wagon')
        .setOrigin(0.5, 1)
        .setScale(0.5)
        .setDepth(Z.machine),
    );
  }

  drawParcel() {
    drawHangingBoard(this, { x: AT.shelf.x, width: AT.shelf.width, top: AT.shelf.board }, Z.basket - 1, {
      ropes: false,
    });
    const home = parcelHome();
    this.parcel = this.add.image(home.x, home.y, 'train-parcel').setScale(0.5).setDepth(Z.ball);
    this.parcel.home = home;
    this.parcel.setInteractive({
      draggable: true,
      hitArea: new Phaser.Geom.Circle(this.parcel.width / 2, this.parcel.height / 2, PARCEL.grab * 2),
      hitAreaCallback: Phaser.Geom.Circle.Contains,
      useHandCursor: true,
    });
  }

  // ---------- the question shows itself ----------

  /** The board, the engine, the wagons and the parcel light up; an arrow points at the parcel. */
  intro() {
    const b = AT.board;
    director.play([
      this.wait(450),
      ...this.lightUp([
        [b.x, b.y + b.height / 2, 170],
        [this.spots.engine.x, AT.rails.y - 70, 90],
        [(this.spots.wagons[0].x + this.spots.wagons.at(-1).x) / 2, AT.rails.y - 50, 200],
        [this.parcel.x, this.parcel.y, 60],
      ]),
      () => {
        if (this.guide) this.arrowAtParcel();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtParcel();
  }

  arrowAtParcel() {
    this.arrow = this.add
      .image(this.parcel.x + 100, this.parcel.y - 6, 'door-arrow')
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

  pickUp(parcel) {
    if (this.busy || this.resting || this.train.open) return;
    parcel.held = true;
    this.help.activity();
    parcel.setDepth(Z.drag);
    this.tweens.killTweensOf(parcel);
    sfx.tap();
  }

  goHome(duration = 300) {
    return new Promise((resolve) => {
      this.parcel.setDepth(Z.ball);
      this.tweens.add({
        targets: this.parcel,
        x: this.parcel.home.x,
        y: this.parcel.home.y,
        angle: 0,
        duration,
        ease: 'Quad.easeOut',
        onComplete: resolve,
      });
    });
  }

  /** The wagon that would take the parcel glows. */
  aimOf(parcel) {
    const index = wagonAt(this.spots, parcel.x, parcel.y);
    return index < 0 ? null : { x: this.spots.wagons[index].x, y: wagonTop() + 20, r: WAGON.width / 2 + 8 };
  }

  /** The tapped parcel may go into every wagon. */
  tapSpots() {
    return this.spots.wagons.map((w) => ({ x: w.x, y: wagonTop() + 20, r: WAGON.width / 2 + 4 }));
  }

  letGo(parcel) {
    if (!parcel.held) return;
    parcel.held = false;
    this.help.activity();
    if (this.busy || this.resting) return this.goHome();
    this.clearSigns();
    const index = wagonAt(this.spots, parcel.x, parcel.y);
    if (index < 0) return this.goHome();
    this.busy = true;
    const wagon = this.wagons[index];
    const into = this.together({ targets: parcel, x: wagon.x, y: wagonTop() + 8, duration: 200, ease: 'Quad.easeOut' });
    const answer = load(this.train, index);
    if (answer.open) {
      this.result = this.round.solve();
      parcel.setDepth(Z.machine + 0.5);
      director.play([into, () => sfx.pop(), this.wait(250), this.driveOff(), ...this.openAndSlide()]);
      return;
    }
    this.round.mistake();
    director.play([
      into,
      {
        name: 'the wagon shakes',
        limit: 3000,
        run: () =>
          new Promise((resolve) => {
            sfx.boing();
            this.tweens.add({
              targets: wagon,
              angle: { from: -5, to: 5 },
              duration: 90,
              yoyo: true,
              repeat: 3,
              onComplete: () => (wagon.setAngle(0), resolve()),
            });
            this.tweens.add({ targets: parcel, y: parcel.y - 50, angle: 30, duration: 200, yoyo: true });
          }),
      },
      { name: 'parcel back', limit: 3000, run: () => this.goHome(380) },
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** The engine whistles and the whole train, with the parcel, drives off the way it faces. */
  driveOff() {
    return {
      name: 'the train drives off',
      limit: 8000,
      run: () =>
        new Promise((resolve) => {
          sfx.horn();
          const dx = this.task.params.from === 'left' ? -1700 : 1700;
          const all = [this.engine, ...this.wagons, this.parcel];
          this.tweens.add({
            targets: all,
            x: `+=${dx}`,
            duration: 2200,
            delay: 500,
            ease: 'Quad.easeIn',
            onComplete: resolve,
          });
        }),
    };
  }

  rest() {
    return [
      () => {
        this.resting = true;
        this.parcel.setTint(0xb8b2a8);
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        this.parcel.clearTint();
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.wagons?.forEach((w) => w.clearTint().setScale(0.5));
  }

  /** The wagons in order from the engine: the first behind it first. */
  fromEngine() {
    return this.task.params.from === 'left' ? this.wagons.slice() : this.wagons.slice().reverse();
  }

  /** Level 1: Piko's hand goes from the board to the engine and then wagon by wagon along the train. It shows how to count, never where to stop. */
  showSteps() {
    const b = AT.board;
    let hand;
    const glide = (x, y, duration) => this.together({ targets: () => hand, x, y, duration, ease: 'Sine.easeInOut' });
    return [
      () => {
        hand = this.hand(b.x, b.y + b.height / 2 + 20);
      },
      this.wait(300),
      glide(this.engine.x, AT.rails.y - 60, 800),
      ...this.fromEngine().map((w) => glide(w.x, AT.rails.y - 40, 420)),
      () => hand.destroy(),
    ];
  }

  /** Level 2: Piko counts the wagons from the engine aloud and points at one: right only about half the time. */
  pikoTries() {
    const p = this.task.params;
    const order = this.fromEngine();
    const pick = guessChoice(
      p.answer,
      this.wagons.map((_, i) => i).filter((i) => !this.train.tried.includes(i) || i === p.answer),
    );
    const upTo = order.indexOf(this.wagons[pick]) + 1;
    const counts = order.slice(0, upTo).map((w, k) => ({
      name: `piko counts ${k + 1}`,
      limit: 15000,
      run: () =>
        new Promise((resolve) => {
          w.setTint(0xfff2a8);
          speakNumber(k + 1, { onEnd: resolve });
        }),
    }));
    return [
      this.say('piko.myTry'),
      ...counts,
      () => (this.wagons.forEach((w) => w.clearTint()), this.pointAt(this.wagons[pick].x, AT.rails.y - 100)),
    ];
  }

  /** Level 3, only where there is no other way: the wagons light up one by one from the engine, and the right one blinks. */
  rescue() {
    const p = this.task.params;
    const order = this.fromEngine();
    const right = this.wagons[p.answer];
    return [
      ...order
        .slice(0, order.indexOf(right) + 1)
        .map((w) => this.together({ targets: w, scale: 0.56, duration: 200, yoyo: true, onStart: () => sfx.tap() })),
      () => {
        this.blink = this.tweens.add({
          targets: right,
          scale: { from: 0.5, to: 0.58 },
          duration: 360,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    ];
  }

  openAndSlide() {
    return openDoorAndSlide(this, AT);
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'parcel', 'wagon<i>' (from the left), 'right', 'wrong', 'back'. */
  screenOf(what) {
    const p = this.task.params;
    const wagon = (i) => this.onScreen({ x: this.spots.wagons[i].x, y: AT.rails.y - WAGON.height / 2 });
    if (what === 'parcel') return this.onScreen(this.parcel);
    if (what === 'right') return wagon(p.answer);
    if (what === 'wrong') return wagon(p.answer === 0 ? 1 : 0);
    if (what.startsWith('wagon')) return wagon(Number(what.slice(5)));
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }
}
