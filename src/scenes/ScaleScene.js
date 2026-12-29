import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import {
  createScale,
  putIn,
  takeOut,
  tilt,
  nextStep,
  pikoPicks,
  rescuePlan,
  REST_MS,
} from '../obstacles/scale/logic.js';
import {
  AT,
  STAGE,
  WEIGHT,
  GRAB,
  BALL,
  SIDE,
  angleOf,
  panAt,
  shelfSpots,
  panSpots,
  ballSpots,
  overPan,
} from '../obstacles/scale/layout.js';
import { weightKey, MACHINE_TOP, PAN, WEIGHT_MIDDLE, WEIGHT_SIZE } from '../view/scaleart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const HALF = 0.5; // the pictures are drawn twice as fine as the stage
const HELD = 1.12;

/**
 * The close-up of the balance automat. A balance stands on a yellow machine: in its right pan lie
 * balls under a glass dome, and they stay there; its left pan, next to the shelf, is empty. Weights with a digit hang
 * on a high shelf over the child and Piko (on the beginners' level with their dots). The child
 * drags a weight onto the empty pan, and the balance shows at once what it weighs:
 *
 * Level: the balance lies still and straight, the window's pointer points at its mark, the door opens.
 * Too light, and there is room for another weight (levels 2 and 3): the balls stay down; no mistake.
 * Too heavy, or too light with the pan full: the balance tips with a boing, the weight slides back
 * to the shelf, and the weights are grey for a moment (they rest), so trying every weight does not
 * win. The child may take a weight out of the pan again.
 *
 * Nobody speaks. Help after a pause or a mistake (core/help.js) brings the dots back on the weights
 * (rule 27), and: Piko's hand carries the right weight to the pan; then Piko puts one in himself
 * (right only about half the time); at the end every step but the last is done and the last weight
 * blinks, or Piko offers another way.
 */
export class ScaleScene extends CloseUp {
  constructor() {
    super('Scale');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.bal = createScale(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    this.dots = p.dots;
    this.visiting = null; // a weight that lies in the pan only for a moment (it is too heavy)
    this.angle = angleOf(tilt(this.bal));
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawBalance();
    this.drawShelf();
    this.placeFigures();
    this.layout();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.weights.some((w) => w.held);
  }

  // ---------- drawing ----------

  drawBalance() {
    const p = this.task.params;
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 80, 30);
    this.add
      .image(m.x - 10, MACHINE_TOP, 'scale-machine')
      .setOrigin(0)
      .setScale(HALF)
      .setDepth(Z.machine);
    this.bubble = this.add.graphics().setDepth(Z.slot);
    this.beam = this.add
      .image(AT.pivot.x, AT.pivot.y, 'scale-beam')
      .setScale(HALF)
      .setDepth(Z.machine + 2);
    this.add
      .image(AT.pivot.x, AT.pivot.y, 'scale-cap')
      .setScale(HALF)
      .setDepth(Z.machine + 3);
    const panImage = () =>
      this.add
        .image(0, 0, 'scale-pan')
        .setOrigin(0.5, PAN.hook / (PAN.hook + AT.hang + AT.pan.depth + 8))
        .setScale(HALF)
        .setDepth(Z.tube);
    const lipImage = () =>
      this.add
        .image(0, 0, 'scale-lip')
        .setOrigin(0.5, 3 / (AT.pan.depth + 8))
        .setScale(HALF)
        .setDepth(Z.basket);
    this.pans = { balls: panImage(), weights: panImage() };
    this.lips = { balls: lipImage(), weights: lipImage() };
    this.dome = this.add
      .image(0, 0, 'scale-dome')
      .setOrigin(0.5, 1)
      .setScale(HALF)
      .setDepth(Z.basket + 1);
    this.balls = ballSpots(p.target).map((at) =>
      Object.assign(
        this.add
          .image(0, 0, 'door-ball')
          .setDisplaySize(BALL * 2.2, BALL * 2.2)
          .setDepth(Z.ball),
        { at },
      ),
    );
  }

