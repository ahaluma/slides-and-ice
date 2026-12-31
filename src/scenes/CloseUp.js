import Phaser from '../phaser.js';
import { app } from '../app.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speak, stopSpeech } from '../core/i18n.js';
import { HelpLadder, HELP, IDLE_MS } from '../core/help.js';
import { STAGE } from '../obstacles/stage.js';
import { stageView, isUpright } from '../core/view.js';
import { WORK } from '../obstacles/work.js';
import { slideUse } from '../playthings/slide/shapes.js';
import { slideKeys } from '../view/slideart.js';
import * as paint from '../view/paint.js';
import * as land from '../view/landpaint.js';
import { shirtColor } from '../view/face.js';
import { lengthOf, pointAt } from '../core/maplayout.js';
import { tapButton } from '../view/tapbutton.js';
import { isTap } from '../core/tap.js';
import { nearest } from '../core/drop.js';
import { hastyNow, HASTY } from '../core/traps.js';
import { MEADOW, BACKDROP } from '../core/corners.js';
import { farKey, sceneryKey } from '../view/sceneryart.js';
import { BACKGROUNDS } from '../view/place.js';

/** What lies over what in a close-up, from the back to the front. */
/** How far a thing taken with a finger rides over the fingertip, in page pixels (about a finger and a half). */
export const LIFT = 64;

export const Z = {
  sky: 0,
  slide: 10,
  rider: 12,
  slideFront: 14,
  inside: 20,
  leaf: 21,
  frame: 22,
  machine: 30,
  tube: 31,
  glass: 32,
  slot: 33,
  shown: 34,
  ball: 40,
  basket: 41,
  figure: 45,
  compare: 55,
  sign: 58,
  drag: 60,
};
const { LAND } = land;
const SKY = { top: BACKGROUNDS.skyTop, middle: 0xc2e9fb, low: BACKGROUNDS.skyLow };
export const CHILD = 0.7; // size of the child's figure in a close-up; the friend is just as big
export const SMALL = 0.42; // how much smaller both are on the slide, which stands further back
// The way back to the map, in screen pixels from the top left corner: a little in from the edge,
// where the hand that holds a phone rests, and far from the Home button (top right).
export const BACK = { x: 140, y: 130, scale: 0.33 };
// The help button: beside the way back, in the sky where nothing of the obstacle lies. It is there once the child has solved this kind of obstacle
// and the controls no longer show themselves at the start. A tap shows them once more.
export const HELP_BUTTON = { x: 260, y: 130, scale: 0.3 };
const IDLE = IDLE_MS; // so long without a move, and Piko helps one level more
const FLIGHT = 260; // so long a tapped thing flies to its place (ms)
const FINGER = 56; // a tap this close to a glowing place means that place, however small it is
const WIDEN = 700; // so long the camera takes to show the whole stage (ms)
const HASTY_REST = 1.6; // after hasty play, the rest after a wrong answer is this much longer

/**
 * What every close-up of an obstacle has in common: the stage with sky and hills, the child and
 * Piko, the slide behind the obstacle and the ride down it, the help ladder with Piko's hand and
 * the way back to the map, and the steps for the director.
 *
 * An obstacle's scene extends this and adds its own thing: what it draws, what the child does
 * with it, and what each level of help looks like there (`showSteps`, `pikoTries`, `rescue`).
 *
 * Started by the map with { task, obstacle, round, onDone, onLeave }: `onDone` runs after the
 * slide, `onLeave` when the child goes back to the map to take another way.
 */
export class CloseUp extends Phaser.Scene {
  /**
   * While something plays, nothing can be touched. When it ends, the child can answer: the
   * round's answer clock starts (core/round.js, `ready`).
   */
  get busy() {
    return this.isBusy ?? false;
  }

  set busy(value) {
    const was = this.isBusy;
    this.isBusy = Boolean(value);
    if (was && !this.isBusy) this.round?.ready();
  }

  /**
   * How long the pieces rest after a wrong answer. Longer when the child plays hastily (fast wrong
   * answers, taps while the question plays), so trying one after another pays even less.
   */
  restMs(base) {
    const now = this.round?.active;
    const hasty = (now?.fastWrong ?? 0) >= HASTY.fastWrong || hastyNow(app.learner?.history ?? []);
    return hasty ? Math.round(base * HASTY_REST) : base;
  }

