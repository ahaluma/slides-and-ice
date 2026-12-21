import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { createBalls, wanted, turn, better, pikoChooses, rescueChooses } from '../obstacles/balls/logic.js';
import { AT, BALL, SMALL_BALL, MACHINE, placeLayout, machineLayout, globeSpots } from '../obstacles/balls/layout.js';
import { ballKey, ringKey, MACHINE_KEY, GLASS_KEY, TRAY_KEY } from '../view/ballsart.js';
import { FINE } from '../view/svg.js';
import { CloseUp, Z, CHILD, PIKO, SMALL } from './CloseUp.js';

const HALF = 1 / FINE; // the pictures are drawn twice as fine as their size
const IN_GLOBE = (HALF * SMALL_BALL) / BALL;

/**
 * The close-up of the ball bridge. Over the river lies a row of empty places, each with a dashed
 * ring in the colour of the ball that belongs there. Ball machines stand on a board above the
 * bridge, and through their glass globes the child sees which balls are inside. A tap on a
 * machine turns its crank, and a random ball rolls out: the wanted colour rolls into the next
 * place, any other into the tray on the near bank; a colour a place further on still wants goes
 * back into its globe, so the bridge can always be finished.
 *
 * What counts is the choice (obstacles/balls/logic.js): a machine with a smaller chance for the
 * wanted colour is a mistake, even when the colour comes; a wrong colour from the better machine
 * is bad luck and no mistake. Nobody speaks. Help comes after a pause or a mistake: the hand
 * shows the globes and the place (never which machine), then Piko turns a machine himself (the
 * better one only about every second time), and at the end the better machine gives the colour
 * by itself or, where there is another way, Piko offers to take it.
 */
export class BallsScene extends CloseUp {
  constructor() {
    super('Balls');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.balls = createBalls(p);
    this.lay = placeLayout(p.gaps.length);
    this.mach = machineLayout(p.machines.length);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.rings = [];
    this.globes = []; // per machine: the ball pictures inside, { color, image }
    this.inTray = 0;
    this.won = false;
    this.drawRiver(AT);
    this.drawSlide();
    this.drawRails(AT.left, AT.right, AT.deck);
    p.gaps.forEach((color, i) => {
      const s = this.lay.spots[i];
      this.rings.push(this.add.image(s.x, s.y, ringKey(p.colors[color])).setScale(HALF).setDepth(Z.leaf));
    });
    this.add.image(AT.tray.x, AT.tray.y, TRAY_KEY).setScale(HALF).setDepth(Z.basket);
    this.drawMachines();
    this.placeFigures();
    this.raiseCurtain();
    this.intro();
  }

  // ---------- drawing ----------