  drawShelf() {
    const p = this.task.params;
    const sh = AT.shelf;
    const g = this.add.graphics().setDepth(Z.basket - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(sh.x, STAGE.ground + 4, sh.width + 40, 26);
    this.add
      .image(sh.x - sh.width / 2 - 10, sh.boards[0] - 4, 'scale-shelf')
      .setOrigin(0)
      .setScale(HALF)
      .setDepth(Z.basket - 0.5);
    this.spots = shelfSpots(p.weights.length);
    this.weights = p.weights.map((x, i) => {
      const img = this.add
        .image(this.spots[i].x, this.spots[i].y, weightKey(x.n, this.dots))
        .setOrigin(0.5, WEIGHT_MIDDLE / WEIGHT_SIZE.height)
        .setScale(HALF)
        .setDepth(Z.ball);
      Object.assign(img, { id: x.id, n: x.n, spot: i });
      // A finger takes the weight anywhere within GRAB of its middle.
      img.setInteractive({
        draggable: true,
        hitArea: new Phaser.Geom.Circle(img.width / 2, WEIGHT_MIDDLE / HALF, GRAB / HALF),
        hitAreaCallback: Phaser.Geom.Circle.Contains,
        useHandCursor: true,
      });
      return img;
    });
  }

  weightOf(id) {
    return this.weights.find((w) => w.id === id);
  }

  /** The weights in their pan, also one that lies there only for a moment. */
  inPan() {
    return [...this.bal.pan, ...(this.visiting === null ? [] : [this.visiting])];
  }

  /** Puts the beam, the pans and everything in them where they are for the angle now. */
  layout() {
    this.beam.setAngle(this.angle);
    const balls = panAt(SIDE.balls, this.angle);
    const pan = panAt(SIDE.weights, this.angle);
    this.pans.balls.setPosition(balls.x, balls.y);
    this.pans.weights.setPosition(pan.x, pan.y);
    this.lips.balls.setPosition(balls.x, balls.rim);
    this.lips.weights.setPosition(pan.x, pan.rim);
    this.dome.setPosition(balls.x, balls.rim + 4);
    for (const b of this.balls) b.setPosition(balls.x + b.at.dx, balls.y + b.at.dy);
    const ids = this.inPan();
    const spots = panSpots(ids.length);
    ids.forEach((id, k) => {
      const w = this.weightOf(id);
      if (!w.held && !w.flying) w.setPosition(pan.x + spots[k].dx, pan.y + spots[k].dy);
    });
    // The window: its pointer points at the mark when the balance is level, and is yellow then.
    const lv = AT.level;
    const x = lv.x + (this.angle / 14) * (lv.width / 2 - 22);
    this.bubble.clear();
    this.bubble.fillStyle(this.angle === 0 ? 0xffd84d : 0xec4a3c, 1);
    // A triangle whose tip points down at the mark in the middle.
    this.bubble.fillTriangle(x - 14, lv.y - 13, x + 14, lv.y - 13, x, lv.y + 7);
    this.bubble.lineStyle(3, 0x12343b, 1);
    this.bubble.strokeTriangle(x - 14, lv.y - 13, x + 14, lv.y - 13, x, lv.y + 7);
  }

  /** The balance swings to `to` degrees. */
  swing(to, duration = 520) {
    return new Promise((resolve) => {
      this.tweens.killTweensOf(this.swinger ?? {});
      this.swinger = { a: this.angle };
      if (to === this.angle) return resolve();
      this.tweens.add({
        targets: this.swinger,
        a: to,
        duration,
        ease: 'Back.easeOut',
        onUpdate: () => ((this.angle = this.swinger.a), this.layout()),
        onComplete: () => ((this.angle = to), this.layout(), resolve()),
      });
    });
  }

  /** Swings to how the pan is loaded now. */
  settle() {
    return this.swing(angleOf(tilt(this.bal)));
  }

  /** The weights show their dots again (help, rule 27). */
  showDots() {
    if (this.dots) return;
    this.dots = true;
    for (const w of this.weights) w.setTexture(weightKey(w.n, true));
  }

  // ---------- the question shows itself ----------

  /** The balls' pan, the shelf and the empty pan light up; an arrow stays over the empty pan. */
  intro() {
    const balls = panAt(SIDE.balls, this.angle);
    const pan = panAt(SIDE.weights, this.angle);
    const lights = [
      [balls.x, balls.rim - 30, 90],
      ...AT.shelf.boards.map((y) => [AT.shelf.x, y - 44, 120]),
      [pan.x, pan.rim - 20, 90],
    ];
    director.play([
      this.wait(450),
      ...this.lightUp(lights),
      () => {
        if (this.guide) this.arrowAtPan();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtPan();
  }

  arrowAtPan() {
    const pan = panAt(SIDE.weights, this.angle);
    this.arrow = this.add
      .image(pan.x, pan.rim - 130, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setAngle(90)
      .setScale(HALF)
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

  pickUp(w) {
    if (this.busy || this.resting) return;
    w.wasIn = this.bal.pan.includes(w.id);
    if (w.wasIn) {
      // Out of the pan again: the balance lifts at once. No mistake.
      takeOut(this.bal, w.id);
      this.settle();
    }
    w.held = true;
    this.help.activity();
    w.setDepth(Z.drag);
    this.tweens.killTweensOf(w);
    w.setScale(HALF * HELD);
    sfx.tap();
  }

  /** A tapped weight flies into the pan, and out of the pan back to the shelf. */
  tapSpots(w) {
    if (w.wasIn) return [{ ...this.spots[w.spot], r: 50 }];
    const pan = panAt(SIDE.weights, this.angle);
    return [{ x: pan.x, y: pan.rim - 30, r: 60 }];
  }

  letGo(w) {
    if (!w.held) return;
    w.held = false;
    this.help.activity();
    if (this.busy || this.resting || !overPan(w.x, w.y)) return this.backToShelf(w);
    this.drop(w, { byChild: true });
  }

  backToShelf(w, delay = 0) {
    const s = this.spots[w.spot];
    w.flying = true;
    return new Promise((resolve) =>
      this.tweens.add({
        targets: w,
        x: s.x,
        y: s.y,
        scale: HALF,
        delay,
        duration: 320,
        ease: 'Quad.easeOut',
        onComplete: () => {
          w.flying = false;
          w.setDepth(Z.ball);
          resolve();
        },
      }),
    );
  }

  /** The weight flies to its place in its pan. */
  intoPan(w) {
    const pan = panAt(SIDE.weights, this.angle);
    const ids = this.inPan();
    const spot = panSpots(ids.length)[ids.indexOf(w.id)];
    w.flying = true;
    w.setDepth(Z.ball);
    return new Promise((resolve) =>
      this.tweens.add({
        targets: w,
        x: pan.x + spot.dx,
        y: pan.y + spot.dy,
        scale: HALF * WEIGHT.inPan,
        duration: 240,
        ease: 'Quad.easeOut',
        onComplete: () => {
          w.flying = false;
          sfx.pop();
          resolve();
        },
      }),
    );
  }

  /** The child lets a weight go over the pan. */
  drop(w, { byChild }) {
    this.clearSigns();
    this.busy = true;
    return director.play([...this.dropSteps(w, { byChild }), () => (this.busy = false)]);
  }

  /**
   * The steps of a weight going into its pan; the balance is weighed at once. The child's
   * wrong weight is a mistake; a helper's is not. A helper plays these steps inside its own.
   */
  dropSteps(w, { byChild }) {
    const answer = putIn(this.bal, w.id, { byChild });
    if (answer.result === 'none') return [{ name: 'back', limit: 3000, run: () => this.backToShelf(w) }];
    if (answer.result === 'level' || answer.result === 'more') {
      const open = answer.result === 'level';
      return [
        { name: 'into the pan', limit: 3000, run: () => this.intoPan(w) },
        { name: 'the balance swings', limit: 3000, run: () => this.settle() },
        ...(open
          ? [
              () => w.disableInteractive(),
              this.wait(250),
              () => (this.result = this.round.solve()),
              ...this.openAndSlide(),
            ]
          : []),
      ];
    }
    // Too heavy, or too light with the pan full: it tips, and the weight slides back.
    if (byChild) this.round.mistake();
    return [
      () => (this.visiting = w.id),
      { name: 'into the pan', limit: 3000, run: () => this.intoPan(w) },
      {
        name: 'the balance tips',
        limit: 3000,
        run: () => {
          sfx.boing();
          return this.swing(angleOf(answer.diff), 380);
        },
      },
      this.wait(650),
      () => (this.visiting = null),
      { name: 'back', limit: 3000, run: () => Promise.all([this.backToShelf(w), this.settle()]) },
      ...(byChild ? [...this.rest(), () => this.help.mistake()] : []),
    ];
  }

  /** A helper takes a weight out of the pan; it goes back to the shelf. The state changes now, the picture in the step. */
  takeBackSteps(w) {
    takeOut(this.bal, w.id);
    return [{ name: 'goes out', limit: 6000, run: () => Promise.all([this.backToShelf(w), this.settle()]) }];
  }

  /** After a wrong weight the weights on the shelf are grey for a moment and cannot be taken. */
  rest() {
    const waiting = () => this.weights.filter((w) => !this.bal.pan.includes(w.id));
    return [
      () => {
        this.resting = true;
        waiting().forEach((w) => w.setTint(0xaab4b8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        waiting().forEach((w) => w.clearTint());
      },
    ];
  }

  // ---------- help, one level at a time ----------

  giveHelp(level) {
    this.showDots();
    super.giveHelp(level);
  }

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
  }

  /** Level 1: Piko's hand carries the right weight to the pan, as a shadow (or a weight without a partner back to the shelf). */
  showSteps() {
    const step = nextStep(this.bal);
    if (!step) return [];
    const out = step.out !== undefined;
    const w = this.weightOf(out ? step.out : step.put);
    const pan = panAt(SIDE.weights, this.angle);
    const to = out ? this.spots[w.spot] : { x: pan.x, y: pan.rim - 40 };
    return [
      {
        name: 'hand shows where',
        limit: 10000,
        run: () =>
          new Promise((resolve) => {
            const hand = this.hand(w.x + 6, w.y - 4);
            const ghost = this.add
              .image(w.x, w.y, w.texture.key)
              .setOrigin(w.originX, w.originY)
              .setScale(w.scale)
              .setAlpha(0.6)
              .setDepth(Z.drag);
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=14', duration: 220, yoyo: true, repeat: 1 },
                {
                  x: to.x + 6,
                  y: to.y - 4,
                  duration: 1000,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => ghost.setPosition(hand.x - 6, hand.y + 4),
                },
                {
                  y: '+=0',
                  duration: 300,
                  onStart: () => this.tweens.add({ targets: ghost, alpha: 0, duration: 280 }),
                },
              ],
              onComplete: () => (hand.destroy(), ghost.destroy(), resolve()),
            });
          }),
      },
    ];
  }

  /** Level 2: Piko puts a weight in himself. He is right only about half the time; a wrong one tips and slides back. */
  pikoTries() {
    const pick = pikoPicks(this.bal);
    if (!pick) return [];
    const w = this.weightOf(pick.out ?? pick.put);
    return [
      this.say('piko.myTry'),
      this.together({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      ...(pick.out !== undefined ? this.takeBackSteps(w) : this.dropSteps(w, { byChild: false })),
      this.wait(300),
      () => !this.bal.open && this.pointAt(AT.shelf.x, AT.shelf.boards[1] - 70),
    ];
  }

  /** Level 3, only where there is no other way: every step but the last is done; the last weight blinks. */
  rescue() {
    const plan = rescuePlan(this.bal);
    return [
      ...plan.steps.flatMap((step) =>
        step.out !== undefined
          ? this.takeBackSteps(this.weightOf(step.out))
          : this.dropSteps(this.weightOf(step.put), { byChild: false }),
      ),
      () => {
        if (plan.last === null) return;
        const w = this.weightOf(plan.last);
        this.blink = this.tweens.add({
          targets: w,
          scale: { from: HALF, to: HALF * 1.18 },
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

  /** Where something is on the screen: 'weight:<id>', 'pan', 'back'. */
  screenOf(what) {
    if (what === 'back') return this.onScreen(this.back);
    if (what === 'pan') {
      const pan = panAt(SIDE.weights, this.angle);
      return this.onScreen({ x: pan.x, y: pan.rim - 30 });
    }
    const [kind, n] = what.split(':');
    if (kind === 'weight') return this.onScreen(this.weightOf(Number(n)));
    return null;
  }
}
