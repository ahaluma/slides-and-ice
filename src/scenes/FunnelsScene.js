import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import { createFunnels, dropIn, press, emptyOut, pikoDrops, rescueDrops, total } from '../obstacles/funnels/logic.js';
import {
  AT,
  STAGE,
  BALL,
  BOX_BALL,
  boxSpots,
  boxPlace,
  tubeWay,
  catchSide,
  MOUTH,
  boardSpots,
  boardOf,
  displayLayout,
  rowDots,
  gridDots,
  compareSpots,
} from '../obstacles/funnels/layout.js';
import { Basket } from '../view/basket.js';
import { drawHangingBoard } from '../view/hanging.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const SIDES = ['left', 'right'];
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/**
 * The close-up of the two-funnel automat. The child drags blue balls from the board that hangs
 * over the machine down into the left or the right funnel; they roll through glass tubes into one shared box, the left ones from
 * the top left, the right ones from the bottom right, so both parts and the whole show at once.
 * Then it presses the button.
 *
 * - Put together: a sign beside each funnel shows how many it wants.
 * - Split: the display shows the whole; both funnels must get some; every split counts.
 * - After the board: the signs beside the funnels show the split to make; the child makes that one.
 *
 * Right: the door opens, both climb up and slide down. Not right: what is wrong wobbles (a sign
 * and its balls, an empty funnel, the board, or the balls against the display), and the balls
 * go back up onto the board. Nobody speaks, except one short line when a new split is wanted.
 *
 * Help after a pause or a mistake (core/help.js): Piko's hand carries a ball into each funnel and
 * taps the button; then Piko drops balls in himself and counts aloud (right only about half the
 * time); at the end a right split rolls in by itself, or Piko offers another way.
 */
