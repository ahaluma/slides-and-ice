import { app } from '../app.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speak, speakNumber } from '../core/i18n.js';
import { guessAmount } from '../core/piko.js';
import { createKnock, listen, strike, takeBack, press, setKnocks, REST_MS, ROOM } from '../obstacles/knock/logic.js';
import { AT, STAGE, LAMP, lampSpots } from '../obstacles/knock/layout.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const UP = -22; // the hammer's angle when raised
const HIT = 12; // its angle when it beats the drum

/**
 * The close-up of the knocking automat. A green automat stands in front of the door. On its left,
 * behind a glass window, a mallet beats a blue drum some times (a low "bum"), and the lamp on top
 * flashes with each beat; then nothing is left to see. On its right hangs the child's pink bell (a
 * bright "ding"): every tap is a strike, and a lamp of the panel under it lights up (rows of five).
 * The child presses the button when it has struck as often.
 *
 * The drum plays once and cannot be tapped: it looks and sounds unlike the bell, so children do not
 * take turns with the automat. While it plays, the pink bell and the button are grey and do nothing.
 *
 * Right: the door opens. Not right: the lamps under the drum light up, one beside each of the
 * child's, so what is missing blinks and what is too many wobbles; the child's lamps go out, the
 * bell rests for a moment, and the drum plays once more. Tapping a lit lamp takes the last strike
 * back (no mistake).
 *
 * In the first three plays the friend says at the start what to do: listen how often the drum plays,
 * then tap the bell as often (core/controls.js, `needsTelling`). After that nobody speaks. Help after a pause or a mistake (core/help.js): Piko's hand goes to the pink bell
 * and the button; then Piko strikes the pink bell himself and counts aloud (right only about half
 * the time); at the end the right lamps light and the button blinks, or Piko offers another way.
 */
export class KnockScene extends CloseUp {
  constructor() {
    super('Knock');
  }

  create() {
    this.setStage();
    this.knock = createKnock(this.task.params);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.placeFigures();
    this.raiseCurtain();
    this.intro();
  }

  // ---------- drawing ----------

