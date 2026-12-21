import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speak, speakNumber, digits } from '../core/i18n.js';
import { guessChoice } from '../core/piko.js';
import { createLockers, listen, tapDoor, rescueDoor, REST_MS } from '../obstacles/lockers/logic.js';
import { AT, STAGE, lockerSpots, middle, digitSize } from '../obstacles/lockers/layout.js';
import { doorKey, insideKey } from '../view/lockersart.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const OPEN = 0.12; // how wide a locker door still is when it stands open
const GRIP = 16; // a door can be tapped a little beyond its edge, for small fingers

/**
 * The close-up of the locker wall. A violet wall of lockers stands in front of the door, a digit
 * on every locker door, a speaker on top. Piko says in which locker his backpack is ("in the
 * four"); the child taps that door. The speaker says the number again, as often as the child wants.
 *
 * Right: the locker opens, the backpack is in it and hops to Piko, the door of the village opens,
 * both climb up and slide down.
 * Not right: the locker opens and is empty, it closes again, the speaker says the number once
 * more, and the doors rest for a moment (they are grey), so tapping one door after another does not win.
 *
 * The question is only heard: a round brings this automat only when the device can speak (see the
 * catalog). What is right is decided by obstacles/lockers/logic.js, where things stand by
 * obstacles/lockers/layout.js. Help after a pause or a mistake (core/help.js): Piko's hand taps the
 * speaker and goes along the doors; then Piko points at a door himself (right only about half the
 * time, the child checks it); at the end the right door blinks, or Piko offers another way.
 */
export class LockersScene extends CloseUp {
  constructor() {
    super('Lockers');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.lockers = createLockers(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawWall();
    this.placeFigures();
    this.raiseCurtain();
    this.intro();
  }

  // ---------- drawing ----------

  drawWall() {
    const p = this.task.params;
    const w = AT.wall;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(w.x + w.width / 2, STAGE.ground + 4, w.width + 70, 30);
    this.add
      .image(w.x - 10, w.y - 10, 'lockers-wall')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    this.spots = lockerSpots(p.numbers.length);
    this.doors = p.numbers.map((n, i) => {
      const s = this.spots[i];
      this.add.image(s.x, s.y, insideKey(s)).setOrigin(0).setScale(0.5).setDepth(Z.tube);
      // The door turns on its left edge: it gets narrow when it opens.
      const door = this.add.image(s.x, s.y, doorKey(s)).setOrigin(0).setScale(0.5).setDepth(Z.glass);
      const c = middle(s);
      door.digit = this.add
        .text(c.x, c.y + 6, digits(n), {
          fontFamily: FONT,
          fontSize: `${digitSize(s, n)}px`,
          fontStyle: 'bold',
          color: '#4f339e',
        })
        .setOrigin(0.5)
        .setDepth(Z.slot);
      door.index = i;
      door.number = n;
      door.setInteractive({
        hitArea: new Phaser.Geom.Rectangle(-GRIP * 2, -GRIP * 2, door.width + GRIP * 4, door.height + GRIP * 4),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      door.on('pointerup', () => this.tapped(door));
      return door;
    });
    this.backpack = this.add
      .image(0, 0, 'lockers-backpack')
      .setScale(0.5)
      .setDepth(Z.tube + 0.5)
      .setVisible(false);
    this.speaker = this.add.image(AT.speaker.x, AT.speaker.y, 'lockers-speaker').setScale(0.5).setDepth(Z.slot);
    this.add
      .zone(AT.speaker.x, AT.speaker.y, AT.speaker.r * 3, AT.speaker.r * 3)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.tapSpeaker());
  }

  // ---------- the number ----------

  /** The speaker wobbles and says the number. */
  sayNumber() {
    return {
      name: 'the number',
      limit: 15000,
      run: () =>
        new Promise((resolve) => {
          this.tweens.add({ targets: this.speaker, scale: 0.58, duration: 140, yoyo: true, repeat: 1 });
          speakNumber(this.task.params.target, { voice: 'machine', onEnd: resolve });
        }),
    };
  }

  tapSpeaker() {
    if (this.busy || this.resting || !listen(this.lockers)) return;
    this.busy = true;
    this.clearSigns();
    this.help.activity();
    sfx.tap();
    director.play([this.sayNumber(), () => (this.busy = false)]);
  }

  // ---------- the question shows itself ----------

  /** Piko says where his backpack is; the speaker and the doors light up, and an arrow points at the doors. A child who masters the controls hears only Piko. */
  intro() {
    const w = AT.wall;
    director.play([
      this.wait(450),
      {
        name: 'where is the backpack',
        limit: 15000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.add({ targets: this.piko.body, y: '-=24', duration: 150, yoyo: true, ease: 'Quad.easeOut' });
            speak(
              { key: 'lockers.where', params: { n: { key: `number.${this.task.params.target}` } } },
              { onEnd: resolve },
            );
          }),
      },
      ...this.lightUp([
        [AT.speaker.x, AT.speaker.y, 56],
        [w.x + w.width / 2, w.y + w.height / 2, 220],
      ]),
      () => {
        if (this.guide) this.arrowAtDoors();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtDoors();
  }

  arrowAtDoors() {
    // One small arrow under every column of doors, all alike: a single arrow beside the first door
    // would look like the answer (rule 26).
    const w = AT.wall;
    const columns = [...new Map(this.spots.map((s) => [s.x, s])).values()];
    const arrows = columns.map((s) =>
      this.add
        .image(s.x + s.width / 2, w.y + w.height - 16, 'door-arrow')
        .setOrigin(84 / 90, 0.5)
        .setAngle(-90)
        .setScale(0.38),
    );
    this.arrow = this.add.container(0, 0, arrows).setDepth(Z.sign);
    this.tweens.add({ targets: this.arrow, y: 10, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ---------- the child's hand ----------

  tapped(door) {
    if (this.busy || this.resting) return;
    this.busy = true;
    this.clearSigns();
    this.help.activity();
    sfx.tap();
    const answer = tapDoor(this.lockers, door.index);
    if (answer.open) {
      this.result = this.round.solve();
      director.play([this.openDoor(door, true), this.backpackToPiko(), this.wait(200), ...this.openAndSlide()]);
      return;
    }
    this.round.mistake();
    director.play([
      this.openDoor(door, false),
      {
        name: 'empty',
        limit: 3000,
        run: () => new Promise((resolve) => (sfx.boing(), this.time.delayedCall(700, resolve))),
      },
      this.closeDoor(door),
      this.sayNumber(),
      ...this.rest(),
      () => {
        this.busy = false;
        this.help.mistake();
      },
    ]);
  }

  /** The door swings open; behind the right one is the backpack. */
  openDoor(door, right) {
    return {
      name: 'locker opens',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          const c = middle(this.spots[door.index]);
          if (right) this.backpack.setPosition(c.x, c.y + 10).setVisible(true);
          door.digit.setVisible(false);
          sfx.pop();
          this.tweens.add({
            targets: door,
            scaleX: 0.5 * OPEN,
            duration: 320,
            ease: 'Quad.easeOut',
            onComplete: resolve,
          });
        }),
    };
  }

  closeDoor(door) {
    return {
      name: 'locker closes',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          sfx.tap();
          this.tweens.add({
            targets: door,
            scaleX: 0.5,
            duration: 300,
            ease: 'Bounce.easeOut',
            onComplete: () => {
              door.digit.setVisible(true);
              resolve();
            },
          });
        }),
    };
  }

  /** The backpack hops out of its locker onto Piko's back. */
  backpackToPiko() {
    return {
      name: 'backpack to Piko',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          this.backpack.setDepth(Z.drag);
          const to = { x: this.piko.x - 6, y: this.piko.y - 34 };
          this.tweens.add({ targets: this.backpack, x: to.x, duration: 700, ease: 'Sine.easeInOut' });
          this.tweens.add({
            targets: this.backpack,
            y: { from: this.backpack.y, to: to.y },
            scale: 0.36,
            duration: 700,
            ease: 'Back.easeIn',
          });
          this.time.delayedCall(720, () => {
            sfx.pop();
            this.backpack.setVisible(false);
            this.tweens.add({
              targets: this.piko.body,
              y: '-=30',
              duration: 150,
              yoyo: true,
              repeat: 1,
              ease: 'Quad.easeOut',
              onComplete: resolve,
            });
          });
        }),
    };
  }

