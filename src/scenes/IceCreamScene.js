import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { createRng, randomSeed } from '../core/random.js';
import { iceChoices, dotsOf } from '../core/icechoice.js';
import { STAGE } from '../obstacles/stage.js';
import { ICE, ICE_SIZE, TUBS, TUB, WINDOW, WINDOW_MID, FLAVOR_NAMES } from '../view/iceart.js';
import { CloseUp, Z, CHILD, PIKO } from './CloseUp.js';
import { friendPoint } from '../view/paint.js';

const HALF = 0.5; // the pictures are drawn twice as fine as their size (see makeTextures)
const BEAR = 0.8; // the bear, against its picture: small enough to fit the window with its whole head
const SHOP = { x: 830, bottom: STAGE.ground + 10 }; // the middle of the shop and where it stands
/** A point of the shop picture (x, y from the top left of the house) on the stage. */
const inShop = (x, y) => ({ x: SHOP.x - ICE_SIZE.shop.width / 2 + x, y: SHOP.bottom - ICE_SIZE.shop.height + y });

/** Where everything stands in the shop scene, in stage pixels. */
export const AT = {
  window: inShop(WINDOW.x + WINDOW.width / 2, WINDOW.y + WINDOW.height / 2),
  bear: inShop(WINDOW_MID, WINDOW.y + 214), // the bear's feet, hidden behind the counter
  cones: [
    inShop(WINDOW_MID - 70, WINDOW.y + WINDOW.height - 70),
    inShop(WINDOW_MID + 70, WINDOW.y + WINDOW.height - 70),
  ],
  cards: { y: inShop(0, 470).y, gap: 150 },
  // The two kingfishers sit on the eaves, at both ends of the roof, looking in.
  birds: [
    { ...inShop(64, 150), flip: false },
    { ...inShop(576, 150), flip: true },
  ],
  bench: { x: 300, y: STAGE.ground + 6 },
  child: { x: 520, y: STAGE.ground },
  piko: { x: 400, y: STAGE.ground },
  seat: { child: { x: 385, y: STAGE.ground - 34 }, piko: { x: 200, y: STAGE.ground - 30 } },
};
const CARD = { width: 118, height: 150 };
const SCOOP = 0.95; // a scoop on a cone, against its picture
const STACK = 30; // how far one scoop sits above the one below it, in cone pixels
const CONE = 0.8; // a cone, against its picture
const WIGGLE = 7000; // so long without a tap, and the cards wiggle once
const EAT = 2200; // how long both eat on the bench

/**
 * The ice-cream shop, the goal of every round. When nothing stands between the child and the
 * shop any more, both walk in. Nobody says a word: the polar bear holds out two or three cards,
 * each with an amount from 1 to 10 as a digit or as dots (core/icechoice.js). The child taps one
 * and gets that many scoops, and the friend the same; a bigger number gives a taller ice cream.
 * Then both sit on the bench and eat with relish for about two seconds. No thank-you.
 *
 * Started by the map with { onDone }; `onDone()` runs while both still sit on the bench, and the
 * picture stays until the map starts the next round (or the good-night picture comes).
 */
export class IceCreamScene extends CloseUp {
  constructor() {
    super('IceCream');
  }

  init(data) {
    Object.assign(this, {
      onDone: data.onDone,
      seed: data.seed ?? randomSeed(),
      round: null,
      task: null,
      obstacle: null,
    });
  }

  create() {
    this.isBusy = true;
    this.back = null;
    this.arrow = this.pointer = null;
    this.done = false;
    this.chosen = null;
    this.figuresAt = { child: { x: -160, y: AT.child.y }, piko: { x: -300, y: AT.piko.y } };
    this.choices = iceChoices(createRng(this.seed));
    this.drawGround();
    this.drawShop();
    this.placeFigures();
    this.raiseCurtain();
    director.play([
      this.move(this.child, { x: AT.child.x, duration: 1800, bob: 14 }, this.piko, { x: AT.piko.x, delay: 200 }),
      ...this.showCards(),
      () => this.ready(),
    ]);
  }

  /** No help ladder here: every card is right. */
  update() {}