  drawMachine() {
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 70, 30);
    this.add
      .image(m.x - 10, m.y - 10, 'knock-machine')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    this.flash = this.add.image(AT.flash.x, AT.flash.y, 'knock-flash-off').setScale(0.5).setDepth(Z.slot);
    this.drum = this.add.image(AT.drum.x, AT.drum.y, 'knock-drum').setScale(0.5).setDepth(Z.tube);
    this.hammer = this.add
      .image(AT.hammer.x, AT.hammer.y, 'knock-hammer')
      .setOrigin(8 / 120, 0.5)
      .setScale(0.5)
      .setAngle(UP)
      .setDepth(Z.slot);
    // The glass in front of drum and mallet: they are the automat's, not for tapping.
    this.add
      .image(AT.window.x, AT.window.y, 'knock-glass')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.slot + 0.1);
    this.own = this.add.image(AT.own.x, AT.own.y, 'knock-own').setScale(0.5).setDepth(Z.tube);
    this.add
      .zone(AT.own.x, AT.own.y, AT.own.r * 2.6, AT.own.r * 2.6)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.tapOwn());
    this.machineLamps = lampSpots('left').map((s) =>
      this.add.image(s.x, s.y, 'knock-lamp-off').setScale(0.5).setDepth(Z.shown),
    );
    this.lamps = lampSpots('right').map((s) =>
      this.add.image(s.x, s.y, 'knock-lamp-off').setScale(0.5).setDepth(Z.shown),
    );
    this.add
      .zone(AT.panels.right.x, AT.panels.right.y, 5 * LAMP.step + 20, 100)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.tapLamps());
    // The green button sits on a white ring, so it stands out from the green automat.
    const ring = this.add.graphics().setDepth(Z.slot - 0.1);
    ring.fillStyle(0xffffff, 1);
    ring.fillCircle(AT.button.x, AT.button.y, AT.button.r + 12);
    ring.lineStyle(4, 0x1d5a4a, 1);
    ring.strokeCircle(AT.button.x, AT.button.y, AT.button.r + 12);
    this.button = this.add.image(AT.button.x, AT.button.y, 'door-button').setScale(0.5).setDepth(Z.slot);
    this.add
      .zone(AT.button.x, AT.button.y, AT.button.r * 2.5, AT.button.r * 2.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.tapButton());
  }

  /** The child's lamps show how often it has struck. */
  showLamps() {
    this.lamps.forEach((l, i) => l.setTexture(i < this.knock.knocks ? 'knock-lamp-on' : 'knock-lamp-off'));
  }

  // ---------- the drum ----------

  /** One beat of the mallet: the drum sounds and gives, the lamp on top flashes. */
  strikeOnce() {
    this.tweens.add({
      targets: this.hammer,
      angle: HIT,
      duration: 110,
      ease: 'Quad.easeIn',
      onComplete: () => {
        sfx.drum();
        this.flash.setTexture('knock-flash-on');
        this.tweens.add({
          targets: this.drum,
          scaleY: 0.46,
          duration: 70,
          yoyo: true,
          onComplete: () => this.drum.setScale(0.5),
        });
        this.time.delayedCall(240, () => this.flash.setTexture('knock-flash-off'));
        this.tweens.add({ targets: this.hammer, angle: UP, duration: 200, ease: 'Quad.easeOut' });
      },
    });
  }

  /**
   * The mallet beats the drum as often as the task wants, at its moments. Meanwhile the pink bell
   * and the button are grey: the child listens, it does not play along.
   */
  strikes() {
    const beats = this.task.params.beats;
    const last = beats[beats.length - 1];
    return {
      name: 'the drum beats',
      limit: last + 8000,
      run: () =>
        new Promise((resolve) => {
          this.listening(true);
          beats.forEach((t) => this.time.delayedCall(t, () => this.strikeOnce()));
          this.time.delayedCall(last + 600, () => (this.listening(false), resolve()));
        }),
    };
  }

  /** While the drum plays, the pink bell and the button are grey. */
  listening(on) {
    for (const thing of [this.own, this.button]) {
      if (on) thing.setTint(0xb8b2b8);
      else thing.clearTint();
    }
  }

  // ---------- the question shows itself ----------

  /**
   * The first plays: the friend says what to do before the drum plays, so nothing is said while the
   * child keeps the number in mind. The thing each sentence is about lights up with it.
   */
  tell() {
    const line = (key, x, y, r) => ({
      name: `say ${key}`,
      limit: 15000,
      run: () => new Promise((resolve) => speak(key, { onStart: () => this.light(x, y, r).run(), onEnd: resolve })),
    });
    return [
      () => this.tweens.add({ targets: this.piko.body, y: '-=24', duration: 150, yoyo: true, ease: 'Quad.easeOut' }),
      line('knock.listen', AT.drum.x, AT.drum.y, 80),
      line('knock.repeat', AT.own.x, AT.own.y, 86),
      () => app.recordTold(this.obstacle.kind),
      this.wait(500),
    ];
  }

  /** The friend explains (first plays only); the drum beats once; then the pink bell, the lamps and the button light up, and an arrow points at the pink bell. */
  intro() {
    const drumLight = this.lightUp([[AT.drum.x, AT.drum.y, 80]]);
    director.play([
      this.wait(600),
      ...(app.needsTelling(this.obstacle.kind) ? this.tell() : drumLight),
      this.strikes(),
      ...this.lightUp([
        [AT.own.x, AT.own.y, 86],
        [AT.panels.right.x, AT.panels.right.y, 110],
        [AT.button.x, AT.button.y, 60],
      ]),
      () => {
        if (this.guide) this.arrowAtOwn();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtOwn();
  }

  arrowAtOwn() {
    this.arrow = this.add
      .image(AT.own.x + AT.own.r + 36, AT.own.y, 'door-arrow')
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

  tapOwn() {
    if (this.busy || this.resting) return;
    this.clearSigns();
    this.help.activity();
    this.tweens.killTweensOf(this.own);
    this.own.setAngle(0);
    this.tweens.add({
      targets: this.own,
      angle: { from: -10, to: 10 },
      duration: 70,
      yoyo: true,
      repeat: 1,
      onComplete: () => this.own.setAngle(0),
    });
    if (!strike(this.knock)) return sfx.tap();
    sfx.bellLow();
    this.showLamps();
  }

  tapLamps() {
    if (this.busy || this.resting || !takeBack(this.knock)) return;
    this.help.activity();
    sfx.pop();
    this.showLamps();
  }

  // ---------- the button ----------

  tapButton() {
    if (this.busy || this.resting) return;
    this.busy = true;
    this.clearSigns();
    this.help.activity();
    const answer = press(this.knock);
    const push = this.together({ targets: this.button, y: AT.button.y + 5, scale: 0.47, duration: 90, yoyo: true });
    if (answer.open) {
      this.result = this.round.solve();
      director.play([push, this.compare(answer), this.wait(300), ...this.openAndSlide()]);
      return;
    }
    this.round.mistake();
    director.play([
      push,
      this.compare(answer),
      () => {
        this.machineLamps.forEach((l) => l.setTexture('knock-lamp-off'));
        this.showLamps();
      },
      ...this.rest(),
      () => listen(this.knock),
      this.strikes(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /**
   * The automat's lamps light one by one, each beside one of the child's: what is missing blinks,
   * what is too many wobbles. The child's lamps still show its strikes (the logic is already reset).
   */
  compare(answer) {
    return {
      name: 'compare',
      limit: 9000,
      run: () =>
        new Promise((resolve) => {
          const target = this.task.params.target;
          for (let i = 0; i < target; i++)
            this.time.delayedCall(i * 160, () => (sfx.tap(), this.machineLamps[i].setTexture('knock-lamp-on')));
          const after = target * 160 + 200;
          this.time.delayedCall(after, () => {
            if (answer.open) return (sfx.chime(), resolve());
            sfx.boing();
            const extra = this.lamps.slice(target, answer.knocks);
            const missing = this.machineLamps.slice(answer.knocks, target);
            if (extra.length)
              this.tweens.add({
                targets: extra,
                angle: { from: -20, to: 20 },
                scale: 0.62,
                duration: 150,
                yoyo: true,
                repeat: 3,
              });
            if (missing.length)
              this.tweens.add({ targets: missing, alpha: { from: 1, to: 0.2 }, duration: 220, yoyo: true, repeat: 3 });
            this.time.delayedCall(1500, () => {
              [...extra, ...missing].forEach((l) => l.setAngle(0).setScale(0.5).setAlpha(1));
              resolve();
            });
          });
        }),
    };
  }

  /** After a mistake the pink bell is grey for a moment and cannot be struck. */
  rest() {
    return [
      () => {
        this.resting = true;
        this.own.setTint(0xb8b2b8);
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        this.own.clearTint();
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

  /** Level 1: Piko's hand goes to the pink bell and the button. It shows the steps, never how often; the drum does not play again. */
  showSteps() {
    let hand;
    const glide = (x, y, duration) => this.together({ targets: () => hand, x, y, duration, ease: 'Sine.easeInOut' });
    const poke = () => this.together({ targets: () => hand, y: '-=16', duration: 160, yoyo: true });
    return [
      () => {
        hand = this.hand(AT.own.x + 40, AT.own.y + 90);
      },
      glide(AT.own.x + 4, AT.own.y + 10, 700),
      poke(),
      glide(AT.button.x + 6, AT.button.y - 6, 650),
      poke(),
      () => hand.destroy(),
    ];
  }

  /** Level 2: Piko strikes the pink bell himself and counts aloud, right only about half the time; then the hand points at the button. */
  pikoTries() {
    const n = guessAmount(this.task.params.target, { max: ROOM });
    const steps = [this.say('piko.myTry'), () => (setKnocks(this.knock, 0), this.showLamps())];
    for (let i = 1; i <= n; i++)
      steps.push({
        name: `piko strikes ${i}`,
        limit: 15000,
        run: () =>
          new Promise((resolve) => {
            setKnocks(this.knock, i);
            sfx.bellLow();
            this.showLamps();
            this.tweens.add({
              targets: this.own,
              angle: { from: -10, to: 10 },
              duration: 70,
              yoyo: true,
              repeat: 1,
              onComplete: () => this.own.setAngle(0),
            });
            speakNumber(i, { onEnd: resolve });
          }),
      });
    return [...steps, () => this.pointAt(AT.button.x, AT.button.y - 30)];
  }

  /** Level 3, only where there is no other way: the right lamps light and the button blinks. */
  rescue() {
    return [
      () => {
        setKnocks(this.knock, this.task.params.target);
        this.showLamps();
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

  /** Where something is on the screen, in page pixels: 'drum' (the automat's), 'own' (the child's bell), 'lamps', 'button', 'back'. */
  screenOf(what) {
    if (what === 'lamps') return this.onScreen(AT.panels.right);
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }
}