  /** After a wrong door the doors are grey for a moment and cannot be tapped. */
  rest() {
    return [
      () => {
        this.resting = true;
        this.doors.forEach((d) => d.setTint(0xb8b2c8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        this.doors.forEach((d) => d.clearTint());
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
    this.doors?.forEach((d) => d.digit.setScale(1));
  }

  /** Level 1: Piko's hand taps the speaker (the number is said once more) and then goes along the doors. It shows the steps, never the door. */
  showSteps() {
    let hand;
    const glide = (x, y, duration) => this.together({ targets: () => hand, x, y, duration, ease: 'Sine.easeInOut' });
    return [
      () => {
        hand = this.hand(AT.speaker.x + 40, AT.speaker.y + 80);
      },
      glide(AT.speaker.x + 4, AT.speaker.y + 6, 700),
      () => {
        this.tweens.add({ targets: hand, y: '-=16', duration: 160, yoyo: true });
        this.lockers.listens += 1;
      },
      this.sayNumber(),
      ...this.spots.map((s) => glide(s.x + s.width / 2 + 4, s.y + s.height / 2 + 10, 420)),
      () => hand.destroy(),
    ];
  }

  /** Level 2: Piko listens once more and points at a door: right only about half the time, so the child checks it. */
  pikoTries() {
    const p = this.task.params;
    const pick = guessChoice(
      p.answer,
      p.numbers.map((_, i) => i).filter((i) => !this.lockers.tried.includes(i) || i === p.answer),
    );
    const s = this.spots[pick];
    return [
      this.say('piko.myTry'),
      this.sayNumber(),
      this.together({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      () => this.pointAt(s.x + s.width / 2, s.y + s.height / 2 + 20),
    ];
  }

  /** Level 3, only where there is no other way: the number once more, and the right door's digit blinks. */
  rescue() {
    const door = this.doors[rescueDoor(this.lockers)];
    return [
      this.sayNumber(),
      () => {
        this.blink = this.tweens.add({
          targets: door.digit,
          scale: { from: 1, to: 1.25 },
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

  /** Where something is on the screen, in page pixels: 'door0'.., 'right' (the right door), 'wrong' (a wrong door), 'speaker', 'back'. */
  screenOf(what) {
    const p = this.task.params;
    if (what === 'right') return this.onScreen(middle(this.spots[p.answer]));
    if (what === 'wrong') return this.onScreen(middle(this.spots[p.answer === 0 ? 1 : 0]));
    if (what.startsWith('door')) return this.onScreen(middle(this.spots[Number(what.slice(4))]));
    if (what === 'back') return this.onScreen(this.back);
    return this.onScreen(AT[what]);
  }
}