  /** And no way back. */
  addBack() {}

  /** And no help button: there are no controls to show here, so a tap on it would do nothing. */
  addHelpButton() {}

  /** The meadow in front, the sandy way through the whole picture, and the bench. */
  drawGround() {
    // At the shop the rainbow of the map's horizon is seen again, far away behind the hills.
    this.farRainbow = { x: 290, radius: 300, top: 285 };
    const g = this.drawLandscape();
    const far = 2600;
    g.fillGradientStyle(0x86d060, 0x86d060, 0x4ea84b, 0x4ea84b, 1);
    g.fillRect(-far, 540, 2 * far + STAGE.width, 1500);
    g.fillStyle(0xf2d7a0, 1);
    g.fillRoundedRect(-far, STAGE.ground - 22, 2 * far + STAGE.width, 44, 20);
    g.fillStyle(0xf9e7bd, 0.8);
    g.fillRoundedRect(-far, STAGE.ground - 18, 2 * far + STAGE.width, 10, 5);
    this.add
      .image(AT.bench.x, AT.bench.y, ICE.bench)
      .setOrigin(0.5, 1)
      .setScale(HALF)
      .setDepth(Z.machine - 3);
  }

  drawShop() {
    this.add
      .image(AT.window.x, AT.window.y, ICE.room)
      .setScale(HALF)
      .setDepth(Z.machine - 2);
    this.bear = this.add
      .image(AT.bear.x, AT.bear.y, ICE.bear)
      .setOrigin(0.5, 1)
      .setScale(HALF * BEAR)
      .setDepth(Z.machine - 1);
    this.shop = this.add.image(SHOP.x, SHOP.bottom, ICE.shop).setOrigin(0.5, 1).setScale(HALF).setDepth(Z.machine);
    this.birds = AT.birds.map((b) =>
      this.add
        .image(b.x, b.y, ICE.bird)
        .setOrigin(0.5, 1)
        .setScale(HALF)
        .setFlipX(b.flip)
        .setDepth(Z.machine + 1),
    );
  }

  /** Where the scoop of a tub is. */
  tubAt(flavor) {
    const tub = TUBS.find((t) => t.flavor === flavor);
    return inShop(WINDOW_MID + tub.dx, TUB.top - 8);
  }

  /** Where card `i` hangs. */
  cardAt(i) {
    const n = this.choices.length;
    return { x: SHOP.x + (i - (n - 1) / 2) * AT.cards.gap, y: AT.cards.y };
  }