  /** The board on two ropes, and on it a machine for every globe, each a button to tap. */
  drawMachines() {
    const { width, shelf, machines } = this.mach;
    const x = AT.board.x;
    const g = this.add.graphics().setDepth(Z.inside);
    g.lineStyle(5, 0xb9783f, 1);
    g.lineBetween(x - width / 2 + 24, -1500, x - width / 2 + 24, shelf + 4);
    g.lineBetween(x + width / 2 - 24, -1500, x + width / 2 - 24, shelf + 4);
    g.fillStyle(0x000000, 0.12);
    g.fillRoundedRect(x - width / 2, shelf + 6, width, 20, 10);
    g.fillStyle(0xc98a4c, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 20, 10);
    g.fillStyle(0xe7b077, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 8, 4);
    const colors = this.task.params.colors;
    this.bodies = machines.map((m, i) => {
      const body = this.add
        .image(m.body.x + 10, m.body.y, MACHINE_KEY)
        .setScale(HALF)
        .setDepth(Z.machine);
      const balls = [];
      const content = Object.entries(this.balls.machines[i]).flatMap(([c, n]) => Array(n).fill(Number(c)));
      // Mixed, so the colours do not lie in layers.
      content.sort((a, b) => ((a * 7 + 3) % 5) - ((b * 7 + 3) % 5));
      globeSpots(content.length, m.globe).forEach((s, k) =>
        balls.push({
          color: content[k],
          image: this.add.image(s.x, s.y, ballKey(colors[content[k]])).setScale(IN_GLOBE).setDepth(Z.ball),
        }),
      );
      this.globes.push(balls);
      // The inside of the globe is light, so the colours of the balls stand out; the glass lies over them.
      g.fillStyle(0xf4fbff, 1);
      g.fillCircle(m.globe.x, m.globe.y, MACHINE.globe - 2);
      const glass = this.add
        .image(m.globe.x, m.globe.y, GLASS_KEY)
        .setScale(HALF)
        .setDepth(Z.glass + 10);
      for (const part of [body, glass])
        part.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.tapMachine(i));
      return body;
    });
  }

  // ---------- the question shows itself ----------

  /** The places light up, then the globes; the arrow stays over the next place. A child who masters the controls gets neither. */
  intro() {
    director.play([
      this.wait(450),
      ...this.lightUp([
        ...this.lay.spots.map((s) => [s.x, s.y, 50]),
        ...this.mach.machines.map((m) => [m.globe.x, m.globe.y, MACHINE.globe + 12]),
      ]),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }

  pointArrow() {
    this.arrow?.destroy();
    this.arrow = null;
    if (!this.guide || wanted(this.balls) === null) return;
    const s = this.lay.spots[this.balls.next];
    this.arrow = this.add
      .image(s.x, s.y - BALL - 46, 'door-arrow')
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

  tapMachine(i) {
    if (this.busy || this.won) return;
    this.help.activity();
    this.pointer?.destroy();
    this.pointer = null;
    const result = turn(this.balls, i);
    if (!result) return this.shake(i);
    this.busy = true;
    if (result.mistake) this.round.mistake();
    director.play([
      this.crank(i),
      this.rollOut(i, result),
      () => {
        if (result.whole) return this.finished();
        this.pointArrow();
        this.busy = false;
        if (result.mistake) this.help.mistake();
      },
    ]);
  }

  /** An empty machine only wobbles: nothing comes out, and that is no mistake. */
  shake(i) {
    sfx.boing();
    this.tweens.add({
      targets: this.bodies[i],
      angle: { from: -4, to: 4 },
      duration: 90,
      yoyo: true,
      repeat: 2,
      onComplete: () => this.bodies[i].setAngle(0),
    });
  }

  /** The machine turns its crank and jiggles. */
  crank(i) {
    return {
      name: 'crank',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          sfx.tap();
          for (const b of this.globes[i])
            this.tweens.add({ targets: b.image, y: b.image.y - 6, duration: 90, yoyo: true, repeat: 1 });
          this.tweens.add({
            targets: this.bodies[i],
            scaleY: HALF * 0.95,
            duration: 120,
            yoyo: true,
            repeat: 1,
            onComplete: resolve,
          });
        }),
    };
  }

  /** The ball comes out of the spout and rolls into the next place, or into the tray; a colour a place still wants goes back into its globe. */
  rollOut(i, { color, fits, back }) {
    if (!fits && back) return this.rollBack(i, color);
    return {
      name: 'ball rolls',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          const list = this.globes[i];
          const k = list.map((b) => b.color).lastIndexOf(color);
          const { image } = list.splice(k, 1)[0];
          const spout = this.mach.machines[i].spout;
          const to = fits ? this.lay.spots[this.balls.next - 1] : this.trayPlace();
          image.setDepth(Z.drag);
          this.tweens.chain({
            targets: image,
            tweens: [
              { x: spout.x, y: spout.y, duration: 180, ease: 'Quad.easeIn' },
              { scale: HALF * (fits ? 1 : 0.45), duration: 140 },
              { x: to.x, y: to.y, duration: 650, ease: 'Quad.easeIn' },
            ],
            onComplete: () => {
              if (fits) {
                this.rings[this.balls.next - 1]?.setVisible(false);
                image.setDepth(Z.ball);
                sfx.pop();
                this.tweens.add({ targets: image, y: to.y - 10, duration: 100, yoyo: true, onComplete: resolve });
              } else {
                image.setDepth(Z.basket + 1);
                sfx.boing();
                this.time.delayedCall(250, resolve);
              }
            },
          });
        }),
    };
  }

  /** The ball comes out of the spout, wobbles there, and goes back into its globe: no colour a place still wants is lost. */
  rollBack(i, color) {
    return {
      name: 'ball goes back',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          const list = this.globes[i];
          const k = list.map((b) => b.color).lastIndexOf(color);
          const { image } = list[k];
          const home = { x: image.x, y: image.y };
          const spout = this.mach.machines[i].spout;
          image.setDepth(Z.drag);
          this.tweens.chain({
            targets: image,
            tweens: [
              { x: spout.x, y: spout.y, duration: 180, ease: 'Quad.easeIn' },
              { scale: HALF, duration: 140, onComplete: () => sfx.boing() },
              { x: { from: spout.x - 8, to: spout.x + 8 }, duration: 90, yoyo: true, repeat: 2 },
              { x: home.x, y: home.y, scale: IN_GLOBE, duration: 450, ease: 'Quad.easeOut' },
            ],
            onComplete: () => {
              image.setDepth(Z.ball);
              this.time.delayedCall(150, resolve);
            },
          });
        }),
    };
  }

  /** Where the next ball lies in the tray: side by side, then on top. */
  trayPlace() {
    const n = this.inTray++;
    return { x: AT.tray.x - 27 + (n % 4) * 18, y: AT.tray.y - 6 - Math.floor(n / 4) * 14 };
  }

  finished() {
    this.won = true;
    this.busy = true;
    this.result = this.round.solve();
    director.play(this.crossAndSlide());
  }

  // ---------- help, one level at a time ----------

  /** Level 1: Piko's hand taps every globe, then the place that comes next. It never says which machine. */
  showSteps() {
    return [
      {
        name: 'hand shows the globes and the place',
        limit: 14000,
        run: () =>
          new Promise((resolve) => {
            if (wanted(this.balls) === null) return resolve();
            const s = this.lay.spots[this.balls.next];
            const first = this.mach.machines[0].globe;
            const hand = this.hand(first.x, first.y + 20);
            const tweens = [];
            for (const m of this.mach.machines)
              tweens.push(
                { x: m.globe.x + 6, y: m.globe.y + 20, duration: 600, ease: 'Sine.easeInOut' },
                { y: '-=20', duration: 180, yoyo: true, repeat: 1 },
              );
            tweens.push(
              { x: s.x + 6, y: s.y - 6, duration: 900, ease: 'Sine.easeInOut' },
              { y: '-=22', duration: 200, yoyo: true, repeat: 2 },
            );
            this.tweens.chain({ targets: hand, tweens, onComplete: () => (hand.destroy(), resolve()) });
          }),
      },
      () => this.pointArrow(),
    ];
  }

  /** A helper turns machine `i`: like the child, but a bad choice is not the child's mistake. */
  helperTurns(i, { force = false } = {}) {
    return {
      name: 'a helper turns a machine',
      limit: 12000,
      run: () => {
        if (i === null) return Promise.resolve();
        const result = turn(this.balls, i, { byHelper: true, force });
        if (!result) return Promise.resolve();
        const hand = this.hand(this.mach.machines[i].body.x, this.mach.machines[i].body.y + 10);
        return this.crank(i)
          .run()
          .then(() => (hand.destroy(), this.rollOut(i, result).run()))
          .then(() => {
            if (result.whole) this.finished();
            else this.pointArrow();
          });
      },
    };
  }

  /** Level 2: Piko has a try and turns a machine himself. He takes the better one only about every second time. */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      () => this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      { name: 'piko turns', limit: 14000, run: () => this.helperTurns(pikoChooses(this.balls)).run() },
    ];
  }

  /** Level 3, only where there is no other way: the better machine gives the wanted colour. */
  rescue() {
    return [
      { name: 'rescue', limit: 14000, run: () => this.helperTurns(rescueChooses(this.balls), { force: true }).run() },
    ];
  }

  otherWay() {
    return [...super.otherWay(), () => this.pointArrow()];
  }

  /** While the bridge is whole and both walk, nothing more is turned. */
  giveHelp(level) {
    if (this.won) return;
    super.giveHelp(level);
  }

  // ---------- the bridge is whole: across and down the slide ----------

  crossAndSlide() {
    const base = { x: AT.slide.x + this.use.climb.x, y: AT.slide.y + this.use.climb.base };
    return [
      () => {
        this.busy = true;
        this.clearSigns();
        this.back?.setVisible(false);
        this.helpButton?.setVisible(false);
        sfx.chime();
      },
      this.wait(350),
      this.move(this.child, { x: AT.right - 30, duration: 2300, bob: 14 }, this.piko, {
        x: AT.right - 150,
        delay: 260,
      }),
      {
        name: 'to the ladder',
        limit: 6000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.add({
              targets: this.child,
              x: base.x,
              y: base.y,
              scale: CHILD * SMALL,
              duration: 700,
              ease: 'Sine.easeInOut',
              onUpdate: () => this.stepSound(),
            });
            this.tweens.add({
              targets: this.piko,
              x: base.x - 30,
              y: base.y - 54 * PIKO * SMALL,
              scale: PIKO * SMALL,
              duration: 800,
              ease: 'Sine.easeInOut',
              onComplete: resolve,
            });
          }),
      },
      ...this.slideSteps(),
    ];
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'better' / 'worse' (a machine for the next place), 'gap', 'back'. */
  screenOf(what) {
    const best = better(this.balls);
    const at = (i) => (i === undefined || i < 0 ? null : this.mach.machines[i].body);
    if (what === 'better') return this.onScreen(at(best[0]));
    if (what === 'worse')
      return this.onScreen(
        at(
          this.mach.machines.findIndex(
            (m, i) => !best.includes(i) && Object.values(this.balls.machines[i]).some((n) => n > 0),
          ),
        ),
      );
    if (what === 'gap') return this.onScreen(wanted(this.balls) === null ? null : this.lay.spots[this.balls.next]);
    return this.onScreen(what === 'back' ? this.back : null);
  }
}
