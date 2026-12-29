import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import { HELP } from '../core/help.js';
import { createDoor, throwIn, press, emptyOut, pikoThrows, rescueThrows } from '../obstacles/door/logic.js';
import {
  AT,
  STAGE,
  catches,
  basketSpots,
  tubeSpots,
  counterSpots,
  displayLayout,
  compareSpots,
  BASKET_BALL,
} from '../obstacles/door/layout.js';
import * as paint from '../view/paint.js';
import { Basket } from '../view/basket.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

/**
 * The close-up of the automatic door. The display shows how many balls the machine wants. The
 * child drags balls from the basket into the slot, as many as it thinks, and presses the button.
 * Right: the door opens, and both climb up and slide down. Not right: the balls lie down at the
 * balls of the display, so what is missing or left over shows, and fall back into the basket.
 *
 * Nobody speaks. A lamp of the counter goes on for every ball in the machine, in rows of five, so
 * the child can check what it threw in, also when the tube is covered. The scene only shows and moves things; what is right
 * is decided by obstacles/door/logic.js, where things stand by obstacles/door/layout.js.
 *
 * Help comes only after a pause or a mistake, one level at a time (core/help.js): Piko's hand
 * shows the steps, then Piko has a try and counts aloud, and at the end either the right amount
 * rolls in by itself or, where there is another way, Piko offers to take it.
 *
 * What every close-up shares (stage, figures, slide, help ladder) is in CloseUp.js.
 */
export class DoorScene extends CloseUp {
  constructor() {
    super('Door');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.door = createDoor(p);
    this.show = displayLayout(p);
    this.tube = tubeSpots(p.already + p.basket);
    this.glass = p.tube === 'glass';
    this.inside = []; // the balls in the machine, in the order they came
    this.wrong = 0; // wrong answers at this door
    this.reminded = false;
    this.blink = null;
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.drawDisplay();
    this.drawCounter();
    this.drawBasket();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.basket.holding();
  }

  // ---------- drawing ----------