  /** One card: a white plate with a digit, or with dots in rows of up to five. */
  makeCard(choice, i) {
    const { x, y } = this.cardAt(i);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillRoundedRect(-CARD.width / 2 + 5, -CARD.height / 2 + 7, CARD.width, CARD.height, 18);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(-CARD.width / 2, -CARD.height / 2, CARD.width, CARD.height, 18);
    g.lineStyle(6, 0x4a3b36, 1);
    g.strokeRoundedRect(-CARD.width / 2, -CARD.height / 2, CARD.width, CARD.height, 18);
    const parts = [g];
    if (choice.look === 'digit') {
      parts.push(
        this.add
          .text(0, 4, String(choice.n), {
            fontFamily: 'Arial Rounded MT Bold, Arial, sans-serif',
            fontSize: '96px',
            fontStyle: 'bold',
            color: '#2a1f1b',
          })
          .setOrigin(0.5),
      );
    } else {
      const d = this.add.graphics();
      const inner = { width: CARD.width - 16, height: CARD.height - 30 };
      for (const p of dotsOf(choice.n)) {
        d.fillStyle(0xe5483f, 1);
        d.fillCircle(-inner.width / 2 + p.x * inner.width, -inner.height / 2 + p.y * inner.height, 10);
      }
      parts.push(d);
    }
    const c = this.add.container(x, y, parts).setDepth(Z.sign).setScale(0);
    c.choice = choice;
    c.setSize(CARD.width + 20, CARD.height + 20).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => this.pick(c));
    return c;
  }

  /** The bear holds out the cards: they pop up one after the other. */
  showCards() {
    return [
      () => {
        this.cards = this.choices.map((choice, i) => this.makeCard(choice, i));
        this.cards.forEach((c, i) =>
          this.time.delayedCall(
            i * 140,
            () => (sfx.pop(), this.tweens.add({ targets: c, scale: 1, duration: 320, ease: 'Back.easeOut' })),
          ),
        );
        this.tweens.add({ targets: this.bear, y: AT.bear.y - 14, duration: 220, yoyo: true, ease: 'Quad.easeOut' });
      },
      this.wait(140 * this.choices.length + 320),
    ];
  }

  /** Now the child chooses. Nothing is said; after a long pause the cards wiggle once. */
  ready() {
    this.isBusy = false;
    this.wiggle = this.time.addEvent({
      delay: WIGGLE,
      loop: true,
      callback: () =>
        this.cards?.forEach((c, i) =>
          this.tweens.add({
            targets: c,
            angle: { from: -6, to: 6 },
            duration: 120,
            yoyo: true,
            repeat: 1,
            delay: i * 120,
            onComplete: () => c.setAngle(0),
          }),
        ),
    });
  }

  /** A card is tapped: that many scoops, for the child and for the friend. */
  pick(card) {
    if (this.isBusy || this.chosen) return;
    this.isBusy = true;
    this.chosen = card.choice;
    this.wiggle?.remove();
    sfx.chime();
    for (const c of this.cards) {
      c.disableInteractive();
      if (c !== card) this.tweens.add({ targets: c, alpha: 0, scale: 0.6, duration: 300 });
    }
    this.tweens.add({ targets: card, scale: 1.15, duration: 220, yoyo: true, ease: 'Quad.easeOut' });
    const n = card.choice.n;
    const flavors = Array.from(
      { length: n },
      (_, k) => FLAVOR_NAMES[(k + Math.floor(Math.random() * FLAVOR_NAMES.length)) % FLAVOR_NAMES.length],
    );
    director.play([
      this.wait(500),
      () => this.tweens.add({ targets: card, alpha: 0, scale: 0.6, duration: 300 }),
      ...this.makeCones(),
      ...flavors.map((f) => this.scoopUp(f)),
      this.wait(250),
      this.handOver(0, () => ({ holder: this.child.body, local: { x: 66, y: 100 }, scale: CHILD })),
      // The friend holds its cone in the same hand as the child, a little smaller as the friend is.
      this.handOver(1, () => ({ holder: this.piko.body, local: friendPoint(66, 100), scale: PIKO / 0.9 })),
      ...this.toBench(),
      this.eat(),
      () => this.finish(),
    ]);
  }

  /** The bear holds up two cones on the counter. */
  makeCones() {
    return [
      () => {
        this.cones = AT.cones.map((p) => {
          const c = this.add
            .container(p.x, p.y, [this.add.image(0, 0, ICE.cone).setOrigin(0.5, 0).setScale(HALF)])
            .setScale(CONE)
            .setDepth(Z.machine + 2);
          c.scoops = 0;
          this.tweens.add({ targets: c, scale: { from: 0.1, to: CONE }, duration: 260, ease: 'Back.easeOut' });
          return c;
        });
        sfx.pop();
      },
      this.wait(300),
    ];
  }

  /** The bear scoops from a tub: one scoop rises in an arc onto each cone. */
  scoopUp(flavor) {
    return {
      name: 'the bear scoops',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const from = this.tubAt(flavor);
          sfx.pop();
          this.tweens.add({
            targets: this.bear,
            angle: from.x < AT.bear.x ? -5 : 5,
            duration: 160,
            yoyo: true,
            ease: 'Sine.easeInOut',
          });
          let left = this.cones.length;
          for (const cone of this.cones) {
            const k = cone.scoops;
            const to = { x: cone.x, y: cone.y - (6 + k * STACK) * CONE };
            const s = this.add
              .image(from.x, from.y, ICE.scoop(flavor))
              .setScale(HALF * SCOOP * CONE)
              .setDepth(Z.machine + 3);
            const arc = { t: 0 };
            this.tweens.add({
              targets: arc,
              t: 1,
              duration: 380,
              ease: 'Sine.easeInOut',
              onUpdate: () =>
                s.setPosition(
                  from.x + (to.x - from.x) * arc.t,
                  from.y + (to.y - from.y) * arc.t - Math.sin(arc.t * Math.PI) * 70,
                ),
              onComplete: () => {
                s.destroy();
                cone.add(
                  this.add
                    .image(0, -6 - k * STACK, ICE.scoop(flavor))
                    .setScale(HALF * SCOOP)
                    .setOrigin(0.5, 0.5),
                );
                cone.scoops += 1;
                left -= 1;
                if (!left) (sfx.tap(), resolve());
              },
            });
          }
        }),
    };
  }

  /** A cone flies into a hand (or in front of the friend's mouth) and stays there. */
  handOver(i, target) {
    return {
      name: 'a cone is handed over',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          const cone = this.cones[i];
          const { holder, local, scale } = target();
          const m = holder.getWorldTransformMatrix();
          const p = m.transformPoint(local.x, local.y);
          cone.setDepth(Z.drag);
          this.tweens.add({
            targets: cone,
            x: p.x,
            y: p.y,
            scale: (CONE / scale) * (holder.parentContainer?.scaleX ?? 1),
            duration: 550,
            ease: 'Sine.easeInOut',
            onComplete: () => {
              cone.setPosition(local.x, local.y).setScale(CONE / scale);
              holder.add(cone);
              (holder.cones ??= []).push(cone);
              sfx.pop();
              resolve();
            },
          });
        }),
    };
  }

  /** Both walk to the bench and sit down. */
  toBench() {
    const walk = (figure, to, duration, delay = 0) =>
      this.together({
        targets: figure,
        x: to.x,
        delay,
        duration,
        ease: 'Sine.easeInOut',
        onStart: () => figure.scaleX < 0 || (figure.scaleX *= -1),
        onUpdate: () => this.stepSound(),
      });
    return [
      {
        name: 'both walk to the bench',
        limit: 9000,
        run: () =>
          Promise.all([walk(this.piko, AT.seat.piko, 1100).run(), walk(this.child, AT.seat.child, 1300, 150).run()]),
      },
      () => {
        // They sit: a little lower, facing the picture again.
        for (const [who, seat, size] of [
          [this.child, AT.seat.child, CHILD],
          [this.piko, AT.seat.piko, PIKO],
        ]) {
          who.scaleX = Math.abs(who.scaleX);
          this.tweens.add({
            targets: who,
            y: seat.y - (who === this.piko ? 54 * size : 0),
            duration: 260,
            ease: 'Quad.easeOut',
          });
        }
      },
      this.wait(320),
    ];
  }

  /** Both eat with relish: the top scoops get licked, both rock a little. About two seconds. */
  eat() {
    return {
      name: 'both eat',
      limit: EAT * 3 + 4000,
      run: () =>
        new Promise((resolve) => {
          const tops = [this.child.body, this.piko.body].flatMap((b) =>
            (b.cones ?? []).map((c) => c.list[c.list.length - 1]),
          );
          if (tops.length)
            this.tweens.add({
              targets: tops,
              scaleY: HALF * SCOOP * 0.84,
              scaleX: HALF * SCOOP * 0.94,
              duration: 270,
              yoyo: true,
              repeat: 3,
              ease: 'Sine.easeInOut',
            });
          this.tweens.add({
            targets: [this.child.body, this.piko.body],
            angle: { from: -3, to: 3 },
            duration: 540,
            yoyo: true,
            repeat: 1,
            ease: 'Sine.easeInOut',
            onComplete: () => (this.child.body.setAngle(0), this.piko.body.setAngle(0)),
          });
          this.time.delayedCall(EAT, resolve);
        }),
    };
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.onDone?.();
  }

  /** Where a part is on the screen, for the browser tests. */
  screenOf(what) {
    if (what?.startsWith?.('card:')) {
      const i = this.cards?.findIndex((c) => String(c.choice.n) === what.slice(5));
      return i >= 0 ? this.onScreen(this.cardAt(i)) : null;
    }
    if (what === 'shop') return this.onScreen(AT.window);
    return null;
  }
}
