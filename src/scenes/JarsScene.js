import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import { createJars, pour, rescuePair, used, REST_MS } from '../obstacles/jars/logic.js';
import {
  AT,
  BOWL,
  BALL,
  jars as jarLayout,
  jarSpot,
  bowlSpots,
  boardOf,
  jarAt,
  jarParts,
} from '../obstacles/jars/layout.js';
import { drawHangingBoard } from '../view/hanging.js';
import { machineKey, jarPicture, bowlPicture, bowlKey } from '../view/jarsart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const BOWL_SCALE = 0.5;
const HELD_SCALE = 0.56;
// The ball picture (door-ball) is a ball 88 pixels across at scale 1: this scale makes it `d` across.
const ballScale = (d) => d / 88;
const BALL_IN_JAR = ballScale(BALL.jar);
const BALL_IN_BOWL = ballScale(BALL.bowl);
const ROWS = { x: 46, y: 250, step: 36 }; // where the balls line up, one row per bowl, when there is no other way

/**
 * The close-up of the jar automat (more and fewer). Glass jars stand in the machine, from small to
 * large (two, or three with a middle one). Bowls of balls stand on a high shelf beside it; the
 * child drags each bowl onto a jar: the bowl with fewer balls into the small jar, the one with more
 * into the large jar.
 *
 * Right: the balls hop into the jar and stay, the empty bowl goes back and the jar's lamp goes on.
 * When every jar is full the door opens, both climb up and slide down.
 * Not right: the balls hop into the jar, the jar shakes and they jump back into their bowl, the
 * bowl goes back to the shelf and the bowls rest for a moment (they are grey).
 *
 * At the start nobody speaks. What is right is decided by obstacles/jars/logic.js, where things
 * stand by obstacles/jars/layout.js. Help after a pause or a mistake (core/help.js): Piko says that
 * more balls go into the big jar and his hand goes along the bowls and the jars; then Piko counts
 * the balls of every bowl aloud; at the end, where there is no other way, the balls of the bowls
 * line up in rows side by side (one to one), and the bowl for the first empty jar blinks.
 */
export class JarsScene extends CloseUp {
  constructor() {
    super('Jars');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.state = createJars(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    this.rings = [];
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.drawBowls();
    this.placeFigures();
    this.dragInput();
    this.input.on('drag', (pointer, thing) => thing.balls && this.follow(thing));
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.bowls.some((b) => b.held);
  }

  // ---------- drawing ----------

  drawMachine() {
    const p = this.task.params;
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, AT.jarFloor + 50, m.width + 70, 28);
    this.add
      .image(m.x - 10, m.y - 60, machineKey(p.jars.length))
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    this.jarAt = jarLayout(p.jars.length);
    this.jars = this.jarAt.map((j) => {
      const pic = jarPicture(j.size);
      const back = this.add
        .image(j.x, j.bottom, `jars-jar-${j.size}`)
        .setOrigin(0.5, pic.bottom / pic.height)
        .setScale(0.5)
        .setDepth(Z.tube - 1);
      const front = this.add
        .image(j.x, j.bottom, `jars-shine-${j.size}`)
        .setOrigin(0.5, pic.bottom / pic.height)
        .setScale(0.5)
        .setDepth(Z.glass);
      const lamp = this.add
        .image(j.x, j.top - 58, 'jars-lamp-off')
        .setScale(0.5)
        .setDepth(Z.slot);
      return { ...j, back, front, lamp, balls: [] };
    });
  }