export class FunnelsScene extends CloseUp {
  constructor() {
    super('Funnels');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.funnels = createFunnels(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.inside = { left: [], right: [] }; // the balls in the box, per funnel, in the order they came
    this.blink = null;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.drawQuestion();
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

  ball(x, y, r, depth) {
    return this.add
      .image(x, y, 'funnels-ball')
      .setDisplaySize(r * 2, r * 2)
      .setDepth(depth);
  }

  drawMachine() {
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 80, 30);
    this.add
      .image(m.x - 10, m.y - 10, 'funnels-machine')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    for (const s of boxSpots())
      this.add
        .image(s.x, s.y, 'funnels-place')
        .setScale(0.5)
        .setDepth(Z.tube - 0.5);
    this.add.image(AT.box.x, AT.box.y, 'funnels-glass').setOrigin(0).setScale(0.5).setDepth(Z.glass);
    this.funnelImages = {};
    for (const side of SIDES) {
      const f = AT.funnels[side];
      this.funnelImages[side] = this.add
        .image(f.x, f.y, 'door-funnel')
        .setOrigin(0.5, 16 / 60)
        .setScale(AT.funnelScale)
        .setDepth(Z.slot);
    }
    this.button = this.add.image(AT.button.x, AT.button.y, 'door-button').setScale(0.5).setDepth(Z.slot);
    this.add
      .zone(AT.button.x, AT.button.y, AT.button.r * 2.5, AT.button.r * 2.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pressButton());
  }

  /** What the machine wants: the whole on the display; the signs over the funnels (put together); the board of the split to make. */
  drawQuestion() {
    const p = this.task.params;
    this.show = displayLayout(p);
    this.shown = this.show.balls.map((b) => this.ball(b.x, b.y, b.r, Z.shown));
    this.digit = this.add
      .text(this.show.digit.x, this.show.digit.y, this.show.digit.text, {
        fontFamily: FONT,
        fontSize: `${this.show.digit.size}px`,
        fontStyle: 'bold',
        color: '#12343b',
      })
      .setOrigin(0.5)
      .setDepth(Z.shown);
    // Put together: the whole is what comes out. The display stays empty until the door opens.
    this.hiddenWhole = Boolean(p.parts);
    if (this.hiddenWhole) [this.digit, ...this.shown].forEach((o) => o.setAlpha(0));
    // Friends of five, level 3: only the digit. Its balls show up to lay the balls against, and when the door opens.
    this.hiddenBalls = Boolean(p.digitOnly) && !this.hiddenWhole;
    if (this.hiddenBalls) this.shown.forEach((o) => o.setAlpha(0));
    // Beside each funnel a sign: how many it wants (put together), or its part of the split to make
    // (after the board), the dots in rows of three.
    this.signs = {};
    const parts = p.parts ?? p.given;
    if (parts) {
      SIDES.forEach((side, i) => {
        const s = AT.signs[side];
        const board = this.add
          .image(s.x, s.y, 'funnels-sign')
          .setOrigin(0.5, 44 / 120)
          .setScale(0.5)
          .setDepth(Z.slot);
        const dots = p.parts
          ? rowDots(parts[i], s.x, s.y, parts[i] > 3 ? 24 : 36).map((d) =>
              this.ball(d.x, d.y, parts[i] > 3 ? 11 : 16, Z.slot + 0.5),
            )
          : gridDots(parts[i], s.x, s.y, 24).map((d) => this.ball(d.x, d.y, 10.5, Z.slot + 0.5));
        this.signs[side] = [board, ...dots];
      });
    }
    this.board = p.given ? SIDES.flatMap((side) => this.signs[side]) : null;
  }

  /** The board hangs on two ropes from above, as at the bridges; the balls lie on it. */
  drawBasket() {
    const { x, width, top } = boardOf();
    drawHangingBoard(this, { x, width, top }, Z.ball - 1);
    this.basket = new Basket(this, {
      texture: 'funnels-ball',
      r: BALL,
      spots: boardSpots(),
      depth: { ball: Z.ball, drag: Z.drag, fall: Z.compare },
      ground: STAGE.ground,
      rollFrom: AT.machine.x - 50,
      settle: false,
    });
    this.free = this.basket.free; // the balls on the board
    this.basket.fill(this.funnels.basket);
  }

  // ---------- the question shows itself ----------

  /** The display (or the signs), the basket, the two funnels and the button light up; the arrow stays at the funnels. */
  intro() {
    const p = this.task.params;
    const d = AT.display;
    const what = p.parts
      ? SIDES.map((side) => [AT.signs[side].x, AT.signs[side].y, 66])
      : [[d.x + d.width / 2, d.y + d.height / 2, 70]];
    const lights = [
      ...what,
      ...(p.given ? SIDES.map((side) => [AT.signs[side].x, AT.signs[side].y, 66]) : []),
      [AT.board.x, AT.board.top - 20, 130],
      ...SIDES.map((side) => [AT.funnels[side].x, AT.funnels[side].y, 80]),
      [AT.button.x, AT.button.y, 70],
    ];
    director.play([
      this.wait(450),
      ...this.lightUp(lights),
      () => {
        if (this.guide) this.arrowAtFunnels();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtFunnels();
  }

  arrowAtFunnels() {
    this.arrow = this.add
      .image(AT.funnels.left.x, AT.funnels.left.y - 24, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setAngle(90)
      .setScale(0.5)
      .setDepth(Z.sign);
    this.tweens.add({
      targets: this.arrow,
      y: this.arrow.y - 14,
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

  /** The funnel that would take the ball glows. */
  aimOf(ball) {
    const side = catchSide(ball.x, ball.y);
    return side ? { x: AT.funnels[side].x, y: AT.funnels[side].y, r: MOUTH } : null;
  }

  /** A tapped ball may go into either funnel. */
  tapSpots() {
    return ['left', 'right'].map((side) => ({ ...AT.funnels[side], r: MOUTH }));
  }

  /** Let go at a funnel (its mouth or the machine right under it), it goes in; anywhere else it goes back to the board. */
  letGo(ball) {
    if (!this.basket.letGo(ball)) return;
    const side = catchSide(ball.x, ball.y);
    this.help.activity();
    if (!this.busy && side && dropIn(this.funnels, side)) this.intoFunnel(ball, side);
    else this.basket.home(ball);
  }

  /** The ball falls into the funnel and rolls down its tube into its place in the box. */
  intoFunnel(ball, side) {
    this.basket.take(ball);
    this.clearSigns();
    const k = this.inside[side].length;
    this.inside[side].push(ball);
    ball.side = side;
    const way = tubeWay(side, boxPlace(side, k));
    const f = AT.funnels[side];
    ball.setDepth(Z.tube);
    this.tweens.chain({
      targets: ball,
      tweens: [
        {
          x: f.x,
          y: f.y - 6,
          displayWidth: BOX_BALL * 2,
          displayHeight: BOX_BALL * 2,
          duration: 130 + Math.min(220, Math.hypot(ball.x - f.x, ball.y - f.y) * 0.8),
          onComplete: () => sfx.pop(),
        },
        ...way.slice(1).map((p, i) => ({
          x: p.x,
          y: p.y,
          duration: i === way.length - 2 ? 300 : 160,
          ease: i === way.length - 2 ? 'Bounce.easeOut' : 'Linear',
        })),
      ],
    });
  }

  // ---------- the button ----------

  pressButton() {
    if (this.busy) return;
    this.busy = true;
    this.clearSigns();
    this.basket.dropAll();
    const balls = [...this.inside.left, ...this.inside.right];
    const sides = { left: this.inside.left.slice(), right: this.inside.right.slice() };
    const answer = press(this.funnels);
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
      const hidden = this.hiddenWhole ? [this.digit, ...this.shown] : this.hiddenBalls ? this.shown : [];
      const whole = hidden.length ? [this.together({ targets: hidden, alpha: 1, duration: 400 }), this.wait(700)] : [];
      director.play([down, this.wait(350), ...whole, ...this.openAndSlide()]);
      return;
    }
    this.round.mistake();
    director.play([
      down,
      this.wait(250),
      ...this.showWhatIsWrong(answer, balls, sides),
      this.wait(400),
      {
        name: 'fall back',
        limit: 6000 + balls.length * 300,
        run: () => new Promise((resolve) => this.rollBack(balls, resolve)),
      },
      ...(this.hiddenBalls && answer.reason === 'total'
        ? [this.together({ targets: this.shown, alpha: 0, duration: 400 })]
        : []),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** What is wrong wobbles: a sign and its balls, an empty funnel, the board, or the balls laid against the display. */
  showWhatIsWrong(answer, balls, sides) {
    const wobble = (targets) => ({
      name: 'wobble',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          sfx.boing();
          if (!targets.length) return resolve();
          this.tweens.add({
            targets,
            scale: '*=1.25',
            angle: { from: -12, to: 12 },
            duration: 170,
            yoyo: true,
            repeat: 3,
            ease: 'Sine.easeInOut',
            onComplete: () => (targets.forEach((t) => t.setAngle(0)), resolve()),
          });
        }),
    });
    if (answer.reason === 'parts')
      return [wobble(answer.sides.flatMap((side) => [...this.signs[side], ...sides[side]]))];
    if (answer.reason === 'empty') return [wobble(answer.sides.map((side) => this.funnelImages[side]))];
    if (answer.reason === 'board') return [wobble([...this.board, ...balls])];
    // The whole is not right: ball for ball against the display.
    const places = compareSpots(this.show.balls, balls.length);
    return [
      ...(this.hiddenBalls ? [this.together({ targets: this.shown, alpha: 1, duration: 400 }), this.wait(300)] : []),
      {
        name: 'compare',
        limit: 4000 + balls.length * 600,
        run: () =>
          new Promise((resolve) => {
            if (!balls.length) return resolve();
            balls.forEach((ball, i) => {
              const to = places[i];
              ball.setDepth(Z.compare);
              this.tweens.add({
                targets: ball,
                x: to.x,
                y: to.y,
                displayWidth: to.r * 2,
                displayHeight: to.r * 2,
                delay: i * 170,
                duration: 320,
                ease: 'Quad.easeOut',
                onStart: () => sfx.pop(),
                onComplete: i === balls.length - 1 ? resolve : undefined,
              });
            });
          }),
      },
      this.wait(200),
      wobble([...this.shown.slice(answer.matched), ...balls.filter((b, i) => places[i].extra)]),
    ];
  }

  /** The balls fall out at the flap, roll away and hop back onto the board; the box is empty again. */
  rollBack(balls, resolve) {
    this.inside = { left: [], right: [] };
    this.basket.rollIn(balls, { x: AT.flap.x - 40 }).then(resolve);
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.button.setScale(0.5);
  }

  /** Level 1: Piko's hand carries a ball into the left funnel, one into the right funnel, and taps the button. It shows the steps, never the amounts. */
  showSteps() {
    return [
      {
        name: 'hand shows the steps',
        limit: 16000,
        run: () =>
          new Promise((resolve) => {
            const from = this.basket.any() ?? boardSpots()[0];
            const hand = this.hand(from.x + 6, from.y - 4);
            const ghost = this.ball(from.x, from.y, BALL, Z.drag).setAlpha(0.6);
            const carry = (f) => [
              {
                x: from.x + 6,
                y: from.y - 4,
                duration: 500,
                ease: 'Sine.easeInOut',
                onStart: () => ghost.setAlpha(0.6).setScale(ghost.scaleX > 0 ? ghost.scaleX : 1),
              },
              {
                x: f.x + 6,
                y: f.y - 14,
                duration: 900,
                ease: 'Sine.easeInOut',
                onUpdate: () => ghost.setPosition(hand.x - 6, hand.y + 4),
              },
              {
                y: '+=0',
                duration: 250,
                onStart: () => this.tweens.add({ targets: ghost, y: f.y + 10, alpha: 0, duration: 240 }),
              },
            ];
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=14', duration: 220, yoyo: true, repeat: 1 },
                ...carry(AT.funnels.left),
                ...carry(AT.funnels.right),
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

  /** The machine gives back what the child dropped in, so the helper starts with an empty box. */
  giveBack() {
    return {
      name: 'give back',
      limit: 12000,
      run: () =>
        new Promise((resolve) => {
          const balls = [...this.inside.left, ...this.inside.right];
          if (!emptyOut(this.funnels)) return resolve();
          for (const ball of balls) ball.setPosition(AT.flap.x, AT.flap.y);
          this.rollBack(balls, resolve);
        }),
    };
  }

  /** One ball flies from the basket into a funnel by itself. */
  flyIn(side) {
    return new Promise((resolve) => {
      const ball = this.basket.any();
      if (!ball || !dropIn(this.funnels, side)) return resolve();
      ball.setDepth(Z.drag);
      const f = AT.funnels[side];
      this.tweens.add({
        targets: ball,
        x: f.x,
        y: f.y - 70,
        duration: 420,
        ease: 'Sine.easeOut',
        onComplete: () => (this.intoFunnel(ball, side), this.time.delayedCall(620, resolve)),
      });
    });
  }

  /** Level 2: Piko drops balls into both funnels himself and counts aloud. He is right only about half the time; the child checks and presses. */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      this.giveBack(),
      {
        name: 'piko drops',
        limit: 60000,
        run: async (signal) => {
          const n = pikoDrops(this.funnels);
          let count = 0;
          for (const side of SIDES) {
            for (let i = 0; i < n[side] && !signal.aborted; i++) {
              count += 1;
              this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' });
              await Promise.all([this.flyIn(side), new Promise((resolve) => speakNumber(count, { onEnd: resolve }))]);
            }
          }
        },
      },
      () => {
        this.pointAt(AT.button.x, AT.button.y + 52);
        this.pointer.setAngle(180);
      },
    ];
  }

  /** Level 3, only where there is no other way: a right split rolls in by itself and the button blinks. */
  rescue() {
    return [
      this.giveBack(),
      {
        name: 'rescue',
        limit: 30000,
        run: async (signal) => {
          const n = rescueDrops(this.funnels);
          for (const side of SIDES) for (let i = 0; i < n[side] && !signal.aborted; i++) await this.flyIn(side);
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

  openAndSlide() {
    return openDoorAndSlide(this, AT);
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen: 'ball' (one in the basket), 'left' / 'right' (a funnel), 'button', 'back'. */
  screenOf(what) {
    if (what === 'ball') return this.onScreen(this.basket.any());
    if (what === 'back') return this.onScreen(this.back);
    if (what === 'left' || what === 'right') return this.onScreen(AT.funnels[what]);
    return this.onScreen(AT[what]);
  }

  /** How many balls are in the box now (for the tests). */
  count() {
    return total(this.funnels);
  }
}
