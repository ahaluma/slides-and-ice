import Phaser from '../phaser.js';
import { app } from '../app.js';
import { director } from '../game.js';
import { speak } from '../core/i18n.js';
import { friend } from '../view/paint.js';

/** The colours of the night picture. */
const NIGHT = {
  skyTop: 0x0b1035,
  skyBottom: 0x30407e,
  star: 0xfff7d6,
  moon: 0xfff1a8,
  glow: 0xfff6c8,
  hillBack: 0x1f3d4d,
  hillFront: 0x2b5a3f,
  grass: 0x3a7350,
};
const STARS = 140; // small stars, many of them twinkle
const BIG_STARS = 9; // bigger five-pointed stars
const SHOOTING_MS = 5200; // now and then a shooting star crosses the sky

/**
 * Good night. When the play time of the day is used up, the friend says at the end of the round
 * that it is very sleepy now and wants to sleep. Then this picture fades in over the bench: a
 * starry sky with the moon, and the friend asleep on the meadow, little "z" rising above it. The
 * friend says good night; then a tap anywhere (or the Home button) leaves the game.
 * The picture is drawn here, no image files.
 */
export class GoodNightScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GoodNight' });
  }

  create() {
    this.canLeave = false;
    this.draw();
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.draw, this));
    this.cameras.main.fadeIn(1400, 0, 0, 0);
    this.input.on('pointerup', () => {
      if (!this.canLeave) return;
      this.canLeave = false;
      this.cameras.main.fadeOut(700, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => app.onExit());
    });
    director.play([
      { name: 'wait 1600', run: () => new Promise((resolve) => this.time.delayedCall(1600, resolve)), limit: 10000 },
      {
        name: 'say piko.goodNight',
        run: () => new Promise((resolve) => speak('piko.goodNight', { onEnd: resolve })),
        limit: 15000,
      },
      () => {
        this.canLeave = true;
      },
    ]);
  }

  /** Draws the whole picture for the current screen size (again after a resize). */
  draw() {
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.children.removeAll(true);
    const w = this.scale.width;
    const h = this.scale.height;
    const rnd = new Phaser.Math.RandomDataGenerator(['piko-night']);

    const sky = this.add.graphics();
    sky.fillGradientStyle(NIGHT.skyTop, NIGHT.skyTop, NIGHT.skyBottom, NIGHT.skyBottom, 1);
    sky.fillRect(0, 0, w, h);

    // Small stars, everywhere above the hills; about half of them twinkle slowly.
    for (let i = 0; i < STARS; i++) {
      const star = this.add.circle(
        rnd.between(0, w),
        rnd.between(0, h * 0.68),
        rnd.realInRange(0.8, 2.4),
        NIGHT.star,
        rnd.realInRange(0.5, 1),
      );
      if (rnd.frac() < 0.5)
        this.tweens.add({
          targets: star,
          alpha: 0.15,
          duration: rnd.between(900, 2400),
          yoyo: true,
          repeat: -1,
          delay: rnd.between(0, 2000),
          ease: 'Sine.easeInOut',
        });
    }
    for (let i = 0; i < BIG_STARS; i++) {
      const x = rnd.between(w * 0.05, w * 0.95);
      const y = rnd.between(h * 0.06, h * 0.5);
      const r = rnd.realInRange(7, 13);
      const star = this.add.star(x, y, 5, r * 0.45, r, NIGHT.star).setAngle(rnd.between(-20, 20));
      this.tweens.add({
        targets: star,
        scale: 0.7,
        alpha: 0.6,
        duration: rnd.between(1200, 2200),
        yoyo: true,
        repeat: -1,
        delay: rnd.between(0, 1500),
        ease: 'Sine.easeInOut',
      });
    }

    // The moon on the left, away from the Home button at the top right: a glowing crescent.
    const mx = w * 0.2;
    const my = h * 0.24;
    const mr = Math.min(w, h) * 0.09;
    for (const [k, a] of [
      [2.3, 0.04],
      [1.8, 0.06],
      [1.4, 0.08],
    ])
      this.add.circle(mx, my, mr * k, NIGHT.glow, a);
    // The crescent: the rim of the moon where a second circle does not cover it, then back along that circle.
    const bx = mx + mr * 0.45;
    const by = my - mr * 0.25;
    const br = mr * 0.88;
    const inBite = (x, y) => Math.hypot(x - bx, y - by) < br;
    const outer = [];
    const inner = [];
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      outer.push({ x: mx + Math.cos(a) * mr, y: my + Math.sin(a) * mr });
      inner.push({ x: bx + Math.cos(a) * br, y: by + Math.sin(a) * br });
    }
    // Start the rim where it leaves the bite, so the outline runs in one piece.
    const start = outer.findIndex(
      (p, i) => inBite(p.x, p.y) && !inBite(outer[(i + 1) % 180].x, outer[(i + 1) % 180].y),
    );
    const rim = [];
    for (let i = 1; i <= 180; i++) {
      const p = outer[(start + i) % 180];
      if (!inBite(p.x, p.y)) rim.push(p);
    }
    const insideMoon = (p) => Math.hypot(p.x - mx, p.y - my) <= mr;
    const last = rim.at(-1);
    let k = inner.reduce(
      (best, p, i) =>
        Math.hypot(p.x - last.x, p.y - last.y) < Math.hypot(inner[best].x - last.x, inner[best].y - last.y) ? i : best,
      0,
    );
    const edge = [];
    // Walk the bite circle backwards (the way that stays inside the moon) to the start of the rim.
    const step = insideMoon(inner[(k + 179) % 180]) ? 179 : 1;
    for (let n = 0; n < 180; n++) {
      k = (k + step) % 180;
      if (!insideMoon(inner[k])) break;
      edge.push(inner[k]);
    }
    const moon = this.add.graphics();
    moon.fillStyle(NIGHT.moon, 1);
    moon.fillPoints([...rim, ...edge], true);

    // A shooting star now and then.
    this.time.addEvent({ delay: SHOOTING_MS, loop: true, callback: () => this.shootingStar(w, h, rnd) });

    // The meadow: a far hill and a near one.
    const back = this.add.graphics();
    back.fillStyle(NIGHT.hillBack, 1);
    back.fillEllipse(w * 0.15, h * 0.86, w * 0.9, h * 0.5);
    back.fillEllipse(w * 0.85, h * 0.88, w * 0.9, h * 0.46);

    // The friend asleep, standing. Its legs stand in the grass of the near hill.
    const s = Math.min(w / 1280, h / 720);
    const ground = h * 0.8;
    const cx = w * 0.52;
    const piko = friend(this, cx, ground + 6 * s, { animal: app.friend().animal, scale: 1.1 * s, asleep: true });
    // Slow breathing.
    for (const [who, d] of [[piko, 700]])
      this.tweens.add({
        targets: who.body,
        scaleY: 1.03,
        y: -2,
        duration: 1800,
        yoyo: true,
        repeat: -1,
        delay: d,
        ease: 'Sine.easeInOut',
      });

    const front = this.add.graphics();
    front.fillStyle(NIGHT.hillFront, 1);
    const top = ground + 40 * s; // the legs stand in the grass, the bodies show
    front.fillEllipse(w * 0.5, top + h * 0.4, w * 1.6, h * 0.8);
    front.fillStyle(NIGHT.grass, 1);
    for (let x = -10; x < w + 10; x += 22)
      front.fillTriangle(x, top + 12 * s, x + 9, top - (8 + rnd.between(0, 12)) * s, x + 18, top + 12 * s);

    // Little "z" rise from the friend's head, one after another.
    const zx = piko.x + 80 * s;
    const zy = piko.y - 220 * s;
    this.time.addEvent({ delay: 1100, loop: true, startAt: 900, callback: () => this.zee(zx, zy, s) });
  }

  zee(x, y, s) {
    const z = this.add
      .text(x, y, 'z', {
        fontFamily: 'Arial Rounded MT Bold, Arial, sans-serif',
        fontSize: `${Math.round(40 * s)}px`,
        fontStyle: 'bold',
        color: '#fff7d6',
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({ targets: z, x: x + 50 * s, y: y - 110 * s, scale: 1.6, duration: 2600, ease: 'Sine.easeOut' });
    this.tweens.add({
      targets: z,
      alpha: { from: 0, to: 1 },
      duration: 600,
      yoyo: true,
      hold: 1200,
      onComplete: () => z.destroy(),
    });
  }

  shootingStar(w, h, rnd) {
    const x = rnd.between(w * 0.35, w * 0.9);
    const y = rnd.between(h * 0.05, h * 0.25);
    const line = this.add.rectangle(x, y, 90, 3, NIGHT.star, 1).setOrigin(0, 0.5).setAngle(155).setAlpha(0);
    this.tweens.add({
      targets: line,
      x: x - 260,
      y: y + 120,
      alpha: { from: 1, to: 0 },
      duration: 900,
      ease: 'Quad.easeIn',
      onComplete: () => line.destroy(),
    });
  }
}