  drawBowls() {
    const p = this.task.params;
    drawHangingBoard(this, boardOf(p.bowls.length), Z.ball - 1);
    this.bowlAt = bowlSpots(p.bowls.length);
    this.bowls = p.bowls.map((data, i) => {
      const s = this.bowlAt[i];
      const pic = bowlPicture(p.bowls.length);
      const bowl = this.add
        .image(s.x, s.y, bowlKey(p.bowls.length))
        .setOrigin(0.5, pic.bottom / pic.height)
        .setScale(BOWL_SCALE)
        .setDepth(Z.basket);
      bowl.index = i;
      bowl.amount = data.n;
      bowl.spots = data.balls;
      bowl.balls = data.balls.map((q) =>
        this.add
          .image(s.x + q.x, s.y + q.y, 'door-ball')
          .setScale(BALL_IN_BOWL)
          .setDepth(Z.basket + 1),
      );
      // The grip is bigger than the bowl, for small fingers.
      bowl.setInteractive({
        draggable: true,
        hitArea: new Phaser.Geom.Rectangle(-16, -40, bowl.width + 32, bowl.height + 50),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      return bowl;
    });
  }

  /** The balls of a bowl go where the bowl is, as big as the bowl is now. */
  follow(bowl) {
    const k = bowl.scale / BOWL_SCALE;
    bowl.balls.forEach((ball, i) =>
      ball.setPosition(bowl.x + bowl.spots[i].x * k, bowl.y + bowl.spots[i].y * k).setScale(BALL_IN_BOWL * k),
    );
  }

  /** A tween of a bowl that takes its balls along. */
  moveBowl(bowl, to, more = {}) {
    return new Promise((resolve) =>
      this.tweens.add({
        targets: bowl,
        ...to,
        duration: 320,
        ease: 'Quad.easeOut',
        ...more,
        onUpdate: () => this.follow(bowl),
        onComplete: () => (this.follow(bowl), resolve()),
      }),
    );
  }

  // ---------- the question shows itself ----------

  /** The jars light up, then the bowls, and an arrow stays over the bowls. A child who masters the controls sees none of it. */
  intro() {
    director.play([
      this.wait(450),
      ...this.lightUp(this.jarAt.map((j) => [j.x, j.bottom - j.height / 2, Math.max(54, j.height / 2 + 6)])),
      ...this.lightUp([[AT.board.x, AT.board.top - BOWL.height / 2, 230]]),
      () => {
        if (this.guide) this.arrowAtBowls();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtBowls();
  }

  arrowAtBowls() {
    // Down onto the middle of the machine, where the balls are poured, never over one of the bowls on
    // the shelf or over one jar: either would look like the answer (rule 26).
    this.arrow = this.add
      .image(AT.machine.x + AT.machine.width / 2, AT.machine.y - 6, 'door-arrow')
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

  pickUp(bowl) {
    if (!bowl.balls || this.busy || this.resting || used(this.state, bowl.index)) return;
    bowl.held = true;
    this.help.activity();
    this.clearSigns();
    bowl.setDepth(Z.drag);
    bowl.balls.forEach((b) => b.setDepth(Z.drag + 0.5));
    this.tweens.killTweensOf(bowl);
    bowl.setScale(HELD_SCALE);
    this.follow(bowl);
    sfx.tap();
  }

  /** The jar that would take the bowl glows. */
  aimOf(bowl) {
    const j = this.jarOf(bowl);
    if (j < 0 || this.state.filled[j] !== null) return null;
    const jar = this.jarAt[j];
    return { x: jar.x, y: (jar.top + jar.bottom) / 2, r: Math.max(jar.width, jar.height) / 2 + 14 };
  }

  /** The jar a held bowl would pour into now: the jar of the part of the machine it is over (layout.js). */
  jarOf(bowl) {
    return jarAt(bowl.x, bowl.y - BOWL.height / 2, this.jars.length);
  }

  /** A tapped bowl may be poured into every jar that is still empty. */
  tapSpots() {
    return this.jarAt
      .filter((_, j) => this.state.filled[j] === null)
      .map((jar) => {
        const y = (jar.top + jar.bottom) / 2;
        return { x: jar.x, y, r: jar.width / 2 + 14, to: { x: jar.x, y: y + BOWL.height / 2 } };
      });
  }

  /** Let go over the machine, the bowl is poured into the jar of that part; anywhere else it goes back to the board. */
  letGo(bowl) {
    if (!bowl.held) return;
    bowl.held = false;
    this.help.activity();
    const jar = this.jarOf(bowl);
    if (!this.busy && !this.resting && jar >= 0 && this.state.filled[jar] === null) this.pourInto(bowl, jar);
    else this.backToBoard(bowl);
  }

  backToBoard(bowl) {
    const s = this.bowlAt[bowl.index];
    bowl.setDepth(Z.basket);
    bowl.balls.forEach((b) => b.setDepth(Z.basket + 1));
    return this.moveBowl(bowl, { x: s.x, y: s.y, scale: BOWL_SCALE, angle: 0 });
  }

  pourInto(bowl, j) {
    this.busy = true;
    this.clearSigns();
    const jar = this.jars[j];
    const answer = pour(this.state, bowl.index, j);
    const over = {
      name: 'bowl over the jar',
      limit: 3000,
      run: () =>
        this.moveBowl(
          bowl,
          { x: jar.x - 30, y: jar.top - 30, scale: BOWL_SCALE, angle: 18 },
          { duration: 360, ease: 'Quad.easeInOut' },
        ),
    };
    if (answer.fits) {
      if (answer.open) this.result = this.round.solve();
      else this.round.answered();
      director.play([
        over,
        this.hopIn(bowl, jar),
        { name: 'bowl back', limit: 3000, run: () => this.backToBoard(bowl) },
        () => {
          bowl.setAlpha(0.55);
          bowl.disableInteractive();
          jar.lamp.setTexture('jars-lamp-on');
          sfx.pop();
        },
        ...(answer.open ? [this.wait(400), ...this.openAndSlide()] : [() => (this.busy = false)]),
      ]);
      return;
    }
    this.round.mistake({ bowl: bowl.index, jar: j });
    director.play([
      over,
      this.hopIn(bowl, jar),
      this.shake(jar),
      this.hopBack(bowl, jar),
      { name: 'bowl back', limit: 3000, run: () => this.backToBoard(bowl) },
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** The bowl's balls hop into the jar one by one, filling it row by row from the bottom; too many pile up over the rim. */
  hopIn(bowl, jar) {
    return {
      name: 'balls hop in',
      limit: 12000,
      run: () =>
        new Promise((resolve) => {
          const balls = bowl.balls;
          bowl.balls = [];
          jar.balls = balls;
          if (!balls.length) return resolve();
          balls.forEach((ball, k) => {
            const to = jarSpot(jar, k);
            ball.setDepth(Z.tube);
            this.tweens.chain({
              targets: ball,
              tweens: [
                {
                  x: jar.x,
                  y: jar.top - 14,
                  scale: BALL_IN_JAR,
                  delay: 80 + k * 170,
                  duration: 220,
                  ease: 'Quad.easeOut',
                  onStart: () => sfx.pop(),
                },
                { x: to.x, y: to.y, duration: 260, ease: 'Quad.easeIn' },
              ],
              onComplete: () => k === balls.length - 1 && resolve(),
            });
          });
        }),
    };
  }

  /** The jar shakes: it does not take these balls. */
  shake(jar) {
    return {
      name: 'jar shakes',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          sfx.boing();
          const parts = [jar.back, jar.front, ...jar.balls];
          parts.forEach((t) => (t.homeX = t.x));
          this.tweens.add({
            targets: parts,
            x: '+=7',
            duration: 70,
            yoyo: true,
            repeat: 4,
            ease: 'Sine.easeInOut',
            onComplete: () => (parts.forEach((t) => (t.x = t.homeX)), resolve()),
          });
        }),
    };
  }

  /** The balls jump out of the jar back into their bowl. */
  hopBack(bowl, jar) {
    return {
      name: 'balls hop back',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const balls = jar.balls;
          jar.balls = [];
          bowl.balls = balls;
          if (!balls.length) return resolve();
          const k = bowl.scale / BOWL_SCALE;
          balls.forEach((ball, i) => {
            ball.setDepth(Z.drag + 0.5);
            this.tweens.add({
              targets: ball,
              x: bowl.x + bowl.spots[i].x * k,
              y: bowl.y + bowl.spots[i].y * k,
              scale: BALL_IN_BOWL * k,
              delay: i * 50,
              duration: 340,
              ease: 'Quad.easeInOut',
              onComplete: () => i === balls.length - 1 && resolve(),
            });
          });
        }),
    };
  }

  /** After a wrong bowl the bowls are grey for a moment and cannot be taken. */
  rest() {
    const open = () => this.bowls.filter((b) => !used(this.state, b.index));
    return [
      () => {
        this.resting = true;
        open().forEach((b) => b.setTint(0xaab4b8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        open().forEach((b) => b.clearTint());
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    if (this.blink) {
      this.blink.stop();
      this.blink = null;
      this.bowls?.forEach((b) => !b.held && (b.setScale(BOWL_SCALE), this.follow(b)));
    }
  }

  /** Level 1: Piko says that more balls go into the big jar; his hand goes along the bowls and then along the jars, small to large. It never shows which bowl. */
  showSteps() {
    let hand;
    const glide = (x, y, duration) => this.together({ targets: () => hand, x, y, duration, ease: 'Sine.easeInOut' });
    return [
      this.say('jars.more'),
      () => {
        hand = this.hand(this.bowlAt[0].x, this.bowlAt[0].y - BOWL.height - 30);
      },
      ...this.bowlAt.map((s) => glide(s.x + 4, s.y - BOWL.height - 6, 520)),
      ...this.touchBalls(glide),
      ...this.jarAt.map((j) => glide(j.x + 6, j.top + 10, 600)),
      this.wait(300),
      () => hand.destroy(),
    ];
  }

  /**
   * After the trap `longer-row` (the wider row looked like more): the hand touches the balls of
   * each bowl one by one, without a word, so counting and not the length of the row is the way.
   */
  touchBalls(glide) {
    if (this.round.active?.traps?.at(-1)?.id !== 'longer-row') return [];
    return this.bowls
      .filter((bowl) => !used(this.state, bowl.index))
      .flatMap((bowl) => bowl.balls.map((ball) => glide(ball.x + 4, ball.y + 10, 260)));
  }

  /** Level 2: Piko counts the balls of every bowl aloud, a ring on each ball with every number. The child pours. */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      {
        name: 'piko counts',
        limit: 60000,
        run: async (signal) => {
          for (const bowl of this.bowls) {
            if (used(this.state, bowl.index)) continue;
            for (let i = 0; i < bowl.balls.length && !signal.aborted; i++) {
              const ball = bowl.balls[i];
              const ring = this.add.image(ball.x, ball.y, 'jars-ring').setScale(0.5).setDepth(Z.sign);
              this.rings.push(ring);
              this.tweens.add({ targets: this.piko.body, y: '-=30', duration: 150, yoyo: true, ease: 'Quad.easeOut' });
              await new Promise((resolve) => speakNumber(i + 1, { onEnd: resolve }));
            }
            if (signal.aborted) return;
            await new Promise((resolve) => this.time.delayedCall(500, resolve));
            this.rings.forEach((r) => r.destroy());
            this.rings = [];
          }
        },
      },
      () => {
        this.rings.forEach((r) => r.destroy());
        this.rings = [];
        this.arrowAtBowls();
      },
    ];
  }

  /**
   * Level 3, only where there is no other way: the balls of the bowls line up in rows one under
   * the other, ball beside ball, so the row with balls left over is seen; they go back, and the
   * bowl for the first empty jar blinks while the hand points at that jar.
   */
  rescue() {
    const pair = rescuePair(this.state);
    const open = this.bowls.filter((b) => !used(this.state, b.index));
    const line = (back) => ({
      name: back ? 'balls back' : 'balls line up',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          const moves = open.flatMap((bowl, r) =>
            bowl.balls.map((ball, i) => {
              const k = bowl.scale / BOWL_SCALE;
              const to = back
                ? { x: bowl.x + bowl.spots[i].x * k, y: bowl.y + bowl.spots[i].y * k, scale: BALL_IN_BOWL * k }
                : { x: ROWS.x + i * (BALL.jar + 2), y: ROWS.y + r * ROWS.step, scale: BALL_IN_JAR };
              return { ball, to, delay: i * 40 };
            }),
          );
          if (!moves.length) return resolve();
          moves.forEach(({ ball, to, delay }, n) => {
            ball.setDepth(Z.sign);
            this.tweens.add({
              targets: ball,
              ...to,
              delay,
              duration: 420,
              ease: 'Quad.easeInOut',
              onComplete: () => (back && ball.setDepth(Z.basket + 1), n === moves.length - 1 && resolve()),
            });
          });
          sfx.pop();
        }),
    });
    if (!pair) return [];
    const bowl = this.bowls[pair.bowl];
    const jar = this.jars[pair.jar];
    return [
      line(false),
      this.wait(2600),
      line(true),
      () => {
        this.blink = this.tweens.add({
          targets: bowl,
          scale: { from: BOWL_SCALE, to: 0.58 },
          duration: 360,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
          onUpdate: () => this.follow(bowl),
        });
        this.pointAt(jar.x, jar.top - 20);
      },
    ];
  }

  // ---------- right: the door opens, up the ladder and down the slide ----------

  openAndSlide() {
    return openDoorAndSlide(this, AT);
  }

  // ---------- for the browser tests ----------

  /**
   * Where something is on the screen, in page pixels: 'bowl0'.., 'jar0'.., 'right' (the bowl for
   * the first empty jar), 'rightJar' (that jar), 'overRightJar' (high over that jar and to its side), 'wrong' (another bowl that is still full),
   * 'machine', 'back'.
   */
  screenOf(what) {
    const middle = (s) => ({ x: s.x, y: s.y - BOWL.height / 2 });
    const inJar = (j) => ({ x: j.x, y: j.bottom - j.height / 2 });
    const pair = rescuePair(this.state);
    if (what === 'right') return pair && this.onScreen(middle(this.bowlAt[pair.bowl]));
    if (what === 'rightJar') return pair && this.onScreen(inJar(this.jarAt[pair.jar]));
    // High over that jar, at the top of the machine, and to the side: its part of the machine still catches.
    if (what === 'overRightJar')
      return (
        pair &&
        this.onScreen({
          x: (jarParts(this.jars.length)[pair.jar].left * 3 + this.jarAt[pair.jar].x) / 4,
          y: AT.machine.y - 40,
        })
      );
    if (what === 'wrong') {
      const i = this.bowls.findIndex((b) => !used(this.state, b.index) && b.index !== pair?.bowl);
      return i >= 0 ? this.onScreen(middle(this.bowlAt[i])) : null;
    }
    if (what.startsWith('bowl')) return this.onScreen(middle(this.bowlAt[Number(what.slice(4))]));
    if (what.startsWith('jar')) return this.onScreen(inJar(this.jarAt[Number(what.slice(3))]));
    if (what === 'machine')
      return this.onScreen({ x: AT.machine.x + AT.machine.width / 2, y: AT.machine.y + AT.machine.height / 2 });
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }
}