  init(data) {
    Object.assign(this, {
      task: data.task,
      obstacle: data.obstacle,
      round: data.round,
      onDone: data.onDone,
      onLeave: data.onLeave,
      scenery: data.scenery ?? MEADOW,
    });
  }

  /** Call first in create(): the state every close-up has. */
  setStage() {
    this.busy = true; // while something plays, nothing can be touched (but the way back)
    this.leaving = false;
    this.whole = false; // held upright: does the camera show the whole stage already (`showAll`)?
    this.kind = this.obstacle.slide ?? 'wave';
    this.use = slideUse(this.kind);
    this.back = null;
    this.offered = false;
    this.result = null;
    this.arrow = this.pointer = null;
    this.chosen = null; // the thing the child tapped, while its places glow: { thing, spots, glow }
    this.carried = new Set(); // things that fly to their place after a tap
    // Does the child still learn how this obstacle is played? Then its parts light up at the
    // start and an arrow shows where the next thing goes (see core/controls.js). Piko's help
    // brings the arrow back.
    this.guide = app.needsGuide(this.obstacle.kind);
    this.tour = []; // the parts that light up, kept for the help button (see `showControls`)
    this.helpButton = null;
    this.help = new HelpLadder({
      idleMs: IDLE,
      canFail: this.round.canAvoid(),
      onLevel: (level) => this.giveHelp(level),
    });
  }

