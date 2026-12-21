import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speakNumber } from '../core/i18n.js';
import { createEggs, lookAgain, choose, rescueBasket, REST_MS } from '../obstacles/eggs/logic.js';
import { AT, BASKET, EGG, carton, places, basketSpots, basketEggs, catches } from '../obstacles/eggs/layout.js';
import { basketKey, machineKey, BASKET_PICTURE } from '../view/eggsart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const TAP = 14; // a basket moved less than this was tapped, not dragged
const IN_HOLDER = 0.42; // the basket is a little smaller in the machine's recess
const LID_OPEN = 0.03; // the lid folded up: only its edge is seen

/**
 * The close-up of the egg automat (friends of five and of ten). An egg carton stands in the front
 * of the machine, some eggs are in it already. Three baskets of eggs stand on a high shelf beside
 * it; the child puts in the basket with exactly as many eggs as are missing (taps it, or drags it
 * onto the machine). Depending on the level the carton is open, open only for a moment (the eye on
 * the machine opens it again), or shut with the number of eggs inside on its lid.
 *
 * Right: the eggs hop into the empty places one by one, the full carton closes its lid, the door
 * opens, both climb up and slide down.
 * Not right: the eggs hop in; too few leave empty places that blink, too many fill the carton and
 * the ones left over roll down from the machine. Then all of the basket's eggs hop back, the
 * basket goes back to the shelf and the baskets rest for a moment (they are grey).
 *
 * Nobody speaks. What is right is decided by obstacles/eggs/logic.js, where things stand by
 * obstacles/eggs/layout.js. Help after a pause or a mistake (core/help.js): Piko's hand shows the
 * carton (or taps the eye) and goes along the baskets; then Piko opens the carton and counts the
 * empty places aloud, and it stays open; at the end the right basket blinks, or Piko offers
 * another way.
 */
