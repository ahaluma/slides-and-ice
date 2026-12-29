import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { guessChoice } from '../core/piko.js';
import * as paint from '../view/paint.js';
import { createPlugs, plugIn, free, nextPlug, REST_MS } from '../obstacles/plugs/logic.js';
import { AT, STAGE, CARD, PLUG, cardSpots, socketOf, nearestSocket, REACH } from '../obstacles/plugs/layout.js';
import { cardKey } from '../view/plugsart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

/**
 * The close-up of the plug automat. A blue automat stands in front of the door. On its left hang
 * three cards with things (apples, red balls), each with a cable and a yellow plug; on its right
 * hang cards with digits, each with a socket. The child drags each plug to the digit that says how
 * many: 3 balls into the 3.
 *
 * Right: the plug stays, the cable hangs across and a lamp on top lights up; when every lamp is
 * lit, the door opens. Not right: a spark, the plug jumps back, and the plugs rest for a moment.
 * A socket that already has a plug sends a second one back, without a mistake.
 *
 * Nobody speaks. Help after a pause or a mistake (core/help.js): Piko's hand carries a plug across
 * and goes down the right cards; then Piko points at a card for the next plug (right only about
 * half the time); at the end the next plug and its card blink, or Piko offers another way.
 */
export class PlugsScene extends CloseUp {
  constructor() {
    super('Plugs');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.plugs = createPlugs(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.plugImages.some((x) => x.held);
  }

  // ---------- drawing ----------

  drawMachine() {
    const p = this.task.params;
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 70, 30);
    this.add
      .image(m.x - 10, m.y - 10, 'plugs-machine')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    this.lamps = p.left.map((_, i) =>
      this.add
        .image(AT.lamps.x + (i - (p.left.length - 1) / 2) * AT.lamps.step, AT.lamps.y, 'plugs-lamp-off')
        .setScale(0.5)
        .setDepth(Z.slot),
    );
    this.leftCards = cardSpots('left', p.left.length);
    this.rightCards = cardSpots('right', p.right.length);
    this.leftCards.forEach((c, i) => this.add.image(c.x, c.y, cardKey(p.left[i])).setScale(0.5).setDepth(Z.tube));
    this.rightImages = this.rightCards.map((c, j) => {
      const img = this.add.image(c.x, c.y, cardKey(p.right[j])).setScale(0.5).setDepth(Z.tube);
      const s = socketOf(c, 'right');
      this.add.image(s.x, s.y, 'plugs-socket').setScale(0.5).setDepth(Z.tube);
      return img;
    });
    this.cables = this.add.graphics().setDepth(Z.slot);
    this.plugImages = this.leftCards.map((c, i) => {
      const home = socketOf(c, 'left');
      const img = this.add.image(home.x, home.y, 'plugs-plug').setScale(0.5).setDepth(Z.ball);
      Object.assign(img, { index: i, home, anchor: { x: c.x + CARD.width / 2 - 6, y: c.y } });
      img.setInteractive({
        draggable: true,
        hitArea: new Phaser.Geom.Circle(img.width / 2, img.height / 2, PLUG.grab * 2),
        hitAreaCallback: Phaser.Geom.Circle.Contains,
        useHandCursor: true,
      });
      return img;
    });
    this.drawCables();
  }

  /** Each cable hangs from its card to its plug. */
  drawCables() {
    const g = this.cables;
    g.clear();
    for (const plug of this.plugImages) {
      const a = plug.anchor;
      const length = Math.hypot(plug.x - a.x, plug.y - a.y);
      const sag = Math.min(70, 20 + length * 0.25);
      // Dense enough that the round dots of the ribbon make one smooth cable.
      const points = paint.curve(
        a,
        { x: a.x + 20, y: a.y + sag },
        { x: plug.x - 30, y: plug.y + sag },
        { x: plug.x, y: plug.y },
        Math.max(12, Math.ceil((length + 2 * sag) / 3)),
      );
      paint.ribbon(g, points, 9, 0x2f3b42);
    }
  }

  update(time, delta) {
    super.update(time, delta);
    this.drawCables();
  }

  /** Where a plug sits now: in the socket of its right card, or at home. */
  placeOf(plug) {
    const j = this.plugs.links[plug.index];
    return j === null ? plug.home : socketOf(this.rightCards[j], 'right');
  }

  settle(duration = 260) {
    return new Promise((resolve) => {
      let left = this.plugImages.length;
      for (const plug of this.plugImages) {
        const to = this.placeOf(plug);
        plug.setDepth(Z.ball);
        this.tweens.add({
          targets: plug,
          x: to.x,
          y: to.y,
          angle: 0,
          duration,
          ease: 'Quad.easeOut',
          onComplete: () => --left === 0 && resolve(),
        });
      }
    });
  }

  // ---------- the question shows itself ----------