  /** Call last in create(): the camera, and the picture fades in. */
  raiseCurtain() {
    this.addBack();
    // A child who knows the controls does not wait for them at the start; the button shows them on wish.
    if (!this.guide) this.addHelpButton();
    // A tap while the question or an animation plays: a sign of hasty play (core/traps.js).
    this.input.on('pointerdown', () => {
      if (this.busy && !this.leaving) this.round?.tapEarly();
    });
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this));
    this.cameras.main.fadeIn(250, 116, 198, 242);
  }

  /** Is the child holding something? Then Piko waits with his help. */
  holding() {
    return false;
  }

  update(time, delta) {
    if (!this.busy && !this.holding()) this.help.tick(delta);
  }

  /** The part of the stage the child plays in, for a screen held upright (obstacles/work.js). */
  get work() {
    return this.whole ? null : WORK[this.scene.key];
  }

  /**
   * In landscape the stage is always whole on the screen, in the middle; held upright the camera
   * stays with the part the child plays in until the way is open (`showAll`). The backdrop fills
   * the rest.
   */
  fitCamera() {
    const cam = this.cameras.main;
    const view = stageView(this.scale, STAGE, this.work);
    cam.panEffect.reset();
    cam.zoomEffect.reset();
    cam.setZoom(view.zoom);
    cam.centerOn(view.x, view.y);
    // The way back keeps its place under the home button, however wide the screen is.
    const at = (p) => [
      view.x + (p.x - this.scale.width / 2) / cam.zoom,
      view.y + (p.y - this.scale.height / 2) / cam.zoom,
    ];
    this.back?.setPosition(...at(BACK)).setScale(BACK.scale / cam.zoom);
    this.helpButton?.setPosition(...at(HELP_BUTTON)).setScale(HELP_BUTTON.scale / cam.zoom);
  }

  /**
   * The obstacle is solved: held upright, the camera steps back until the whole stage shows, the
   * door or the bridge and the slide with it. In landscape it shows already.
   */
  showAll() {
    return {
      name: 'show the whole stage',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          const was = this.whole;
          this.whole = true;
          if (was || !isUpright(this.scale)) return resolve();
          this.back?.setVisible(false);
          this.helpButton?.setVisible(false);
          const view = stageView(this.scale, STAGE);
          const cam = this.cameras.main;
          cam.pan(view.x, view.y, WIDEN, 'Sine.easeInOut', true);
          cam.zoomTo(view.zoom, WIDEN, 'Sine.easeInOut', true);
          this.time.delayedCall(WIDEN, resolve);
        }),
    };
  }

  // ---------- drawing ----------

  /**
   * Sky, sun, clouds, the far layer, the middle hills and trees (see `BACKDROP`). The ground in
   * front is the obstacle's own. Nothing here moves and nothing can be tapped.
   */
  drawLandscape() {
    const set = BACKDROP[this.scenery] ?? BACKDROP[MEADOW];
    const far = 2600;
    // The sky: deep blue above, warm and light where it meets the hills.
    const sky = this.add.graphics().setDepth(Z.sky);
    sky.fillStyle(SKY.top, 1);
    sky.fillRect(-far, -1500, 2 * far + STAGE.width, 1500);
    sky.fillGradientStyle(SKY.top, SKY.top, SKY.middle, SKY.middle, 1);
    sky.fillRect(-far, 0, 2 * far + STAGE.width, 250);
    sky.fillGradientStyle(SKY.middle, SKY.middle, SKY.low, SKY.low, 1);
    sky.fillRect(-far, 250, 2 * far + STAGE.width, 270);
    paint.sun(this, 1090, 128, 1).setDepth(Z.sky);
    // The rainbow on the far horizon (only where a scene asks for it): behind every hill, so only its bow shows.
    if (this.farRainbow) {
      const { x, radius, top } = this.farRainbow;
      this.add
        .image(x, top + (310 * radius) / 300, sceneryKey('rainbow'))
        .setOrigin(0.5, 1)
        .setScale((0.5 * radius) / 300)
        .setDepth(Z.sky);
    }
    // The far layer: pale hills, and on them the corner's own things as pale shapes.
    if (set.peaks)
      for (const [x, y, s] of [
        [230, 548, 1.5],
        [1120, 548, 1.1],
        [-420, 560, 1.3],
        [1760, 560, 1.4],
      ])
        this.add
          .image(x, y, sceneryKey('peak'))
          .setOrigin(0.5, 1)
          .setScale(0.5 * s)
          .setAlpha(0.6)
          .setDepth(Z.sky);
    for (const [x, y, s, kind] of [
      [170, 128, 1.15, 'cloud'],
      [585, 74, 0.8, 'wisp'],
      [880, 168, 0.62, 'cloud'],
      [360, 268, 0.5, 'wisp'],
      [-260, 170, 1.2, 'cloud'],
      [1500, 190, 1.1, 'cloud'],
    ])
      paint[kind](this, x, y, s).setAlpha(0.95).setDepth(Z.sky);
    this.paintLand('far', LAND.back, 270, (c) => land.farLand(c, set.hill));
    for (const [picture, x, y, s, flip] of set.far)
      this.add
        .image(x, y, farKey(picture))
        .setOrigin(0.5, 1)
        .setScale(0.5 * s)
        .setFlipX(Boolean(flip))
        .setAlpha(0.85)
        .setDepth(Z.sky);
    // The middle layer, and the ground the obstacle draws on.
    this.paintLand('mid', LAND.mid, LAND.low - LAND.mid, (c) => land.midLand(c, set.mid));
    const g = this.add.graphics().setDepth(Z.sky);
    g.fillStyle(set.mid[1], 1);
    g.fillRect(-far, LAND.low - 1, 2 * far + STAGE.width, 1200);
    // They stand behind the ground in front, which every scene paints after this.
    const trees = [
      ['pine', -160, 542, 0.9],
      ['tree', 1420, 542, 0.9],
      ['bush', 1560, 540, 1],
    ];
    if (set.trees) trees.push(['tree', 60, 541, 0.8], ['pine', 300, 536, 0.6], ['tree', 470, 540, 0.55]);
    for (const [kind, x, y, s] of trees) paint[kind](this, x, y, s).setDepth(Z.sky);
    return g;
  }

  /** Paints a layer of the land (view/landpaint.js), as wide as any screen, from `y` down. The picture goes with the scene. */
  paintLand(name, y, height, paintIt) {
    const key = `land-${this.scene.key}-${name}`;
    this.events.once('shutdown', () => this.textures.exists(key) && this.textures.remove(key));
    return land.paintPicture(this, key, { x: LAND.x, y, width: LAND.width, height }, Z.sky, paintIt);
  }

  /** The meadow in front with the sandy way from the left up to `to`: before an automat, and at the shop. */
  drawMeadow(to, height = 58) {
    const g = this.drawLandscape();
    // Below the painted land the meadow goes on in one colour (a very high screen).
    g.fillStyle(0x4ea84b, 1);
    g.fillRect(-2600, LAND.low - 1, 5200 + STAGE.width, 1200);
    this.paintLand('ground', LAND.ground, LAND.low - LAND.ground, (c) =>
      land.meadowGround(c, to, { y: STAGE.ground - 22, height }),
    );
  }

  /**
   * The meadow in front, the river between the banks `left` and `right`, the earth under the grass
   * and the sandy way to the bridge and from it to the slide. Shared by the bridges over a river.
   */
  drawRiver({ left, right }) {
    this.drawDeep(this.drawLandscape(), left, right);
    this.paintLand('ground', LAND.ground, LAND.low - LAND.ground, (c) =>
      land.riverGround(c, { left, right }, STAGE.ground),
    );
  }

  /** Below the painted land, on a very high screen: the earth goes on, and the water from `left` to `right`. */
  drawDeep(g, left, right) {
    g.fillStyle(0x8a5a2f, 1);
    g.fillRect(-2600, LAND.low - 1, 5200 + STAGE.width, 1200);
    g.fillStyle(0x2f8fe0, 1);
    // The banks reach 8 px over the edges (view/landpaint.js, `riverGround`).
    g.fillRect(left + 8, LAND.low - 1, right - left - 16, 1200);
  }

  /** The two posts, the ropes between them and the beam the deck lies on, at `deck`. */
  drawRails(left, right, deck) {
    const ground = STAGE.ground;
    const g = this.add.graphics().setDepth(Z.inside);
    for (const x of [left + 5, right - 5]) {
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(x - 9, ground - 120, 18, 142, 7);
      g.fillStyle(0xe7b077, 1);
      g.fillCircle(x, ground - 120, 12);
    }
    g.lineStyle(7, 0xc98a4c, 1);
    for (const [y, sag] of [
      [ground - 102, 30],
      [ground - 67, 26],
    ])
      g.strokePoints(
        paint.curve(
          { x: left + 5, y },
          { x: left + 180, y: y + sag },
          { x: right - 180, y: y + sag },
          { x: right - 5, y },
        ),
        false,
      );
    g.fillStyle(0x8a5a2f, 1);
    g.fillRoundedRect(left - 5, deck, right - left + 10, 10, 5);
    return g;
  }

  drawSlide() {
    const keys = slideKeys(this.kind);
    this.add.image(this.slideAt.x, this.slideAt.y, keys.back).setOrigin(0).setScale(0.5).setDepth(Z.slide);
    if (keys.front)
      this.add.image(this.slideAt.x, this.slideAt.y, keys.front).setOrigin(0).setScale(0.5).setDepth(Z.slideFront);
  }

  placeFigures() {
    const scale = this.figuresAt.figures ?? CHILD;
    // The friend first: where the two stand close together, the child is in front.
    this.piko = paint
      .friend(this, this.figuresAt.piko.x, this.figuresAt.piko.y, {
        scale,
        animal: app.friend().animal,
      })
      .setDepth(Z.figure);
    this.child = paint
      .child(this, this.figuresAt.child.x, this.figuresAt.child.y, {
        scale,
        shirt: shirtColor(app.guest ? null : app.profile?.avatar),
      })
      .setDepth(Z.figure);
  }

  // ---------- signs and help ----------

  /** Takes away what points at something. An obstacle with more signs adds its own. */
  clearSigns() {
    this.unchoose();
    this.arrow?.destroy();
    this.pointer?.destroy();
    this.arrow = this.pointer = null;
  }

  /** The parts light up one after another, while the child still learns the controls. */
  lightUp(spots) {
    this.tour.push(...spots);
    return this.guide ? spots.map(([x, y, r]) => this.light(x, y, r)) : [];
  }

  light(x, y, r) {
    return {
      name: 'light',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          const g = this.add.graphics({ x, y }).setDepth(Z.sign).setAlpha(0);
          g.fillStyle(0xffe45c, 0.55);
          g.fillCircle(0, 0, r);
          g.lineStyle(8, 0xffffff, 0.9);
          g.strokeCircle(0, 0, r);
          sfx.tap();
          this.tweens.add({
            targets: g,
            alpha: 1,
            scale: { from: 0.7, to: 1.08 },
            duration: 300,
            yoyo: true,
            hold: 160,
            onComplete: () => (g.destroy(), resolve()),
          });
        }),
    };
  }

  giveHelp(level) {
    this.round.helped(level);
    this.guide = true;
    this.busy = true;
    this.clearSigns();
    const steps = {
      [HELP.HINT]: () => this.showSteps(),
      [HELP.TRY]: () => this.pikoTries(),
      [HELP.SOLVE]: () => this.rescue(),
      [HELP.AVOID]: () => this.otherWay(),
    }[level]();
    director.play([...steps, () => (this.busy = false)]);
  }

  /** A hand without the bobbing of the map's hand: the scene moves it. */
  hand(x, y) {
    const h = paint.hand(this, x, y).setDepth(Z.drag + 1);
    this.tweens.killTweensOf(h);
    return h.setPosition(x, y);
  }

  /** A bobbing hand that stays until the child does something. */
  pointAt(x, y) {
    this.pointer?.destroy();
    this.pointer = paint.hand(this, x, y).setDepth(Z.drag + 1);
  }

  /** The way back to the map is always there: the child may look at an obstacle and decide to go another way. */
  /**
   * Things the child drags: a scene calls this once and has `pickUp(thing)` and
   * `letGo(thing, pointer)`. While a thing is in the hand (`thing.held`, or `this.held` for
   * scenes that keep one thing in the hand) it follows the finger.
   *
   * With `lift`, a thing taken with a finger rides well over the fingertip, so the finger does
   * not hide it and the child sees where it goes. A mouse does not hide anything: there it stays.
   *
   * Dragging is never needed: a tap is enough (see `tapped`).
   */
  dragInput({ lift = false } = {}) {
    const inHand = (thing) => thing.held || thing === this.held;
    const rise = (pointer) =>
      lift && pointer.wasTouch ? LIFT / (this.game.canvas.getBoundingClientRect().width / this.scale.width || 1) : 0;
    this.input.on('dragstart', (pointer, thing) => {
      // While a tapped thing flies, a scene that keeps one thing in the hand takes no second one.
      if (this.carried.has(thing) || this.carried.has(this.held)) return;
      this.pickUp(thing, pointer);
      if (inHand(thing)) this.unchoose();
      thing.strayed = 0;
      thing.lift = inHand(thing) ? rise(pointer) : 0;
      if (thing.lift) thing.y -= thing.lift;
    });
    this.input.on('drag', (pointer, thing, x, y) => {
      if (!inHand(thing) || this.carried.has(thing)) return;
      thing.strayed = Math.max(thing.strayed, Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY));
      thing.setPosition(x, y - (thing.lift ?? 0));
      this.aim(thing);
    });
    this.input.on('dragend', (pointer, thing) => {
      if (this.carried.has(thing)) return;
      this.aim(null);
      if (inHand(thing) && this.wasTap(pointer, thing.strayed) && this.tapped(thing)) return;
      this.letGo(thing, pointer);
    });
    // After a tap on a thing with several places: the next tap says which place.
    this.input.on('pointerdown', (pointer) => this.tapPlace(pointer.worldX, pointer.worldY));
  }

  /** Did the finger only touch, without going anywhere on the way (`strayed`: how far it went at most)? */
  wasTap(pointer, strayed = 0) {
    const down = { time: pointer.downTime, x: pointer.downX, y: pointer.downY };
    return isTap(down, { time: pointer.upTime, x: pointer.downX + strayed, y: pointer.downY });
  }

  /**
   * Where a tapped thing may go: [{ x, y, r }], every place that is open, right or wrong, with
   * the size of its glow; `to` where the thing itself is let go, when that is not its middle;
   * `hit(x, y)` when a tap further away means it too (the card behind a socket).
   * Without places a tap is the scene's own (a cup, an egg basket) or does nothing.
   */
  tapSpots() {
    return [];
  }

  /**
   * A small finger taps better than it drags. With one place, a tapped thing flies there by
   * itself; with several, it lights up with all of its places, and a tap on one sends it there.
   * What happens there is what happens after a drag: `letGo` judges it. Which place is right
   * is never shown. Returns false when a tap means nothing special here.
   */
  tapped(thing) {
    const spots = this.busy || this.resting ? [] : this.tapSpots(thing);
    if (!spots.length) return false;
    if (spots.length === 1) this.carry(thing, spots[0]);
    else {
      this.putBack(thing);
      this.choose(thing, spots);
    }
    return true;
  }

  /** A tapped thing goes back to where it lay: let go there, it is on no place, and that is no mistake. */
  putBack(thing) {
    this.letGo(thing);
  }

  /** The thing in the hand flies to `spot` and is let go there. */
  carry(thing, spot) {
    const { x, y } = spot.to ?? spot;
    this.carried.add(thing);
    const flight = this.tweens.add({
      targets: thing,
      x,
      y,
      duration: FLIGHT,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        // Something took it out of the hand meanwhile (the button was pressed): it is not ours any more.
        if (!(thing.held || thing === this.held)) {
          flight.stop();
          this.carried.delete(thing);
        } else this.follow?.(thing);
      },
      onComplete: () => {
        this.carried.delete(thing);
        this.letGo(thing);
      },
    });
  }

  /** The tapped thing and its places glow until the next tap. */
  choose(thing, spots) {
    this.unchoose();
    const glow = spots.map((s) => {
      const g = this.add.graphics({ x: s.x, y: s.y }).setDepth(Z.shown + 0.5);
      // Only a ring: a filled light would change the colour a place shows.
      g.lineStyle(14, 0xffffff, 0.95);
      g.strokeCircle(0, 0, s.r);
      g.lineStyle(7, 0xffb300, 1);
      g.strokeCircle(0, 0, s.r);
      return g;
    });
    this.tweens.add({ targets: [...glow], scale: 0.86, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // A light behind the thing itself; it goes with the thing back to its place.
    const box = thing.getBounds();
    const ring = this.add.graphics().setDepth(Z.ball - 0.5);
    const [w, h] = [box.width + 16, box.height + 16];
    const round = Math.min(w, h) * 0.3;
    ring.fillStyle(0xffd83d, 0.9);
    ring.fillRoundedRect(-w / 2, -h / 2, w, h, round);
    ring.lineStyle(6, 0xffffff, 0.95);
    ring.strokeRoundedRect(-w / 2, -h / 2, w, h, round);
    const stay = () => {
      const b = thing.active && thing.getBounds();
      if (b) ring.setPosition(b.centerX, b.centerY);
    };
    stay();
    this.tweens.add({ targets: ring, scale: 1.08, duration: 420, yoyo: true, repeat: -1, onUpdate: stay });
    this.chosen = { thing, spots, glow: [...glow, ring] };
  }

  unchoose() {
    if (!this.chosen) return;
    for (const g of this.chosen.glow) {
      this.tweens.killTweensOf(g);
      g.destroy();
    }
    this.chosen = null;
  }

  /** A tap while a thing is chosen: on one of its places, it goes there; anywhere else it is not chosen any more. */
  tapPlace(x, y) {
    if (!this.chosen) return;
    const { thing, spots } = this.chosen;
    const spot = spots.find((s) => s.hit?.(x, y)) ?? nearest(spots, x, y, Math.max(FINGER, ...spots.map((s) => s.r)));
    this.unchoose();
    if (!spot || this.busy || this.resting || !thing.active) return;
    this.pickUp(thing);
    if (thing.held || thing === this.held) this.carry(thing, spot);
  }

  /**
   * While a thing is in the hand, the place that would take it if it were let go right now glows,
   * as the plates of the cookie tray do: the child sees where it lands before letting go. A scene
   * with more than one place says which with `aimOf(thing)`: { x, y, r } of the place, or null.
   */
  aim(thing) {
    const spot = thing && !this.busy && !this.resting ? (this.aimOf?.(thing) ?? null) : null;
    const key = spot ? `${Math.round(spot.x)},${Math.round(spot.y)}` : null;
    if (key === this.aimKey) return;
    this.aimKey = key;
    this.aimGlow?.destroy();
    this.aimGlow = null;
    if (!spot) return;
    const g = this.add.graphics({ x: spot.x, y: spot.y }).setDepth(Z.shown + 0.5);
    g.fillStyle(0xffe45c, 0.45);
    g.fillCircle(0, 0, spot.r);
    g.lineStyle(6, 0xffffff, 0.95);
    g.strokeCircle(0, 0, spot.r);
    this.tweens.add({ targets: g, scale: { from: 0.85, to: 1 }, duration: 140, ease: 'Quad.easeOut' });
    this.aimGlow = g;
  }

  /**
   * The help button: a tap shows the controls once, as at the start of the first plays: the parts
   * light up one after another, and the arrow shows where the next thing goes. Only when nothing
   * plays and the child holds nothing.
   */
  addHelpButton() {
    this.helpButton = this.add
      .image(HELP_BUTTON.x, HELP_BUTTON.y, 'door-help')
      .setScale(HELP_BUTTON.scale)
      .setDepth(Z.sign);
    tapButton(this, this.helpButton, () => this.showControls());
  }

  showControls() {
    if (this.busy || this.leaving || this.holding() || this.round.phase !== 'obstacle') return;
    sfx.tap();
    this.help.activity();
    this.busy = true;
    this.clearSigns();
    this.guide = true; // from now on the arrow shows the way in this play, as for a child who learns
    director.play([
      this.wait(150),
      ...this.tour.map(([x, y, r]) => this.light(x, y, r)),
      ...this.tourExtras(),
      () => this.pointTheWay(),
      () => (this.busy = false),
    ]);
  }

  /** What else the help button shows after the lights (a bridge's plan, a magic machine at work). */
  tourExtras() {
    return [];
  }

  /** The arrow at the place where the next thing goes. Each obstacle has its own. */
  pointTheWay() {
    this.pointArrow?.();
  }

  addBack() {
    this.back = this.add.image(BACK.x, BACK.y, 'door-back').setScale(BACK.scale).setDepth(Z.sign);
    // Only a real tap: a thumb that rests on it while holding the phone does not count. It sinks at
    // once when touched and goes when the finger lets go (view/tapbutton.js).
    tapButton(this, this.back, () => this.goBack());
  }

  /** Level 4, where there is another way: Piko offers it, and his hand points at the way back. The child may go, or stay and try on. */
  otherWay() {
    // Offered once in words; after that only the hand reminds.
    const steps = this.offered ? [] : [this.say('piko.otherWay')];
    this.offered = true;
    return [
      ...steps,
      () => {
        this.tweens.add({
          targets: this.back,
          scale: this.back.scale * 1.25,
          duration: 260,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
        });
        this.pointAt(this.back.x, this.back.y - 34);
      },
    ];
  }

  /**
   * The child leaves the obstacle closed and goes back to the map. This works at any time while
   * the obstacle is open, also while Piko shows or tries something: whatever plays is cut off.
   * (It used to wait until nothing played, so a tap during Piko's help was lost.)
   */
  goBack() {
    if (this.leaving || this.round.phase !== 'obstacle') return;
    this.leaving = true;
    this.busy = true;
    director.clear();
    stopSpeech();
    sfx.tap();
    this.round.leave();
    this.close(this.onLeave);
  }

  // ---------- the open way: to the slide and down ----------

  /** Both come out behind the obstacle, smaller because the slide stands further back, climb up and slide down. */
  slideSteps() {
    const at = (p) => ({ x: this.slideAt.x + p.x, y: this.slideAt.y + p.y });
    const { climb, rides, land, hidden } = this.use;
    const base = at({ x: climb.x, y: climb.base });
    const top = at({ x: climb.x, y: climb.top });
    const sand = at(land);
    const way = rides[0].map(at); // both take it, unless the slide has a chute for each
    const climbUp = [
      () => {
        this.back?.setVisible(false);
        this.helpButton?.setVisible(false);
        this.child
          .setScale(CHILD * SMALL)
          .setPosition(base.x, base.y)
          .setDepth(Z.rider + 1)
          .setAlpha(1);
        this.piko
          .setScale(CHILD * SMALL)
          .setPosition(base.x, base.y)
          .setDepth(Z.rider)
          .setAlpha(0);
      },
      this.together({
        targets: this.child,
        y: top.y,
        duration: 1000,
        ease: 'Sine.easeInOut',
        onUpdate: () => this.stepSound(),
      }),
    ];
    // Behind the last obstacle the slide lands at the ice-cream cart: the ride goes on there.
    if (this.round.isLast()) return [...climbUp, () => this.leave(true)];
    return [
      ...climbUp,
      () => this.piko.setAlpha(1),
      this.ride(this.child, way, hidden, this.piko, rides[1]?.map(at) ?? way, top),
      // On the sand: one happy hop each, a little apart.
      () => {
        this.child.setPosition(sand.x + 14, sand.y).setAngle(0);
        this.piko.setPosition(sand.x - 24, sand.y).setAngle(0);
      },
      this.together({
        targets: [this.child.body, this.piko.body],
        y: '-=50',
        duration: 190,
        yoyo: true,
        repeat: 1,
        ease: 'Quad.easeOut',
      }),
      this.wait(450),
      () => this.leave(),
    ];
  }

  stepSound() {
    const now = this.time.now;
    if (now - (this.lastStep ?? 0) < 170) return;
    this.lastStep = now;
    sfx.step();
  }

  /** Walks one figure, and a second one behind it. */
  move(first, { x, duration, bob = 0 }, second, { x: x2, delay }) {
    return {
      name: 'walk to the door',
      limit: duration * 3 + 4000,
      run: () =>
        new Promise((resolve) => {
          const rest = first.body.y;
          this.tweens.add({
            targets: first,
            x,
            duration,
            onUpdate: (tween) => {
              first.body.y = rest - Math.abs(Math.sin(tween.progress * 18)) * bob;
              this.stepSound();
            },
            onComplete: () => (first.body.y = rest),
          });
          this.tweens.add({ targets: second, x: x2, delay, duration, onComplete: resolve });
        }),
    };
  }

  /**
   * The child slides down its chute; Piko climbs up meanwhile and slides after it (on the double
   * slide he has his own chute). In a tunnel a rider is out of sight.
   */
  ride(child, way, hidden, piko, pikoWay, top) {
    const along = (figure, points, delay, done) => {
      const total = lengthOf(points);
      const state = { s: 0 };
      this.tweens.add({
        targets: state,
        s: total,
        delay,
        duration: 700 + total * 2.6,
        ease: 'Quad.easeIn',
        onStart: () => sfx.whee(),
        onUpdate: () => {
          const p = pointAt(points, state.s);
          figure.setPosition(p.x, p.y);
          figure.setAngle(Phaser.Math.Clamp(Phaser.Math.RadToDeg(Math.atan2(p.dy, p.dx)) * 0.35, -22, 22));
          const share = state.s / total;
          figure.setVisible(!(hidden && points === way && share > hidden[0] && share < hidden[1]));
        },
        onComplete: () => (figure.setVisible(true), done?.()),
      });
    };
    return {
      name: 'slide',
      limit: 20000,
      run: () =>
        new Promise((resolve) => {
          along(child, way, 150);
          this.tweens.add({
            targets: piko,
            y: top.y,
            duration: 800,
            ease: 'Sine.easeInOut',
            onComplete: () => along(piko, pikoWay, 100, resolve),
          });
        }),
    };
  }

  /** Back to the map: the way is open. `quick` cuts the fade short, when the ride goes on in the next picture. */
  leave(quick = false) {
    app.recordControl(this.obstacle.kind, this.result);
    this.close(this.onDone, quick ? 120 : 220);
  }

  close(then, ms = 220) {
    this.cameras.main.fadeOut(ms, 143, 211, 244);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.stop();
      then?.(this.result);
    });
  }

  // ---------- steps for the director ----------

  wait(ms) {
    return {
      name: `wait ${ms}`,
      run: () => new Promise((resolve) => this.time.delayedCall(ms, resolve)),
      limit: ms * 3 + 5000,
    };
  }

  /**
   * One tween as a step. `targets` may be a function: it is asked when the step plays, for a
   * thing that is made by an earlier step (Piko's hand in `showSteps`). Given directly, it would
   * be read when the steps are built, before that thing exists, and the tween would move nothing.
   */
  together(config) {
    return {
      name: 'tween',
      limit: (config.duration ?? 300) * 12 + 5000,
      run: () =>
        new Promise((resolve) =>
          this.tweens.add({
            ...config,
            targets: typeof config.targets === 'function' ? config.targets() : config.targets,
            onComplete: resolve,
          }),
        ),
    };
  }

  /** `key` is a key of the language file, or { key, params }. */
  /** A line, in the voice of its speaker (core/voices.js), or of `voice` when given. */
  say(key, voice) {
    return {
      name: `say ${key.key ?? key}`,
      run: () => new Promise((resolve) => speak(key, { voice, onEnd: resolve })),
      limit: 15000,
    };
  }

  /** Where a point of the stage is on the screen, in page pixels (for the browser tests). */
  onScreen(p) {
    if (!p) return null;
    const cam = this.cameras.main;
    const box = this.game.canvas.getBoundingClientRect();
    const k = box.width / this.scale.width;
    return {
      x: box.left + (p.x - cam.worldView.x) * cam.zoom * k,
      y: box.top + (p.y - cam.worldView.y) * cam.zoom * k,
    };
  }
}