export class EggsScene extends CloseUp {
  constructor() {
    super('Eggs');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.eggs = createEggs(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.stayOpen = false; // after Piko counted, the carton stays open
    this.resting = false;
    this.blink = null;
    this.rings = [];
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.drawBaskets();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.baskets.some((b) => b.held);
  }

  // ---------- drawing ----------

  drawMachine() {
    const p = this.task.params;
    const m = AT.machine;
    const c = carton(p.whole);
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, AT.holder.y + 38, m.width + 70, 28);
    this.add
      .image(m.x - 10, m.y - 60, machineKey(p))
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    this.places = places(p.whole);
    // The eggs that are in the carton already, row by row from the top left.
    this.inCarton = this.places.slice(0, p.inside).map((s) => this.egg(s.x, s.y, Z.tube));
    this.lidOpen = p.look === 'open';
    this.lid = this.add
      .image(c.x - 7, c.y - 7, `eggs-lid-${p.whole}`)
      .setOrigin(0, 0)
      .setScale(0.5, this.lidOpen ? LID_OPEN : 0.5)
      .setDepth(Z.glass);
    this.label = p.digit
      ? this.add
          .image(c.x + c.width / 2, c.y + c.height / 2, `eggs-label-${p.inside}`)
          .setScale(0.5)
          .setDepth(Z.slot)
          .setVisible(!this.lidOpen)
      : null;
    if (p.look === 'flash') {
      this.eye = this.add.image(AT.eye.x, AT.eye.y, 'eggs-eye').setScale(0.5).setDepth(Z.slot);
      this.add
        .zone(AT.eye.x, AT.eye.y, AT.eye.r * 3, AT.eye.r * 3)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.tapEye());
    }
  }

  egg(x, y, depth, scale = 1) {
    return this.add
      .image(x, y, 'eggs-egg')
      .setScale(0.5 * scale)
      .setDepth(depth);
  }

  drawBaskets() {
    const b = AT.bench;
    this.add
      .image(b.x, b.top - 4, 'eggs-bench')
      .setOrigin(0.5, 0)
      .setScale(0.5)
      .setDepth(Z.ball - 1);
    const p = this.task.params;
    this.basketAt = basketSpots(p.baskets.length);
    this.baskets = p.baskets.map((n, i) => {
      const s = this.basketAt[i];
      const basket = this.add
        .image(s.x, s.y, basketKey(n))
        .setOrigin(0.5, BASKET_PICTURE.bottom / BASKET_PICTURE.height)
        .setScale(0.5)
        .setDepth(Z.ball);
      basket.index = i;
      basket.amount = n;
      // The grip is bigger than the basket, for small fingers.
      basket.setInteractive({
        draggable: true,
        hitArea: new Phaser.Geom.Rectangle(-16, -24, basket.width + 32, basket.height + 40),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      return basket;
    });
  }

  // ---------- the lid ----------

  openLid() {
    return {
      name: 'lid opens',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          if (this.lidOpen) return resolve();
          this.lidOpen = true;
          this.label?.setVisible(false);
          sfx.pop();
          this.tweens.add({
            targets: this.lid,
            scaleY: LID_OPEN,
            duration: 240,
            ease: 'Quad.easeOut',
            onComplete: resolve,
          });
        }),
    };
  }

  /** The lid closes again, where the carton is not open all the time (and not after Piko counted). With `full`, it always closes. */
  closeLid(full = false) {
    return {
      name: 'lid closes',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          if (!this.lidOpen || (!full && (this.stayOpen || this.task.params.look === 'open'))) return resolve();
          this.lidOpen = false;
          sfx.tap();
          this.tweens.add({
            targets: this.lid,
            scaleY: 0.5,
            duration: 300,
            ease: 'Bounce.easeOut',
            onComplete: () => {
              if (!full) this.label?.setVisible(true);
              this.closedFull = full; // for the browser tests: the full carton has its lid on
              resolve();
            },
          });
        }),
    };
  }

  /** The carton opens, the eggs are seen for a moment, and it closes again. */
  showCarton() {
    return [this.openLid(), this.wait(this.task.params.showMs), this.closeLid()];
  }

  tapEye() {
    if (this.busy || this.holding() || !lookAgain(this.eggs)) return;
    this.busy = true;
    this.clearSigns();
    this.help.activity();
    sfx.tap();
    director.play([
      this.together({ targets: this.eye, scale: 0.44, duration: 90, yoyo: true }),
      ...this.showCarton(),
      () => (this.busy = false),
    ]);
  }

  // ---------- the question shows itself ----------

  /** The carton lights up (and shows its eggs for a moment, where it is not open); then the baskets light up, and an arrow stays over them. A child who masters the controls gets only the carton. */
  intro() {
    const p = this.task.params;
    const c = carton(p.whole);
    director.play([
      this.wait(450),
      ...this.lightUp([[c.x + c.width / 2, c.y + c.height / 2, 120]]),
      ...(p.look === 'flash' ? this.showCarton() : []),
      ...this.lightUp([
        ...(this.eye ? [[AT.eye.x, AT.eye.y, 56]] : []),
        [AT.bench.x, AT.bench.top - BASKET.height / 2, 250],
      ]),
      () => {
        if (this.guide) this.arrowAtBaskets();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtBaskets();
  }

  arrowAtBaskets() {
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

  pickUp(basket) {
    if (this.busy || this.resting) return;
    basket.held = true;
    this.help.activity();
    basket.setDepth(Z.drag);
    this.tweens.killTweensOf(basket);
    basket.setScale(0.56);
    sfx.tap();
  }

  /** A tap or a drop anywhere on the machine puts the basket in; anywhere else it goes back. */
  letGo(basket) {
    if (!basket.held) return;
    basket.held = false;
    const home = this.basketAt[basket.index];
    const tapped = Math.hypot(basket.x - home.x, basket.y - home.y) < TAP;
    this.help.activity();
    if (!this.busy && !this.resting && (tapped || catches(basket.x, basket.y))) this.putIn(basket);
    else this.backToBench(basket);
  }

  backToBench(basket, delay = 0) {
    const s = this.basketAt[basket.index];
    basket.setDepth(Z.ball);
    return new Promise((resolve) =>
      this.tweens.add({
        targets: basket,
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

  putIn(basket) {
    this.busy = true;
    this.clearSigns();
    const answer = choose(this.eggs, basket.index);
    const into = {
      name: 'basket in',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          basket.setDepth(Z.compare - 1);
          this.tweens.add({
            targets: basket,
            x: AT.holder.x,
            y: AT.holder.y,
            scale: IN_HOLDER,
            duration: 360,
            ease: 'Quad.easeInOut',
            onComplete: () => (sfx.pop(), resolve()),
          });
        }),
    };
    const moved = [];
    if (answer.full) {
      this.result = this.round.solve();
      director.play([
        into,
        this.wait(150),
        this.openLid(),
        ...this.hopIn(basket, answer, moved),
        this.wait(450),
        this.closeLid(true),
        this.wait(250),
        ...this.openAndSlide(),
      ]);
      return;
    }
    this.round.mistake();
    director.play([
      into,
      this.wait(150),
      this.openLid(),
      ...this.hopIn(basket, answer, moved),
      ...(answer.missing ? this.blinkGaps(answer.missing) : this.wobble(() => moved.slice(-answer.extra))),
      this.wait(400),
      ...this.hopBack(basket, moved),
      this.closeLid(),
      { name: 'basket back', limit: 3000, run: () => this.backToBench(basket) },
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** The basket's eggs hop into the empty places one by one; those left over hop onto the machine's edge and roll down to the ground. */
  hopIn(basket, answer, moved) {
    const p = this.task.params;
    return [
      {
        name: 'eggs hop in',
        limit: 12000,
        run: () =>
          new Promise((resolve) => {
            const k = IN_HOLDER * 2;
            const from = basketEggs(answer.amount).map((e) => ({ x: basket.x + e.x * k, y: basket.y + e.y * k }));
            basket.setTexture(basketKey(0));
            const free = this.places.slice(p.inside);
            from.forEach((f, i) => {
              const egg = this.egg(f.x, f.y, Z.compare, EGG.small * k);
              moved.push(egg);
              const to = free[i];
              const last = i === from.length - 1;
              const delay = 120 + i * 230;
              if (to) {
                this.tweens.add({
                  targets: egg,
                  x: to.x,
                  y: to.y,
                  scale: 0.5,
                  delay,
                  duration: 300,
                  ease: 'Quad.easeOut',
                  onStart: () => sfx.pop(),
                  onComplete: () => (egg.setDepth(Z.tube), last && resolve()),
                });
                return;
              }
              // No place left: the egg hops onto the carton's edge and rolls down in front of the machine.
              const c = carton(p.whole);
              const spot = { x: AT.floor.x - (i - free.length) * 30, y: AT.floor.y };
              this.tweens.chain({
                targets: egg,
                tweens: [
                  {
                    x: c.x + c.width + 4,
                    y: c.y - 14,
                    scale: 0.5,
                    delay,
                    duration: 300,
                    ease: 'Quad.easeOut',
                    onStart: () => sfx.pop(),
                  },
                  { x: spot.x, y: spot.y, angle: -90, duration: 520, ease: 'Bounce.easeOut' },
                ],
                onComplete: () => last && resolve(),
              });
            });
            if (!from.length) this.time.delayedCall(300, resolve);
          }),
      },
    ];
  }

  /** The places that stayed empty blink, so what is missing is seen. */
  blinkGaps(missing) {
    const empty = this.places.slice(this.places.length - missing);
    return [
      {
        name: 'gaps blink',
        limit: 5000,
        run: () =>
          new Promise((resolve) => {
            sfx.boing();
            const rings = empty.map((s) =>
              this.add
                .image(s.x, s.y + 2, 'eggs-ring')
                .setScale(0.5)
                .setDepth(Z.shown)
                .setAlpha(0),
            );
            this.tweens.add({
              targets: rings,
              alpha: 1,
              scale: 0.62,
              duration: 220,
              yoyo: true,
              repeat: 3,
              ease: 'Sine.easeInOut',
              onComplete: () => (rings.forEach((r) => r.destroy()), resolve()),
            });
          }),
      },
    ];
  }

  /** The eggs left over wobble where they lie. */
  wobble(which) {
    return [
      {
        name: 'wobble',
        limit: 5000,
        run: () =>
          new Promise((resolve) => {
            const lonely = which();
            sfx.boing();
            this.tweens.add({
              targets: lonely,
              scale: '*=1.25',
              angle: { from: -120, to: -60 },
              duration: 170,
              yoyo: true,
              repeat: 3,
              ease: 'Sine.easeInOut',
              onComplete: resolve,
            });
          }),
      },
    ];
  }

  /** All the basket's eggs hop back into it, from the carton and from the ground. */
  hopBack(basket, moved) {
    return [
      {
        name: 'eggs hop back',
        limit: 6000,
        run: () =>
          new Promise((resolve) => {
            const k = IN_HOLDER * 2;
            const back = basketEggs(moved.length);
            if (!moved.length) return resolve();
            moved.forEach((egg, i) => {
              egg.setDepth(Z.compare);
              this.tweens.add({
                targets: egg,
                x: basket.x + back[i].x * k,
                y: basket.y + back[i].y * k,
                scale: 0.5 * EGG.small * k,
                angle: 0,
                delay: i * 60,
                duration: 340,
                ease: 'Quad.easeInOut',
                onComplete: () => {
                  if (i < moved.length - 1) return;
                  moved.forEach((e) => e.destroy());
                  basket.setTexture(basketKey(basket.amount));
                  resolve();
                },
              });
            });
          }),
      },
    ];
  }

  /** After a wrong basket the baskets are grey for a moment and cannot be taken. */
  rest() {
    return [
      () => {
        this.resting = true;
        this.baskets.forEach((b) => b.setTint(0xaab4b8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        this.baskets.forEach((b) => b.clearTint());
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.baskets?.forEach((b) => !b.held && b.setScale(0.5));
  }

  /** Level 1: Piko's hand shows the carton (where it is only open for a moment, it taps the eye) and then goes along the baskets. It shows the steps, never the basket. */
  showSteps() {
    const p = this.task.params;
    const c = carton(p.whole);
    let hand;
    const glide = (x, y, duration) => this.together({ targets: () => hand, x, y, duration, ease: 'Sine.easeInOut' });
    const atCarton = this.eye
      ? [
          glide(AT.eye.x + 4, AT.eye.y + 6, 700),
          () => {
            this.tweens.add({ targets: hand, y: '-=16', duration: 160, yoyo: true });
            this.eggs.looks += 1;
          },
          ...this.showCarton(),
        ]
      : [glide(c.x + c.width / 2, c.y + c.height / 2 + 10, 700), this.wait(500)];
    return [
      () => {
        hand = this.hand(AT.eye.x + 40, AT.eye.y + 80);
      },
      ...atCarton,
      ...this.basketAt.map((s) => glide(s.x + 4, s.y - BASKET.height - 6, 520)),
      () => hand.destroy(),
    ];
  }

  /** Level 2: Piko opens the carton and counts the empty places aloud, a ring lights up in each with every number. The carton stays open; the child picks the basket. */
  pikoTries() {
    const p = this.task.params;
    return [
      this.say('piko.myTry'),
      this.openLid(),
      () => (this.stayOpen = true),
      {
        name: 'piko counts',
        limit: 40000,
        run: async (signal) => {
          const empty = this.places.slice(p.inside);
          for (let i = 0; i < empty.length && !signal.aborted; i++) {
            const ring = this.add
              .image(empty[i].x, empty[i].y + 2, 'eggs-ring')
              .setScale(0.5)
              .setDepth(Z.shown);
            this.rings.push(ring);
            this.tweens.add({ targets: this.piko.body, y: '-=30', duration: 150, yoyo: true, ease: 'Quad.easeOut' });
            this.tweens.add({ targets: ring, scale: 0.62, duration: 200, yoyo: true });
            await new Promise((resolve) => speakNumber(i + 1, { onEnd: resolve }));
          }
        },
      },
      this.wait(500),
      () => {
        this.rings.forEach((r) => r.destroy());
        this.rings = [];
        this.arrowAtBaskets();
      },
    ];
  }

  /** Level 3, only where there is no other way: the carton opens and stays open, the right basket blinks. */
  rescue() {
    const basket = this.baskets[rescueBasket(this.eggs)];
    return [
      this.openLid(),
      () => {
        this.stayOpen = true;
        this.blink = this.tweens.add({
          targets: basket,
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

  /** Where something is on the screen, in page pixels: 'basket0'..'basket2', 'right' (the right basket), 'wrong' (a wrong basket), 'eye', 'machine', 'back'. */
  screenOf(what) {
    const p = this.task.params;
    const middle = (s) => ({ x: s.x, y: s.y - BASKET.height / 2 });
    if (what === 'right') return this.onScreen(middle(this.basketAt[p.answer]));
    if (what === 'wrong') return this.onScreen(middle(this.basketAt[p.answer === 0 ? 1 : 0]));
    if (what === 'more') return this.onScreen(middle(this.basketAt[p.baskets.findIndex((n) => n > p.missing)]));
    if (what === 'fewer') return this.onScreen(middle(this.basketAt[p.baskets.findIndex((n) => n < p.missing)]));
    if (what.startsWith('basket')) return this.onScreen(middle(this.basketAt[Number(what.slice(6))]));
    if (what === 'machine') {
      const c = carton(p.whole);
      return this.onScreen({ x: c.x + c.width / 2, y: c.y + c.height / 2 });
    }
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }
}