  drawMachine() {
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 80, 30);
    // The cable from the machine to the door.
    g.lineStyle(8, 0x2d5b6b, 1);
    g.strokePoints(
      paint.curve(
        { x: m.x + m.width - 4, y: 560 },
        { x: m.x + m.width + 22, y: 592 },
        { x: 790, y: 540 },
        { x: AT.door.x - 70, y: 566 },
      ),
      false,
    );
    this.add
      .image(m.x - 10, m.y - 60, 'door-machine')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    const t = AT.tube;
    if (this.glass) this.add.image(t.x, t.y, 'door-tube-glass').setOrigin(0).setScale(0.5).setDepth(Z.glass);
    else
      this.add
        .image(t.x - 5, t.y - 5, 'door-tube-cover')
        .setOrigin(0)
        .setScale(0.5)
        .setDepth(Z.glass);
    this.add
      .image(AT.slot.x, AT.slot.y, 'door-funnel')
      .setOrigin(0.5, 16 / 60)
      .setScale(0.5)
      .setDepth(Z.slot);
    this.button = this.add.image(AT.button.x, AT.button.y, 'door-button').setScale(0.5).setDepth(Z.slot);
    this.add
      .zone(AT.button.x, AT.button.y, AT.button.r * 2.5, AT.button.r * 2.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pressButton());
    // Balls that are in the machine from the start (the task "complete the amount").
    for (let i = 0; i < this.door.start; i++) {
      const s = this.tube.spots[i];
      this.inside.push(this.ball(s.x, s.y, this.tube.r, Z.tube).setVisible(this.glass));
    }
  }

  drawDisplay() {
    const { digit, balls } = this.show;
    this.shown = balls.map((b) => this.ball(b.x, b.y, b.r, Z.shown));
    this.digit = this.add
      .text(digit.x, digit.y, digit.text, {
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        fontSize: `${digit.size}px`,
        fontStyle: 'bold',
        color: '#12343b',
      })
      .setOrigin(0.5)
      .setDepth(Z.shown);
    // Two digits are narrower, so "10" fits beside its amount.
    if (digit.text.length > 1) this.digit.setScale(0.72, 1);
  }

  /** The counter: a lamp is on for every ball in the machine, whether the tube shows them or not. */
  drawCounter() {
    const p = this.task.params;
    this.lamps = counterSpots(p.already + p.basket).map((s) =>
      this.add.image(s.x, s.y, 'door-count-off').setScale(0.5).setDepth(Z.slot),
    );
    this.setCount(this.door.start);
  }

  setCount(n) {
    if (n > this.counted) sfx.tap();
    this.counted = n;
    this.lamps.forEach((lamp, i) => lamp.setTexture(i < n ? 'door-count-on' : 'door-count-off'));
  }

  drawBasket() {
    const b = AT.basket;
    const g = this.add.graphics().setDepth(Z.ball - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(b.x, STAGE.ground + 4, 230, 28);
    g.fillStyle(0x9a6a36, 1);
    g.fillRoundedRect(b.x - 96, b.rim + 4, 192, 60, 12);
    this.basket = new Basket(this, {
      texture: 'door-ball',
      r: BASKET_BALL,
      spots: basketSpots(),
      depth: { ball: Z.ball, drag: Z.drag, fall: Z.compare },
      ground: STAGE.ground,
      rollFrom: AT.basket.x + 120,
    });
    this.free = this.basket.free; // the balls in the basket
    this.basket.fill(this.door.basket);
    this.add
      .image(b.x, b.rim - 4, 'door-basket')
      .setOrigin(0.5, 0)
      .setScale(0.56, 0.5)
      .setDepth(Z.basket);
  }

  ball(x, y, r, depth) {
    return this.add
      .image(x, y, 'door-ball')
      .setDisplaySize(r * 2, r * 2)
      .setDepth(depth);
  }

  // ---------- the question shows itself ----------

  /** The display, the basket, the slot and the button light up one after another; the arrow stays at the slot. A child who masters the controls gets neither. */
  intro() {
    const d = AT.display;
    const lights = [
      [d.x + d.width / 2, d.y + d.height / 2, 120],
      [AT.basket.x, AT.basket.rim - 30, 120],
      [AT.slot.x, AT.slot.y, 80],
      [AT.button.x, AT.button.y, 76],
    ];
    director.play([
      this.wait(450),
      ...this.lightUp(lights),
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
    this.arrow?.destroy();
    this.arrow = this.add
      .image(AT.slot.x - 54, AT.slot.y - 4, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setScale(0.5)
      .setDepth(Z.sign);
    this.tweens.add({
      targets: this.arrow,
      x: this.arrow.x - 16,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ---------- the child's hands ----------

  pickUp(ball) {
    if (this.busy || !this.basket.pickUp(ball)) return;
    this.help.activity();
  }

  /** A tapped ball flies to the slot. */
  tapSpots() {
    return [{ x: AT.slot.x, y: AT.slot.y - 20, r: 60 }];
  }

  /** Let go anywhere on the machine, the ball goes in through the slot; anywhere else it rolls back to its place. */
  letGo(ball) {
    if (!this.basket.letGo(ball)) return;
    const near = catches(ball.x, ball.y);
    this.help.activity();
    if (!this.busy && near && throwIn(this.door)) this.intoSlot(ball);
    else this.basket.home(ball);
  }

  /** The ball falls through the slot. In a glass tube it is seen lying on the others; a covered tube swallows it. */
  intoSlot(ball) {
    this.basket.take(ball);
    const place = this.tube.spots[this.inside.length];
    this.inside.push(ball);
    this.clearSigns();
    const size = this.tube.r * 2;
    ball.setDepth(Z.tube);
    this.tweens.add({
      targets: ball,
      x: AT.slot.x,
      y: AT.slot.y - 6,
      displayWidth: size,
      displayHeight: size,
      // A ball let go further down the machine flies up to the slot a little longer.
      duration: 130 + Math.min(220, Math.hypot(ball.x - AT.slot.x, ball.y - AT.slot.y) * 0.8),
      onComplete: () => {
        sfx.pop();
        this.setCount(this.inside.indexOf(ball) + 1);
        if (this.glass)
          this.tweens.add({ targets: ball, x: place.x, y: place.y, duration: 320, ease: 'Bounce.easeOut' });
        else
          this.tweens.add({
            targets: ball,
            y: AT.slot.y + 26,
            duration: 160,
            onComplete: () => ball.setVisible(false),
          });
      },
    });
  }

  // ---------- the button ----------

  pressButton() {
    if (this.busy) return;
    this.busy = true;
    this.clearSigns();
    this.basket.dropAll();
    const thrown = this.door.inside;
    const answer = press(this.door);
    const down = {
      name: 'button',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          sfx.tap();
          this.tweens.add({
            targets: this.button,
            y: AT.button.y + 5,
            scale: 0.47,
            duration: 90,
            yoyo: true,
            onComplete: resolve,
          });
        }),
    };
    if (answer.open) {
      this.result = this.round.solve();
      director.play([down, this.wait(250), ...this.openAndSlide()]);
    } else {
      this.round.mistake({ inside: thrown });
      this.wrong += 1;
      // Balls that were in the machine from the start are easy to forget. After the second
      // wrong answer Piko asks about them before he does anything else, and at once when the
      // child threw in the whole amount as if the machine were empty (the trap `total`).
      const total = this.round.active?.traps?.at(-1)?.id === 'total' && !this.remindedTotal;
      if (total) this.remindedTotal = true;
      const remind = this.door.start > 0 && (this.wrong === 2 || total);
      director.play([
        down,
        this.wait(250),
        ...this.compare(answer, thrown),
        ...(remind ? this.alreadyInside() : []),
        () => {
          this.busy = false;
          if (remind) this.help.activity();
          else this.help.mistake();
        },
      ]);
    }
  }

  // ---------- not right: ball for ball against the display ----------

  compare(answer, thrown) {
    const places = compareSpots(this.show.balls, thrown);
    const balls = this.inside.slice(0, thrown);
    const steps = [];
    // The balls leave the machine one after another and lie down at the balls of the display.
    steps.push({
      name: 'compare',
      limit: 4000 + thrown * 600,
      run: () =>
        new Promise((resolve) => {
          if (!thrown) return resolve();
          balls.forEach((ball, i) => {
            const to = places[i];
            if (!ball.visible) ball.setPosition(AT.slot.x, AT.slot.y).setVisible(true);
            ball.setDepth(Z.compare);
            this.tweens.add({
              targets: ball,
              x: to.x,
              y: to.y,
              displayWidth: to.r * 2,
              displayHeight: to.r * 2,
              delay: i * 190,
              duration: 330,
              ease: 'Quad.easeOut',
              onStart: () => sfx.pop(),
              onComplete: i === thrown - 1 ? resolve : undefined,
            });
          });
        }),
    });
    // What has no partner wobbles: balls of the display that are missing one, or balls left over.
    const lonely = [...this.shown.slice(answer.matched), ...balls.filter((ball, i) => places[i].extra)];
    steps.push(this.wait(200), {
      name: 'wobble',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          sfx.boing();
          this.tweens.add({
            targets: lonely,
            scale: '*=1.3',
            angle: { from: -14, to: 14 },
            duration: 170,
            yoyo: true,
            repeat: 3,
            ease: 'Sine.easeInOut',
            onComplete: () => (lonely.forEach((b) => b.setAngle(0)), resolve()),
          });
        }),
    });
    steps.push(this.wait(500), this.fallBack(answer, balls));
    return steps;
  }

  /** Everything the child threw in falls out and rolls back into the basket; the machine is as at the start. */
  fallBack(answer, balls) {
    return {
      name: 'fall back',
      limit: 6000 + balls.length * 300,
      run: () => new Promise((resolve) => this.rollBack(balls, resolve)),
    };
  }

  /** `balls` are all balls of the machine: the first ones belong to it and go back into the tube, the others roll into the basket. */
  rollBack(balls, resolve) {
    const stay = balls.slice(0, this.door.start);
    const back = balls.slice(this.door.start);
    this.inside = stay;
    this.setCount(stay.length);
    stay.forEach((ball, i) => {
      const s = this.tube.spots[i];
      ball.setDepth(Z.tube);
      this.tweens.add({
        targets: ball,
        x: s.x,
        y: s.y,
        displayWidth: this.tube.r * 2,
        displayHeight: this.tube.r * 2,
        duration: 300,
        onComplete: () => ball.setVisible(this.glass),
      });
    });
    if (!back.length) return this.time.delayedCall(stay.length ? 350 : 0, resolve);
    this.basket.rollIn(back, (ball) => ({ x: ball.x - 20 })).then(resolve);
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.button.setScale(0.5);
  }

  /** Level 1: Piko's hand carries a ball from the basket to the slot and then taps the button. It shows the steps, never the amount. */
  showSteps() {
    return [
      {
        name: 'hand shows the steps',
        limit: 12000,
        run: () =>
          new Promise((resolve) => {
            const from = this.basket.any() ?? { x: AT.basket.x, y: AT.basket.rim - 20 };
            const hand = this.hand(from.x + 6, from.y - 4);
            const ghost = this.ball(from.x, from.y, BASKET_BALL, Z.drag).setAlpha(0.6);
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=14', duration: 220, yoyo: true, repeat: 1 },
                {
                  x: AT.slot.x + 6,
                  y: AT.slot.y - 14,
                  duration: 950,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => ghost.setPosition(hand.x - 6, hand.y + 4),
                },
                {
                  y: '+=0',
                  duration: 250,
                  onStart: () =>
                    this.tweens.add({ targets: ghost, y: AT.slot.y + 10, scale: 0, alpha: 0, duration: 240 }),
                },
                { x: AT.button.x + 6, y: AT.button.y - 6, duration: 650, ease: 'Sine.easeInOut' },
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
    ];
  }

  /** Piko asks whether the balls that were in the machine from the start were counted too; they light up one by one. */
  alreadyInside() {
    const n = this.door.start;
    this.round.helped(HELP.HINT);
    this.reminded = true;
    const line = n === 1 ? 'piko.alreadyOne' : { key: 'piko.alreadyMany', params: { n: { key: `number.${n}` } } };
    return [this.say(line), ...this.inside.slice(0, n).map((ball) => this.light(ball.x, ball.y, 26))];
  }

  /** The machine gives back what the child threw in, so the helper starts where the child started. */
  giveBack() {
    return {
      name: 'give back',
      limit: 12000,
      run: () =>
        new Promise((resolve) => {
          if (!emptyOut(this.door)) return resolve();
          const balls = this.inside.slice();
          for (const ball of balls.slice(this.door.start)) ball.setPosition(AT.flap.x, AT.flap.y).setVisible(true);
          this.rollBack(balls, resolve);
        }),
    };
  }

  /** One ball flies from the basket into the slot by itself. */
  flyIn() {
    return new Promise((resolve) => {
      const ball = this.basket.any();
      if (!ball || !throwIn(this.door)) return resolve();
      ball.setDepth(Z.drag);
      this.tweens.add({
        targets: ball,
        x: AT.slot.x,
        y: AT.slot.y - 70,
        duration: 420,
        ease: 'Sine.easeOut',
        onComplete: () => {
          this.intoSlot(ball);
          this.time.delayedCall(420, resolve);
        },
      });
    });
  }

  /**
   * Level 2: Piko has a try. He throws balls in himself and counts aloud. He is right only about
   * every second time, so the child has to check; the child presses the button.
   */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      this.giveBack(),
      this.together({ targets: this.piko, x: AT.basket.x - 132, duration: 500, ease: 'Sine.easeInOut' }),
      {
        name: 'piko throws',
        limit: 60000,
        run: async (signal) => {
          const n = pikoThrows(this.door);
          for (let i = 1; i <= n && !signal.aborted; i++) {
            this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' });
            await Promise.all([this.flyIn(), new Promise((resolve) => speakNumber(i, { onEnd: resolve }))]);
          }
        },
      },
      // The hand comes from below, so it does not hide the lamps the child has to check now.
      () => {
        this.pointAt(AT.button.x, AT.button.y + 52);
        this.pointer.setAngle(180);
      },
    ];
  }

  /** Level 3, only where there is no other way: the right amount rolls in by itself and the button blinks. */
  rescue() {
    return [
      this.giveBack(),
      {
        name: 'rescue',
        limit: 30000,
        run: async (signal) => {
          const n = rescueThrows(this.door);
          for (let i = 0; i < n && !signal.aborted; i++) await this.flyIn();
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

  // ---------- steps for the director ----------

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'ball' (one in the basket), 'slot', 'button', 'back'. */
  screenOf(what) {
    return this.onScreen(what === 'ball' ? this.basket.any() : what === 'back' ? this.back : AT[what]);
  }
}