  /** The left cards, the right cards and the lamps light up; an arrow points from a plug across. */
  intro() {
    director.play([
      this.wait(450),
      ...this.lightUp([
        [this.leftCards[1].x, this.leftCards[1].y, 150],
        [this.rightCards[1].x, (this.rightCards[0].y + this.rightCards.at(-1).y) / 2, 160],
        [AT.lamps.x, AT.lamps.y, 80],
      ]),
      () => {
        if (this.guide) this.arrowAcross();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAcross();
  }

  arrowAcross() {
    const at = this.plugImages[0].home;
    this.arrow = this.add
      .image(at.x + 96, at.y - 40, 'door-arrow')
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

  // ---------- the child's hand ----------

  pickUp(plug) {
    if (this.busy || this.resting || this.plugs.open || this.plugs.links[plug.index] !== null) return;
    plug.held = true;
    this.help.activity();
    plug.setDepth(Z.drag);
    this.tweens.killTweensOf(plug);
    sfx.tap();
  }

  /** The socket that would take the plug glows. */
  aimOf(plug) {
    const j = nearestSocket(this.rightCards, plug.x, plug.y);
    return j < 0 ? null : { ...socketOf(this.rightCards[j], 'right'), r: REACH + 8 };
  }

  /** A tapped plug may go into every free socket; a tap on the card means its socket. */
  tapSpots() {
    const onCard = (card) => (x, y) => Math.abs(x - card.x) < CARD.width / 2 && Math.abs(y - card.y) < CARD.height / 2;
    return this.rightCards
      .filter((_, j) => !this.plugs.links.includes(j))
      .map((card) => ({ ...socketOf(card, 'right'), r: REACH + 4, hit: onCard(card) }));
  }

  letGo(plug) {
    if (!plug.held) return;
    plug.held = false;
    this.help.activity();
    if (this.busy || this.resting) return this.settle();
    this.clearSigns();
    const j = nearestSocket(this.rightCards, plug.x, plug.y);
    if (j < 0) return this.settle();
    const answer = plugIn(this.plugs, plug.index, j);
    if (!answer || answer.result === 'taken') {
      sfx.tap();
      return this.settle();
    }
    if (answer.result === 'in') {
      sfx.pop();
      this.lamps[plug.index].setTexture('plugs-lamp-on');
      this.settle(160);
      if (!answer.open) return;
      this.busy = true;
      this.result = this.round.solve();
      director.play([
        this.wait(350),
        this.together({ targets: this.lamps, scale: 0.62, duration: 160, yoyo: true }),
        ...this.openAndSlide(),
      ]);
      return;
    }
    // Not right: a spark at the socket, the plug jumps back, the plugs rest.
    this.busy = true;
    this.round.mistake();
    const s = socketOf(this.rightCards[j], 'right');
    director.play([
      this.spark(s),
      { name: 'plug back', limit: 3000, run: () => this.settle(320) },
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** A spark at a socket. */
  spark(at) {
    return {
      name: 'spark',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          sfx.spark();
          const g = this.add.graphics({ x: at.x, y: at.y }).setDepth(Z.sign);
          g.lineStyle(5, 0xffc21a, 1);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            g.lineBetween(Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * 30, Math.sin(a) * 30);
          }
          this.tweens.add({
            targets: g,
            scale: { from: 0.6, to: 1.4 },
            alpha: { from: 1, to: 0 },
            duration: 420,
            onComplete: () => (g.destroy(), resolve()),
          });
        }),
    };
  }

  rest() {
    const loose = () => this.plugImages.filter((x) => this.plugs.links[x.index] === null);
    return [
      () => {
        this.resting = true;
        loose().forEach((x) => x.setTint(0xaab4b8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        this.plugImages.forEach((x) => x.clearTint());
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.plugImages?.forEach((x) => x.setScale(0.5));
    this.rightImages?.forEach((x) => x.setScale(0.5));
  }

  /** Level 1: Piko's hand takes the next plug and goes down the cards on the right. It shows the steps, never the card. */
  showSteps() {
    const plug = this.plugImages[Math.max(0, nextPlug(this.plugs))];
    let hand;
    const glide = (x, y, duration) => this.together({ targets: () => hand, x, y, duration, ease: 'Sine.easeInOut' });
    return [
      () => {
        hand = this.hand(plug.x + 6, plug.y + 6);
      },
      this.together({ targets: {}, duration: 1 }),
      ...this.rightCards.map((c) => glide(c.x, c.y + 10, 520)),
      () => hand.destroy(),
    ];
  }

  /** Level 2: Piko points at a card for the next plug: right only about half the time, so the child checks it. */
  pikoTries() {
    const p = this.task.params;
    const i = nextPlug(this.plugs);
    const choices = p.right
      .map((_, j) => j)
      .filter(
        (j) => free(this.plugs, j) && !this.plugs.tried.some(([a, b]) => a === i && b === j && j !== p.answer[i]),
      );
    const pick = guessChoice(p.answer[i], choices);
    const c = this.rightCards[pick];
    return [
      this.say('piko.myTry'),
      this.together({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      () => this.pointAt(c.x, c.y + 20),
    ];
  }

  /** Level 3, only where there is no other way: the next plug and its card blink. */
  rescue() {
    const i = nextPlug(this.plugs);
    const card = this.rightImages[this.task.params.answer[i]];
    return [
      () => {
        this.blink = this.tweens.add({
          targets: [this.plugImages[i], card],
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

  /** Where something is on the screen, in page pixels: 'plug<i>', 'card<j>' (right), 'back'. */
  screenOf(what) {
    if (what.startsWith('plug')) return this.onScreen(this.plugImages[Number(what.slice(4))]);
    if (what.startsWith('card')) return this.onScreen(this.rightCards[Number(what.slice(4))]);
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }
}
