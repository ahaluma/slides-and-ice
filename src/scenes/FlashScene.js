import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import { createFlash, lookAgain, choose, rescueCup, REST_MS } from '../obstacles/flash/logic.js';
import { AT, CUP, cupSpots, catches, windowBalls, cupDots, compareRows } from '../obstacles/flash/layout.js';
import { cupKey, CUP_PICTURE } from '../view/flashart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const TAP = 14; // a cup moved less than this was tapped, not dragged
const IN_HOLDER = 0.42; // the cup is a little smaller in the machine's recess

/**
 * The close-up of the flash window. The window of the machine shows some red balls for a moment,
 * then its flap closes. Three cups stand on a high shelf beside it, each with an amount; the child
 * puts the cup with as many in (taps it, or drags it onto the machine). The eye on the machine
 * opens the window again, as often as the child wants.
 *
 * Right: the balls and the cup's dots pair up, the door opens, both climb up and slide down.
 * Not right: the window opens, balls and dots pair up one by one, what has no partner wobbles,
 * the cup goes back to the shelf and the cups rest for a moment (they are grey), so tapping one
 * cup after another does not win.
 *
 * Nobody speaks. What is right is decided by obstacles/flash/logic.js, where things stand by
 * obstacles/flash/layout.js. Help after a pause or a mistake (core/help.js): Piko's hand opens
 * the window with the eye and goes along the cups; then Piko opens the window and counts the
 * balls aloud, and it stays open; at the end the right cup blinks, or Piko offers another way.
 */
