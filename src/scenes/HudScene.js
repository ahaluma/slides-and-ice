import Phaser from '../phaser.js';
import { sfx } from '../core/sfx.js';
import { app } from '../app.js';
import { ensureFullscreen } from '../services/screen.js';
import { nextButton } from '../view/paint.js';
import { pointerTapped } from '../core/tap.js';

/**
 * The Home button. It stands at the top right, away from the way back (top left), and a little
 * in from the corner. The top middle stays free: racks and shelves of the close-ups hang there.
 * It only answers real taps (see core/tap.js), and it needs two: the first makes it grow and
 * pulse, a second within `armMs` leaves the game. A child who taps it by chance just sees it
 * pulse and go small again, and a thumb that rests on it while holding the phone does nothing.
 */
export const HOME = { right: 96, y: 84, r: 46, hit: 62, armMs: 3000 };

/** On top of everything: the Home button, the only control outside the game world. It also counts play time. */
export class HudScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Hud', active: true }); // runs from the start, on top of whatever scene shows
  }

  create() {
    this.played = 0;
    this.next = null;
    this.armed = null;
    this.events.once('shutdown', () => this.flushPlaytime());
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.16);
    g.fillCircle(3, 6, HOME.r);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(0, 0, HOME.r);
    // A little house: roof and walls with a door.
    g.fillStyle(0xef6c57, 1);
    g.fillTriangle(-28, -4, 0, -30, 28, -4);
    g.fillStyle(0x4e8fd9, 1);
    g.fillRoundedRect(-20, -6, 40, 30, 5);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(-6, 6, 12, 18, 3);
    const zone = this.add.zone(0, 0, HOME.hit * 2, HOME.hit * 2).setInteractive({ useHandCursor: true });
    this.home = this.add.container(0, 0, [g, zone]);
    this.placeHome();
    this.scale.on('resize', this.placeHome, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.placeHome, this));
    zone.on('pointerup', (pointer) => pointerTapped(pointer) && this.tapHome());
    // Any other tap brings fullscreen back if the child left it.
    this.input.on('pointerdown', () => ensureFullscreen());
  }

  /** Where the Home button is, in game pixels (for the browser tests). */
  homeAt() {
    return { x: this.home.x, y: this.home.y };
  }

  placeHome() {
    this.home?.setPosition(this.scale.width - HOME.right, HOME.y);
  }

  /** First tap: the button grows and pulses. Second tap while it does: back to the pages. */
  tapHome() {
    sfx.tap();
    if (this.armed) {
      this.disarm();
      app.onExit();
      return;
    }
    this.armed = this.tweens.add({
      targets: this.home,
      scale: 1.3,
      duration: 260,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.armTimer = this.time.delayedCall(HOME.armMs, () => this.disarm());
  }

  disarm() {
    this.armed?.stop();
    this.armed = null;
    this.armTimer?.remove();
    this.armTimer = null;
    this.home?.setScale(1);
  }

  /** End of a round: a big round "next" button (an arrow, no text) at the bottom right. */
  showNext(onNext) {
    this.next?.destroy();
    const place = () => [this.scale.width - 120, this.scale.height - 110];
    const c = nextButton(this, ...place()).setScale(0);
    const zone = this.add.zone(0, 0, 180, 180).setInteractive({ useHandCursor: true });
    c.add(zone);
    zone.once('pointerdown', () => {
      sfx.tap();
      c.destroy();
      this.next = null;
      onNext();
    });
    this.tweens.add({
      targets: c,
      scale: 1,
      duration: 400,
      ease: 'Back.easeOut',
      onComplete: () =>
        c.active &&
        this.tweens.add({ targets: c, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
    });
    this.next = c;
    const move = () => c.active && c.setPosition(...place());
    this.scale.on('resize', move);
    c.once('destroy', () => this.scale.off('resize', move));
  }

  update(_time, delta) {
    // Time only counts while the game is visible.
    if (document.hidden) return;
    this.played += delta;
    if (this.played >= 5000) this.flushPlaytime();
  }

  flushPlaytime() {
    if (this.played > 0) app.addPlaySeconds(this.played / 1000);
    this.played = 0;
  }
}