export class FlashScene extends CloseUp {
  constructor() {
    super('Flash');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.flash = createFlash(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.flapOpen = false;
    this.stayOpen = false; // after Piko counted, the window stays open
    this.resting = false;
    this.blink = null;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.drawCups();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.cups.some((c) => c.held);
  }

  // ---------- drawing ----------

  drawMachine() {
    const m = AT.machine;
    const w = AT.window;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, AT.holder.y + 38, m.width + 70, 28);
    this.add
      .image(m.x - 10, m.y - 60, 'flash-machine')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    this.spots = windowBalls(this.task.params.window.spots);
    this.balls = this.spots.map((s) =>
      this.add
        .image(s.x, s.y, 'door-ball')
        .setDisplaySize(s.r * 2, s.r * 2)
        .setDepth(Z.tube),
    );
    this.flap = this.add.image(w.x, w.y, 'flash-flap').setOrigin(0, 0).setScale(0.5).setDepth(Z.glass);
    this.eye = this.add.image(AT.eye.x, AT.eye.y, 'flash-eye').setScale(0.5).setDepth(Z.slot);
    this.add
      .zone(AT.eye.x, AT.eye.y, AT.eye.r * 3, AT.eye.r * 3)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.tapEye());
  }

  drawCups() {
    const b = AT.bench;
    this.add
      .image(b.x, b.top - 4, 'flash-bench')
      .setOrigin(0.5, 0)
      .setScale(0.5)
      .setDepth(Z.ball - 1);
    const p = this.task.params;
    this.cupAt = cupSpots(p.cups.amounts.length);
    this.cups = p.cups.amounts.map((n, i) => {
      const s = this.cupAt[i];
      const cup = this.add
        .image(s.x, s.y, cupKey(p.cups.look, n))
        .setOrigin(0.5, CUP_PICTURE.bottom / CUP_PICTURE.height)
        .setScale(0.5)
        .setDepth(Z.ball);
      cup.index = i;
      cup.amount = n;
      // The grip is bigger than the cup, for small fingers.
      cup.setInteractive({
        draggable: true,
        hitArea: new Phaser.Geom.Rectangle(-24, -24, cup.width + 48, cup.height + 48),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      return cup;
    });
  }

  // ---------- the window ----------

  openFlap() {
    return {
      name: 'flap opens',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          if (this.flapOpen) return resolve();
          this.flapOpen = true;
          sfx.pop();
          this.tweens.add({
            targets: this.flap,
            scaleY: 0.04,
            duration: 240,
            ease: 'Quad.easeOut',
            onComplete: resolve,
          });
        }),
    };
  }

  closeFlap() {
    return {
      name: 'flap closes',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          if (!this.flapOpen || this.stayOpen) return resolve();
          this.flapOpen = false;
          sfx.tap();
          this.tweens.add({
            targets: this.flap,
            scaleY: 0.5,
            duration: 260,
            ease: 'Bounce.easeOut',
            onComplete: resolve,
          });
        }),
    };
  }

  /** The window opens, the balls are there for a moment, and it closes again. */
  showBalls() {
    return [this.openFlap(), this.wait(this.task.params.showMs), this.closeFlap()];
  }

  tapEye() {
    if (this.busy || this.holding() || !lookAgain(this.flash)) return;
    this.busy = true;
    this.clearSigns();
    this.help.activity();
    sfx.tap();
    director.play([
      this.together({ targets: this.eye, scale: 0.44, duration: 90, yoyo: true }),
      ...this.showBalls(),
      () => (this.busy = false),
    ]);
  }

  // ---------- the question shows itself ----------

  /** The window lights up and shows its balls; then the eye and the cups light up, and an arrow stays over the cups. A child who masters the controls gets only the window. */
  intro() {
    const w = AT.window;
    director.play([
      this.wait(450),
      ...this.lightUp([[w.x + w.width / 2, w.y + w.height / 2, 110]]),
      ...this.showBalls(),
      ...this.lightUp([
        [AT.eye.x, AT.eye.y, 56],
        [AT.bench.x, AT.bench.top - CUP.height / 2, 240],
      ]),
      () => {
        if (this.guide) this.arrowAtCups();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtCups();
  }

  arrowAtCups() {
    // At the opening where the chosen one goes, never over one of the choices on the shelf: an arrow
    // over one of them would look like the answer (rule 26).
    this.arrow = this.add
      .image(AT.machine.x + 30, AT.holder.y - 80, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setScale(0.5)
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

  // ---------- the child's hands ----------

  pickUp(cup) {
    if (this.busy || this.resting) return;
    cup.held = true;
    this.help.activity();
    cup.setDepth(Z.drag);
    this.tweens.killTweensOf(cup);
    cup.setScale(0.56);
    sfx.tap();
  }

  /** A tap or a drop anywhere on the machine puts the cup in; anywhere else it goes back. */
  letGo(cup) {
    if (!cup.held) return;
    cup.held = false;
    const home = this.cupAt[cup.index];
    const tapped = Math.hypot(cup.x - home.x, cup.y - home.y) < TAP;
    this.help.activity();
    if (!this.busy && !this.resting && (tapped || catches(cup.x, cup.y))) this.putIn(cup);
    else this.backToBench(cup);
  }

  backToBench(cup, delay = 0) {
    const s = this.cupAt[cup.index];
    cup.setDepth(Z.ball);
    return new Promise((resolve) =>
      this.tweens.add({
        targets: cup,
        x: s.x,
        y: s.y,
        scale: 0.5,
        delay,
        duration: 300,
        ease: 'Quad.easeOut',
        onComplete: resolve,
      }),
    );
  }

  putIn(cup) {
    this.busy = true;
    this.clearSigns();
    const answer = choose(this.flash, cup.index);
    const into = {
      name: 'cup in',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          cup.setDepth(Z.compare - 1);
          this.tweens.add({
            targets: cup,
            x: AT.holder.x,
            y: AT.holder.y,
            scale: IN_HOLDER,
            duration: 360,
            ease: 'Quad.easeInOut',
            onComplete: () => (sfx.pop(), resolve()),
          });
        }),
    };
    if (answer.open) {
      this.result = this.round.solve();
      director.play([
        into,
        this.wait(150),
        this.openFlap(),
        ...this.pairUp(cup, answer, true),
        this.wait(300),
        ...this.openAndSlide(),
      ]);
      return;
    }
    this.round.mistake();
    director.play([
      into,
      this.wait(150),
      this.openFlap(),
      ...this.pairUp(cup, answer, false),
      this.closeFlap(),
      { name: 'cup back', limit: 3000, run: () => this.backToBench(cup) },
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** After a wrong cup the cups are grey for a moment and cannot be taken. */
  rest() {
    return [
      () => {
        this.resting = true;
        this.cups.forEach((c) => c.setTint(0xaab4b8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        this.cups.forEach((c) => c.clearTint());
      },
    ];
  }

  // ---------- ball for ball against the cup ----------

  /** The balls line up in the window, the cup's dots come out under them. Right: all have a partner. Not right: what has none wobbles, then all goes back. */
  pairUp(cup, answer, right) {
    const p = this.task.params;
    const rows = compareRows(p.target, answer.amount);
    const look = p.cups.look === 'fingers' ? 'row' : p.cups.look;
    const from =
      p.cups.look === 'fingers'
        ? cupDots('row', answer.amount).map(() => ({ x: 0, y: -CUP.height * 0.4 }))
        : cupDots(look, answer.amount);
    let dots = [];
    const steps = [
      {
        name: 'pair up',
        limit: 6000,
        run: () =>
          new Promise((resolve) => {
            this.balls.forEach((ball, i) => {
              const to = rows.balls[i];
              this.tweens.add({
                targets: ball,
                x: to.x,
                y: to.y,
                displayWidth: to.r * 2,
                displayHeight: to.r * 2,
                duration: 320,
                ease: 'Quad.easeOut',
              });
            });
            dots = from.map((d) =>
              this.add
                .image(cup.x + d.x * IN_HOLDER * 2, cup.y + d.y * IN_HOLDER * 2, 'flash-dot')
                .setDisplaySize(d.r * 4 * IN_HOLDER, d.r * 4 * IN_HOLDER)
                .setDepth(Z.compare),
            );
            dots.forEach((dot, i) => {
              const to = rows.dots[i];
              this.tweens.add({
                targets: dot,
                x: to.x,
                y: to.y,
                displayWidth: to.r * 2,
                displayHeight: to.r * 2,
                delay: 200 + i * 160,
                duration: 330,
                ease: 'Quad.easeOut',
                onStart: () => sfx.pop(),
                onComplete: i === dots.length - 1 ? resolve : undefined,
              });
            });
            if (!dots.length) this.time.delayedCall(400, resolve);
          }),
      },
    ];
    if (right) return [...steps, this.wait(500), () => dots.forEach((d) => d.destroy())];
    steps.push(this.wait(200), {
      name: 'wobble',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          const lonely = [...this.balls.slice(answer.matched), ...dots.slice(answer.matched)];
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
    steps.push(this.wait(600), {
      name: 'all back',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          dots.forEach((dot) =>
            this.tweens.add({
              targets: dot,
              x: cup.x,
              y: cup.y - CUP.height * 0.45,
              alpha: 0,
              duration: 300,
              onComplete: () => dot.destroy(),
            }),
          );
          this.balls.forEach((ball, i) => {
            const s = this.spots[i];
            this.tweens.add({
              targets: ball,
              x: s.x,
              y: s.y,
              displayWidth: s.r * 2,
              displayHeight: s.r * 2,
              duration: 320,
              ease: 'Quad.easeOut',
              onComplete: i === this.balls.length - 1 ? resolve : undefined,
            });
          });
        }),
    });
    return steps;
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.cups?.forEach((c) => !c.held && c.setScale(0.5));
  }

  /** Level 1: Piko's hand taps the eye (the window opens once more) and then goes along the cups. It shows the steps, never the cup. */
  showSteps() {
    let hand;
    const glide = (x, y, duration) => this.together({ targets: () => hand, x, y, duration, ease: 'Sine.easeInOut' });
    return [
      () => {
        hand = this.hand(AT.eye.x + 40, AT.eye.y + 80);
      },
      glide(AT.eye.x + 4, AT.eye.y + 6, 700),
      this.together({ targets: {}, duration: 1 }),
      () => {
        this.tweens.add({ targets: hand, y: '-=16', duration: 160, yoyo: true });
        this.flash.looks += 1;
      },
      ...this.showBalls(),
      ...this.cupAt.map((s) => glide(s.x + 4, s.y - CUP.height - 6, 520)),
      () => hand.destroy(),
    ];
  }

  /** Level 2: Piko opens the window and counts the balls aloud, one lights up with each number. The window stays open; the child picks the cup. */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      () => (this.stayOpen = false),
      this.openFlap(),
      () => (this.stayOpen = true),
      {
        name: 'piko counts',
        limit: 30000,
        run: async (signal) => {
          for (let i = 0; i < this.balls.length && !signal.aborted; i++) {
            const ball = this.balls[i];
            this.tweens.add({ targets: this.piko.body, y: '-=30', duration: 150, yoyo: true, ease: 'Quad.easeOut' });
            this.tweens.add({ targets: ball, scale: '*=1.35', duration: 200, yoyo: true });
            await new Promise((resolve) => speakNumber(i + 1, { onEnd: resolve }));
          }
        },
      },
      () => this.arrowAtCups(),
    ];
  }

  /** Level 3, only where there is no other way: the window opens and stays open, the right cup blinks. */
  rescue() {
    const cup = this.cups[rescueCup(this.flash)];
    return [
      () => (this.stayOpen = false),
      this.openFlap(),
      () => {
        this.stayOpen = true;
        this.blink = this.tweens.add({
          targets: cup,
          scale: { from: 0.5, to: 0.58 },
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

  /** Where something is on the screen, in page pixels: 'cup0'..'cup2', 'right' (the right cup), 'wrong' (a wrong cup), 'eye', 'machine', 'back'. */
  screenOf(what) {
    const p = this.task.params;
    if (what === 'right') return this.onScreen(this.cupAt[p.answer]);
    if (what === 'wrong') return this.onScreen(this.cupAt[p.answer === 0 ? 1 : 0]);
    if (what.startsWith('cup')) return this.onScreen(this.cupAt[Number(what.slice(3))]);
    if (what === 'machine')
      return this.onScreen({ x: AT.machine.x + AT.machine.width / 2, y: AT.window.y + AT.window.height / 2 });
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }
}
