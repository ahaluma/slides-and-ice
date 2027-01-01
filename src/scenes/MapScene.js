import Phaser from '../phaser.js';
import { app } from '../app.js';
import { director } from '../game.js';
import { Round } from '../core/round.js';
import { createRng } from '../core/random.js';
import { speak } from '../core/i18n.js';
import { sfx } from '../core/sfx.js';
import {
  layOut,
  turnPoint,
  placeOf,
  wayPoints,
  routePoints,
  lengthOf,
  pointAt,
  riverOf,
  frameOf,
  viewOf,
  MIN_ZOOM,
  clearance,
} from '../core/maplayout.js';
import * as paint from '../view/paint.js';
import * as land from '../view/landpaint.js';
import { shirtColor } from '../view/face.js';
import { makeTextures, FINE } from '../view/svg.js';
import { doorTextures } from '../view/doorart.js';
import { bubbleTextures } from '../view/bubblesart.js';
import { slideTextures } from '../view/slideart.js';
import { iceTextures, ICE, ICE_SIZE } from '../view/iceart.js';
import { CLOSE_UPS } from './closeups.js';
import { isUpright, SCREEN } from '../core/view.js';
import { CORNER, CORNERS, cornersOf, sceneryOf, animalsOf } from '../core/corners.js';
import { SCENERY, sceneryKey } from '../view/sceneryart.js';
import { sunOf, SUN } from '../core/daylight.js';

const WALK = 300; // pixels per second on the map
const RUN = 430;
const PAST = 120; // how far past a place both stand after the slide
const FOLLOW = 78; // how far Piko stays behind (or runs ahead on the way home)
const MARGIN_X = 500; // how far the scenery reaches beyond the network
const MARGIN_UPRIGHT = 800; // the same held upright, where the network is narrow and a tablet shows more beside it
const MARGIN_Y = 300;
const FADE = 280; // above and below, a screen held upright shows more: the painted ground melts into the meadow
// Things that stand are drawn back to front by their y, which can be far below zero.
const GROUND = -1e6;
const GROUND_PIXELS = 6e6; // at most so big is the painted ground
const LEAST_UPRIGHT = 0.45; // the smallest zoom held upright on a phone (landscape: MIN_ZOOM)
const TAP = 96; // tap radius of a place, in world pixels
const SHOP_SCALE = 0.48; // the shop on the map: a little bigger than a village, so it still stands out
const HALF = 0.5; // the scenery pictures are drawn twice as fine as their size (see makeTextures)
// The far horizon at the top of the screen: a strip of sky with far hills, and the rainbow
// rising behind them. It is drawn far outside the map (`at`) and shown by a camera of its own.
// `height`: the strip as drawn; on the screen it takes `part` of the height, between `min` and `max` pixels.
const HORIZON = {
  at: { x: -60000, y: -60000 },
  height: 118,
  line: 104, // so far down the hills are solid; below they melt into the map
  part: 0.164,
  min: 61,
  max: 127,
  rainbow: { x: -170, radius: 250, top: 8 },
  // The sun (core/daylight.js) goes through this sky: how high its middle stands when it rises
  // and sets (half behind the far hills), and at noon.
  sun: { low: 58, high: 32 },
  z: { sky: 0, rainbow: 1, sun: 2, light: 3, hills: 4 }, // back to front
};
const ANIMAL = { tap: 80, hop: 46, rest: 1400 }; // an animal answers a tap near it with one hop, then rests
// The evening light lies over the whole map; the sun stands in the horizon's sky, so it never
// hides a place. How often both are measured (ms).
const SKY = { light: 1e6, every: 1000 };
// The friend shows the way after a pause (see `showTheWay`): how long the child may look around
// first (ms; shorter in the very first rounds), how far the friend runs ahead, and how fast.
const GUIDE = { after: 8000, first: 4000, rounds: 2, ahead: 150, run: 520 };
const BLINK = { times: 3, duration: 200, glow: 1, swell: 1.16 }; // how the shop lights up at the start: three quick, strong blinks

/**
 * The map: the whole round at a glance. It shows the ways, the villages with their doors (lamp
 * red: closed, green: open), the bridges (broken or whole) and the ice-cream shop at the end of
 * the way, and nothing of the tasks. The child taps where to go; the figure walks there and the
 * friend follows (in the code the friend is still called `piko`).
 *
 * The scene draws and animates; what is allowed and what comes next is asked from the round
 * (core/round.js), and everything that plays in a row goes through the director.
 */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  /** `seed` picks the round (the play tests ask for one with a certain bridge); without it every round is new. */
  init(data) {
    this.seed = data?.seed;
  }

  create() {
    app.startRound();
    this.mission = app.newMission(this.seed);
    this.round = new Round(this.mission, {
      onResult: (result) => app.recordResult(result),
      taskType: (id) => app.catalog.taskType(id),
    });
    this.lay(isUpright(this.scale));
    this.markers = {}; // task id -> the thing on the map that shows open or closed
    this.signs = []; // the hand that shows the way
    this.handAt = null; // the place it shows
    this.drawWorld();
    this.drawHorizon();
    this.placeFigures();
    this.fitCamera();
    this.drawSky();
    this.scale.on('resize', this.fitCamera, this);
    this.closing = false;
    this.events.once('shutdown', () => {
      this.closing = true; // steps that are cut off now must not touch the scene any more
      this.scale.off('resize', this.fitCamera, this);
      director.clear();
    });
    // The place a tap means is asked from the map's own camera: the pointer may lie on the horizon's.
    this.input.on('pointerdown', (pointer) => {
      const p = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.tap(p.x, p.y);
    });
    this.idle = 0; // so long nobody touched the map
    this.shown = 0; // how often the friend showed the way since the last walk
    this.guiding = null;
    this.greet();
  }

  // ---------- drawing ----------

  /**
   * Lays the round out for the shape of the screen: `map` is the mission with its places from left to
   * right, or, held upright, from the start at the top to the shop at the bottom (core/maplayout.js).
   * Everything about where things are is asked from `map`, everything about the round from `mission`.
   */
  lay(upright) {
    this.upright = upright;
    this.marginX = upright ? MARGIN_UPRIGHT : MARGIN_X;
    this.map = layOut(this.mission, upright);
    this.byId = Object.fromEntries(this.map.nodes.map((n) => [n.id, n]));
  }

  /**
   * The device was turned: the map is drawn again for its new shape, with everything as it was. Never
   * while somebody walks or something plays (see `update`): what moves keeps the way it started on.
   */
  turnMap() {
    const upright = isUpright(this.scale);
    if (upright === this.upright) return;
    this.stopGuiding();
    const hand = this.handAt;
    this.clearSigns();
    for (const thing of this.world) {
      this.tweens.killTweensOf(thing);
      thing.destroy();
    }
    this.lay(upright);
    this.markers = {};
    this.drawWorld();
    for (const id of this.round.solved) this.markers[id]?.open(true);
    if (this.round.gamesLeft() <= 0) this.tent?.setOpen(false);
    this.trail = this.trail.map((p) => turnPoint(p, upright));
    this.moveTo(this.child, turnPoint(this.child, upright));
    this.moveTo(this.piko, turnPoint(this.piko, upright), 1);
    if (hand) this.showHand(hand);
    this.fitCamera();
  }

  drawWorld() {
    const before = new Set(this.children.list);
    const m = this.map;
    const frame = frameOf(m);
    // The meadow reaches far beyond the frame, so every screen shape is filled.
    const ground = this.add.graphics().setDepth(GROUND);
    ground.fillGradientStyle(0xb4e283, 0xb4e283, 0x6fc25a, 0x6fc25a, 1);
    ground.fillRect(frame.x - 3000, frame.y - 3000, frame.width + 6000, frame.height + 6000);
    const rng = createRng(m.seed + 1);
    // The animal corners: each a quiet area of its own ground outside the way (core/corners.js).
    this.corners = cornersOf(this.mission, app.friend().animal, this.upright);
    const bridges = m.edges.filter((e) => e.type === 'bridge');
    this.ways = m.edges.map((e) => wayPoints(m, e));
    this.paintGround(frame, bridges, this.scatter(frame, rng));

    for (const e of bridges) {
      const r = riverOf(m, e);
      const marker = paint
        .bridge(this, r.x, r.y, { length: r.width + 96 })
        .setRotation(r.angle)
        // Held upright the bridge runs down the screen: whoever walks on it is in front of all of it.
        .setDepth(r.y - (this.upright ? r.width / 2 + 100 : 40));
      this.markers[e.obstacle.taskId] = { open: (v) => marker.setWhole(v) };
      const far = placeOf(this.byId[e.to]);
      // The little slide stands beside the way, never on it.
      const beside = this.upright ? { x: 74, y: 0 } : { x: 0, y: -52 };
      const at = { x: r.x + (far.x - r.x) * 0.62 + beside.x, y: r.y + (far.y - r.y) * 0.62 + beside.y };
      this.stand(paint.bankSlide(this, at.x, at.y, e.id.length));
    }
    this.drawCorners();
    let look = 0;
    for (const n of m.nodes) {
      const p = placeOf(n);
      if (n.type === 'village') {
        const marker = this.stand(paint.village(this, p.x, p.y - 6, { look: look++ }));
        // The door opens when all automats of the village are solved.
        for (const o of n.obstacles)
          this.markers[o.taskId] = {
            open: (v) => marker.setOpen(v && n.obstacles.every((x) => this.round.solved.has(x.taskId))),
          };
      } else if (n.type === 'playground') this.tent = this.stand(paint.playground(this, p.x, p.y - 6));
      else if (n.type === 'start')
        this.stand(paint.signpost(this, p.x + (this.upright ? 56 : -52), p.y - 34, { down: this.upright }));
      else if (n.type === 'goal') this.drawShop(p);
    }
    this.world = this.children.list.filter((thing) => !before.has(thing));
  }

  /**
   * Everything flat on the ground, painted once and kept as one picture (view/landpaint.js): the
   * meadow's light and grass, the corners' ground, rivers, ways and `flowers`.
   */
  paintGround(frame, bridges, flowers) {
    const m = this.map;
    // The picture reaches beyond the frame, and as far as the corners do.
    const left = Math.min(frame.x - this.marginX, ...this.corners.map((c) => c.x - CORNER.rx));
    const right = Math.max(frame.x + frame.width + this.marginX, ...this.corners.map((c) => c.x + CORNER.rx));
    const top = Math.min(frame.y - MARGIN_Y, ...this.corners.map((c) => c.y - CORNER.ry));
    const bottom = Math.max(frame.y + frame.height + MARGIN_Y, ...this.corners.map((c) => c.y + CORNER.ry));
    const box = { x: left, y: top - FADE, width: right - left, height: bottom - top + 2 * FADE };
    // On a bridge the sand stops at the banks: such a way is painted in two parts.
    const stretches = m.edges.flatMap((e, i) => {
      const points = this.ways[i];
      if (e.type !== 'bridge') return [points];
      const r = riverOf(m, e);
      const from = (p) => Math.hypot(p.x - points[0].x, p.y - points[0].y);
      const dry = points.filter((p) => Math.hypot(p.x - r.x, p.y - r.y) > r.width / 2 + 34);
      return [dry.filter((p) => from(p) < from(r)), dry.filter((p) => from(p) > from(r))];
    });
    const paintAll = (c) => {
      land.meadow(c, box, m.seed + 2);
      land.fadeOut(c, box, FADE);
      for (const k of this.corners) land.cornerGround(c, k.kind, k.x, k.y, CORNER.rx, CORNER.ry);
      for (const e of bridges) {
        const r = riverOf(m, e);
        // The pond lies at the end that points away from the detour (the detour goes round the other).
        land.river(c, r.from, r.to, r.width, m.seed + 3);
      }
      for (const points of stretches) land.road(c, points);
      for (const n of m.nodes)
        if (['start', 'crossing', 'junction'].includes(n.type)) land.plaza(c, n.x * 170, n.y * 170);
      land.wayDetails(c, stretches, m.seed + 4);
      for (const f of flowers) land.flower(c, f.x, f.y, f.color, f.r);
    };
    // Old phones cannot hold pictures wider or higher than 4096 pixels, nor many big ones.
    const k = Math.min(1, 4096 / box.width, 4096 / box.height, Math.sqrt(GROUND_PIXELS / (box.width * box.height)));
    land.paintPicture(this, 'map-ground', box, GROUND + 1, paintAll, k);
  }

  /**
   * What stands in the animal corners: each corner's landmark and its animal family. The
   * animals answer a tap with one hop and their voice (see `tapAnimal`), and nothing else.
   */
  drawCorners() {
    const put = (picture, x, y, scale = 1, flip = false) =>
      this.stand(
        this.add
          .image(x, y, sceneryKey(picture))
          .setOrigin(0.5, 1)
          .setScale(HALF * scale)
          .setFlipX(flip),
      );
    for (const c of this.corners)
      for (const [picture, dx, dy, scale] of CORNERS[c.kind].things) put(picture, c.x + dx, c.y + dy, scale);
    this.animals = animalsOf(this.corners).map((a) => ({
      ...a,
      image: put(a.picture, a.x, a.y, a.scale, a.flip),
      restUntil: 0,
      hops: 0,
    }));
  }

  /** The animal a tap at x, y means: the nearest one whose picture the tap is on or close to. */
  animalAt(x, y) {
    let best = null;
    for (const a of this.animals) {
      const d = Math.hypot(a.x - x, a.y - (SCENERY[a.picture].height * a.scale) / 2 - y);
      if (d < Math.max(ANIMAL.tap, (SCENERY[a.picture].height * a.scale) / 2 + 20) && (!best || d < best.d))
        best = { d, animal: a };
    }
    return best?.animal ?? null;
  }

  /**
   * A tapped animal hops once and makes its sound, then rests a moment. No points and nothing
   * to collect: the world answers the child, and that is all.
   */
  tapAnimal(a) {
    if (this.time.now < a.restUntil) return;
    a.restUntil = this.time.now + ANIMAL.rest;
    a.hops += 1; // for the play tests
    sfx.voice(a.voice);
    this.tweens.add({
      targets: a.image,
      y: a.y - ANIMAL.hop,
      duration: 190,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => a.image.setY(a.y),
    });
  }

  /**
   * The far horizon: along the top of the screen the meadow ends in a line of hills, behind
   * them lie paler hills, and behind those the rainbow rises into the sky. Only its bow shows,
   * wide and pale, as a rainbow far away does. The horizon stays where it is while the map
   * moves under it, as far things do; it has no part of a task, does not move and cannot be
   * tapped (a tap there means the map beneath, as everywhere).
   */
  drawHorizon() {
    const { at, height, line, rainbow } = HORIZON;
    const far = 4000; // wider than any screen
    const g = this.add.graphics().setPosition(at.x, at.y).setDepth(HORIZON.z.sky);
    g.fillStyle(0x74c6f2, 1);
    g.fillRect(-far, -200, 2 * far, 200);
    g.fillGradientStyle(0x74c6f2, 0x74c6f2, 0xeef9fb, 0xeef9fb, 1);
    g.fillRect(-far, 0, 2 * far, line - 14);
    // The rainbow's bow: its middle lies far below the hills, so the feet are never seen.
    const scale = rainbow.radius / 300;
    this.rainbow = this.add
      .image(at.x + rainbow.x, at.y + rainbow.top + (SCENERY.rainbow.height - 20) * scale, sceneryKey('rainbow'))
      .setOrigin(0.5, 1)
      .setScale(HALF * scale)
      .setDepth(HORIZON.z.rainbow);
    // Its feet end behind the hills, before the strip melts into the map.
    this.rainbow.setCrop(0, 0, this.rainbow.width, (line - rainbow.top - 4) / this.rainbow.scaleY);
    // Small clouds beside the rainbow; they keep still, as everything on the horizon.
    for (const [x, y, s, kind] of [
      [-560, 44, 0.42, 'wisp'],
      [150, 36, 0.36, 'cloud'],
      [330, 52, 0.5, 'wisp'],
      [-900, 40, 0.5, 'cloud'],
      [900, 42, 0.5, 'cloud'],
    ])
      paint[kind](this, at.x + x, at.y + y, s).setDepth(HORIZON.z.sky);
    // Blue mountains, far hills with their woods, and the last hills of the meadow, which melt into the map.
    const width = 3200;
    const strip = { x: -width / 2, y: 0, width, height };
    this.hills = land
      .paintPicture(this, 'map-horizon', strip, HORIZON.z.hills, (c) => land.horizonLand(c, width, line, height))
      .setPosition(at.x + strip.x, at.y);
    this.horizonCam = this.cameras.add(0, 0, this.scale.width, height);
    this.horizonCam.inputEnabled = false;
  }

  /** The horizon takes the same part of every screen, however big or small. */
  fitHorizon() {
    if (!this.horizonCam) return;
    const h = Math.round(Math.min(HORIZON.max, Math.max(HORIZON.min, this.scale.height * HORIZON.part)));
    this.horizonCam.setViewport(0, 0, this.scale.width, h);
    this.horizonCam.setZoom(h / HORIZON.height);
    this.horizonCam.centerOn(HORIZON.at.x, HORIZON.at.y + HORIZON.height / 2);
    this.placeSun();
  }

  /** The ice-cream shop, the goal of the round: a cottage, a little bigger than a village. */
  drawShop(p) {
    // Beside the end of the way, so nobody who comes there is hidden behind it.
    const at = this.upright ? { x: p.x + 105, y: p.y + 10 } : { x: p.x + 70, y: p.y - 10 };
    this.shopAt = { x: at.x, y: at.y - ICE_SIZE.map.height * SHOP_SCALE * 0.5 };
    // A soft light behind the shop, seen only while it blinks at the start.
    this.shopGlow = this.add
      .ellipse(this.shopAt.x, this.shopAt.y, 260, 230, 0xfff6c2)
      .setAlpha(0)
      .setDepth(at.y - 1);
    this.shop = this.stand(this.add.image(at.x, at.y, ICE.map).setOrigin(0.5, 1).setScale(SHOP_SCALE));
  }

  /**
   * The shop lights up quickly and strongly three times at the start, so the child sees where the round
   * ends: a bright light behind it and a clear swell, no sound and no word.
   */
  blinkShop() {
    return {
      name: 'the shop blinks',
      limit: 8000,
      run: () =>
        new Promise((resolve) => {
          const one = BLINK.duration;
          this.tweens.add({
            targets: this.shopGlow,
            alpha: BLINK.glow,
            duration: one,
            yoyo: true,
            repeat: BLINK.times - 1,
            ease: 'Sine.easeInOut',
          });
          this.tweens.add({
            targets: this.shop,
            scale: SHOP_SCALE * BLINK.swell,
            duration: one,
            yoyo: true,
            repeat: BLINK.times - 1,
            ease: 'Sine.easeInOut',
            onComplete: () => (this.shop.setScale(SHOP_SCALE), resolve()),
          });
        }),
    };
  }

  /** Things that stand on the meadow are drawn back to front. */
  stand(thing, extra = 0) {
    return thing.setDepth(thing.y + extra);
  }

  /** Trees and bushes, where they are in nobody's way. Returns where flowers grow: [{ x, y, color, r }]. */
  scatter(frame, rng) {
    const m = this.map;
    this.trees = [];
    const free = (p, room) =>
      clearance(m, p, this.ways) > room &&
      m.nodes.every((n) => Math.hypot(n.x * 170 - p.x, n.y * 170 - 40 - p.y) > room + 110);
    // Nothing is sprinkled into an animal corner: it stays quiet.
    const quiet = (p) =>
      this.corners.some((c) => ((p.x - c.x) / (CORNER.rx * 1.12)) ** 2 + ((p.y - c.y) / (CORNER.ry * 1.25)) ** 2 < 1);
    const spot = () => ({
      x: rng.range(frame.x - this.marginX + 20, frame.x + frame.width + this.marginX - 20),
      y: rng.range(frame.y - MARGIN_Y + 20, frame.y + frame.height + MARGIN_Y - 20),
    });
    const count = Math.round((frame.width * frame.height) / 64000);
    // Groves: a tree with a smaller neighbour or a bush at its foot looks grown, not placed.
    for (let i = 0; i < count; i++) {
      const p = spot();
      if (!free(p, 120) || quiet(p)) continue;
      const kind = rng.pick(['tree', 'tree', 'slender', 'pine', 'pine', 'blossom', 'bush']);
      this.trees.push(this.stand(paint[kind](this, p.x, p.y, rng.range(0.75, 1.05))));
      const q = { x: p.x + rng.pick([-1, 1]) * rng.range(46, 74), y: p.y + rng.range(-26, 26) };
      if (rng.range(0, 1) < 0.55 && free(q, 100) && !quiet(q))
        this.trees.push(this.stand(paint[kind === 'pine' ? 'pine' : 'bush'](this, q.x, q.y, rng.range(0.5, 0.72))));
    }
    // Flowers grow in small drifts of one colour; only a few drifts, so the map stays calm.
    const flowers = [];
    for (let i = 0; i < count * 0.5; i++) {
      const p = spot();
      const color = rng.pick(paint.C.flowers);
      for (let k = 0; k < 7; k++) {
        const f = { x: p.x + rng.range(-62, 62), y: p.y + rng.range(-30, 30), color, r: rng.range(2.6, 4.2) };
        if (free(f, 50) && !quiet(f)) flowers.push(f);
      }
    }
    return flowers.sort((a, b) => a.y - b.y);
  }

  placeFigures() {
    const start = placeOf(this.byId[this.mission.start]);
    this.trail = [{ x: start.x - FOLLOW, y: start.y + 6 }, start];
    this.child = paint.child(this, start.x, start.y, { shirt: shirtColor(app.guest ? null : app.profile?.avatar) });
    this.piko = paint.friend(this, start.x - FOLLOW, start.y + 6, { animal: app.friend().animal });
    this.child.setDepth(start.y + 30);
    this.piko.setDepth(start.y + 31);
  }

  /** A small round fits the screen as a whole; in a big round the camera follows the child. */
  fitCamera() {
    const cam = this.cameras.main;
    this.fitHorizon();
    // Held upright, the start lies at the top: the map takes the room below the horizon.
    const sky = isUpright(this.scale) ? this.horizonCam.height : 0;
    // The longest round still fits a phone held upright, so start and shop are both seen. A tablet is wider
    // than a phone, so a place may take less of its width and is still as big.
    const least = sky ? (LEAST_UPRIGHT * SCREEN.short) / this.scale.width : MIN_ZOOM;
    const { zoom, bounds, follows } = viewOf(frameOf(this.map), this.scale.width, this.scale.height - sky, least);
    bounds.y -= sky / zoom;
    bounds.height += sky / zoom;
    cam.setZoom(zoom);
    cam.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    this.follows = follows;
    // Where the map stands still, no crown is cut off by the horizon: such a tree does not show.
    const edge = bounds.y + this.horizonCam.height / zoom;
    for (const t of this.trees)
      t.setVisible(follows || t.y < edge || t.y - t.displayHeight * t.originY > edge - 20 / zoom);
    if (follows) cam.startFollow(this.child, false, 0.08, 0.08);
    else {
      cam.stopFollow();
      cam.centerOn(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    }
  }

  // ---------- the sun: the day's play time (core/daylight.js) ----------

  /**
   * The sun goes through the sky of the horizon from left to right as the day's play time is
   * used: it rises behind the far hills, stands high at noon and sinks behind the hills again.
   * Near the end it turns orange, and the map and the horizon take on a warm evening light. A
   * guest and a parent practising have no play time and see no sun.
   */
  drawSky() {
    this.sun = null;
    if (app.dayPart() == null) return;
    const frame = frameOf(this.map);
    const { at, line, z } = HORIZON;
    // The evening light: the whole map is multiplied with a warm colour (white changes nothing),
    // and the horizon's sky with it. The hills melt into the map, so they are tinted themselves.
    this.evening = this.add
      .rectangle(frame.x - 3000, frame.y - 3000, frame.width + 6000, frame.height + 6000, 0xffffff)
      .setOrigin(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(SKY.light);
    this.eveningSky = this.add
      .rectangle(at.x - 4000, at.y - 200, 8000, line + 200, 0xffffff)
      .setOrigin(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(z.light);
    // In the horizon's sky: in front of the rainbow, behind the hills.
    this.sun = this.add.graphics().setDepth(z.sun);
    this.skyAt = -Infinity;
    this.sunColor = null;
    this.measureSky();
  }

  measureSky() {
    const sun = sunOf(app.dayPart() ?? 0, this.scale.width);
    this.sunSpot = sun;
    this.evening.setFillStyle(sun.light);
    this.eveningSky.setFillStyle(sun.light);
    this.hills.setTint(sun.light);
    this.placeSun();
    if (sun.sun === this.sunColor) return;
    this.sunColor = sun.sun;
    const g = this.sun.clear();
    // A soft halo, short round rays, the disc: no face, so it never asks for the eye.
    for (let i = 3; i >= 1; i--) {
      g.fillStyle(sun.sun, 0.12);
      g.fillCircle(0, 0, sun.r + 8 * i);
    }
    g.lineStyle(6, sun.sun, 0.9);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.lineBetween(
        Math.cos(a) * (sun.r + 8),
        Math.sin(a) * (sun.r + 8),
        Math.cos(a) * (sun.r + 17),
        Math.sin(a) * (sun.r + 17),
      );
    }
    g.fillStyle(sun.sun, 1);
    g.fillCircle(0, 0, sun.r);
    g.fillStyle(0xffffff, 0.35);
    g.fillCircle(-sun.r * 0.3, -sun.r * 0.3, sun.r * 0.35);
  }

  /**
   * The sun in the horizon's sky: as far from the left edge of the screen as core/daylight.js
   * says, and as high between the hills and the top as its height there says.
   */
  placeSun() {
    if (!this.sun || !this.sunSpot || !this.horizonCam) return;
    const { at, sun } = HORIZON;
    const up = (SUN.low - this.sunSpot.y) / (SUN.low - SUN.high); // 0 at rising and setting, 1 at noon
    this.sun.setPosition(
      at.x + (this.sunSpot.x - this.scale.width / 2) / this.horizonCam.zoom,
      at.y + sun.low - (sun.low - sun.high) * up,
    );
  }

  update(time, delta) {
    if (this.round.phase === 'map' && !director.busy) this.turnMap();
    this.waitForTheChild(delta);
    if (!this.sun || time - this.skyAt < SKY.every) return;
    this.skyAt = time;
    this.measureSky();
  }

  // ---------- a pause: the friend shows the way ----------

  /** Nobody touches the map for a while, and it is the child's turn: the friend shows where it goes on. */
  waitForTheChild(delta) {
    if (this.guiding) return;
    if (this.round.phase !== 'map' || director.busy || this.signs.length) {
      this.idle = 0;
      return;
    }
    this.idle += delta;
    const early = (app.learner?.missionsCompleted ?? 0) < GUIDE.rounds;
    if (this.idle >= (early ? GUIDE.first : GUIDE.after)) this.showTheWay();
  }

  /**
   * The friend runs a little ahead on the way, hops and comes back, and the next place lights up
   * softly. It knows where, not the math (docs/concept.md). Where the way forks, it shows one way
   * after the other, so the choice stays the child's. The child can tap at any time.
   */
  showTheWay() {
    this.idle = 0;
    const ways = this.round.waysOn();
    if (!ways.length) return;
    const next = ways[this.shown % ways.length];
    this.shown += 1;
    // In a village whose task is still open the friend only hops there.
    const stays = next === this.round.at;
    const path = [this.round.at, next];
    const points = stays ? [placeOf(this.byId[next])] : this.fromHere(routePoints(this.map, path), path);
    const edge = this.round.graph.edgeBetween(this.round.at, next);
    const river = edge?.type === 'bridge' ? riverOf(this.map, edge) : null;
    const place = river ?? placeOf(this.byId[next]);
    // Before a river the friend stops on the bank.
    const most = stays ? 0 : lengthOf(points) * (river ? 0.25 : 0.5);
    const ahead = Math.min(GUIDE.ahead, most);
    const home = { x: this.piko.x, y: this.piko.y, scaleX: this.piko.scaleX };
    const way = [{ x: home.x, y: home.y }, ...points.slice(0, 1)];
    const lead = lengthOf(way);
    const run = [...way, ...points.slice(1)];
    // A soft light, stronger towards its middle.
    const glow = this.add
      .graphics({ x: place.x, y: place.y - (river ? 0 : 26) })
      .setAlpha(0)
      .setDepth(place.y - 60);
    for (let i = 6; i >= 1; i--) glow.fillStyle(0xfff3a8, 0.24).fillEllipse(0, 0, 90 + 34 * i, 80 + 30 * i);
    const state = { s: 0 };
    const far = stays ? 0 : lead + ahead;
    const go = () => {
      const p = pointAt(run, state.s);
      this.moveTo(this.piko, { x: p.x, y: p.y + (state.s < lead ? 0 : 6) }, 1);
      this.piko.body.y = -Math.abs(Math.sin(state.s / 16)) * 16;
    };
    const time = Math.max(1, (far / GUIDE.run) * 1000);
    const tweens = [
      this.tweens.add({ targets: glow, alpha: 0.9, duration: 420, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' }),
      this.tweens.chain({
        targets: state,
        tweens: [
          { s: far, duration: time, ease: 'Sine.easeInOut', onUpdate: go },
          { s: far, duration: 520, onStart: () => this.hop(this.piko, 1)() },
          { s: 0, duration: time, ease: 'Sine.easeInOut', onUpdate: go },
        ],
        onComplete: () => this.stopGuiding(),
      }),
    ];
    this.guiding = { tweens, glow, home };
  }

  /** The friend is back where it stood, at once: the child tapped, or the showing is over. */
  stopGuiding() {
    if (!this.guiding) return;
    const { tweens, glow, home } = this.guiding;
    this.guiding = null;
    for (const t of tweens) t.stop();
    this.tweens.killTweensOf(this.piko.body);
    glow.destroy();
    this.piko.body.y = 0;
    this.moveTo(this.piko, home, 1);
    this.piko.scaleX = home.scaleX;
  }

  // ---------- the start ----------

  greet() {
    // Nothing is said: the shop blinks quickly three times, so the child sees where the way
    // ends. Only a parent practising one obstacle gets the hand that shows the way.
    const practice = !!this.mission.practice;
    const steps = this.follows ? [this.showHomeFirst()] : [this.wait(400), this.blinkShop()];
    steps.push(() => {
      if (practice) this.pointAtNext();
      this.round.begin();
    });
    director.play(steps);
  }

  /** The hand shows the next place on the way (only when a parent practises one obstacle). */
  pointAtNext() {
    const path = this.round.graph.findPath(this.round.at, this.mission.goal, { solved: this.round.solved });
    this.showHand(path[1]);
  }

  showHand(id) {
    this.handAt = id;
    const p = placeOf(this.byId[id]);
    const h = paint.hand(this, p.x, p.y - 70).setDepth(9000);
    h.isHand = true;
    this.signs.push(h);
  }

  /** The hand shows the next place on a way that does not need the task the child left. */
  pointAround(taskId) {
    const path = this.round.graph.findPath(this.round.at, this.mission.goal, {
      solved: this.round.solved,
      avoidTask: taskId,
      open: this.round.openWays(),
    });
    if (path?.[1]) this.showHand(path[1]);
  }

  clearSigns() {
    this.handAt = null;
    for (const s of this.signs.splice(0)) {
      this.tweens.killTweensOf(s);
      s.destroy();
    }
  }

  /**
   * In a big round the shop is not on the screen at the start. So the round opens at the shop,
   * which blinks, and the camera travels the way back to the child.
   */
  showHomeFirst() {
    return {
      name: 'show home first',
      limit: 12000,
      run: (signal) =>
        new Promise((resolve) => {
          const cam = this.cameras.main;
          const goal = placeOf(this.byId[this.mission.goal]);
          // Whatever happens on the way, the camera ends with the child.
          const follow = () => {
            if (this.follows && !this.closing) cam.startFollow(this.child, false, 0.08, 0.08);
            resolve();
          };
          signal.addEventListener('abort', follow);
          cam.stopFollow();
          cam.centerOn(goal.x, goal.y - 60);
          // The shop blinks while the camera waits there.
          this.blinkShop().run();
          this.time.delayedCall(BLINK.times * BLINK.duration * 2 + 300, () => {
            cam.pan(
              this.child.x,
              this.child.y,
              2200,
              'Sine.easeInOut',
              true,
              (c, progress) => progress === 1 && follow(),
            );
          });
        }),
    };
  }

  // ---------- tapping and walking ----------

  /** What the child tapped: a place, or a bridge. */
  tap(x, y) {
    this.idle = 0;
    if (this.round.phase !== 'map') return;
    // Asked before the friend goes back to its place: the child taps it where it is.
    const figure = this.figureAt(x, y);
    this.stopGuiding();
    let best = null;
    for (const n of this.map.nodes) {
      const p = placeOf(n);
      // The shop stands beside the end of the way: a tap on either means it.
      const toShop = n.type === 'goal' ? Math.hypot(this.shopAt.x - x, this.shopAt.y - y) : Infinity;
      const d = Math.min(Math.hypot(p.x - x, p.y - 30 - y), toShop);
      if (d < TAP * 1.25 && (!best || d < best.d)) best = { d, id: n.id, route: () => this.round.walkTo(n.id) };
    }
    for (const e of this.mission.edges.filter((b) => b.type === 'bridge')) {
      const r = riverOf(this.map, e);
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < TAP && (!best || d < best.d)) best = { d, route: () => this.round.walkToBridge(e.id) };
    }
    // All games of this round are played: the tent is shut, and nobody walks there.
    if (best && this.byId[best.id]?.type === 'playground' && this.round.gamesLeft() <= 0) return this.tentIsShut();
    // Tapped the playground while standing there (back from the games): the games open again.
    if (best?.id === this.round.at && this.round.atPlayground()) return this.openPlayground();
    // Not a place: an animal in its corner answers the tap, and nobody walks.
    const animal = best ? null : this.animalAt(x, y);
    if (animal) return this.tapAnimal(animal);
    const route = best?.route();
    if (!route) return this.answerTap(x, y, figure);
    sfx.tap();
    this.shown = 0;
    this.clearSigns();
    director.play([
      this.walk(this.fromHere(routePoints(this.map, route.path), route.path), WALK),
      () => this.arrived(),
    ]);
  }

  /** The child's own figure or the friend, when the tap is on it: the nearer one, or null. */
  figureAt(x, y) {
    const near = [this.child, this.piko]
      .map((who) => {
        const box = who.getBounds();
        return { who, box, d: Math.hypot(box.centerX - x, box.centerY - y) };
      })
      .filter(({ box }) => Phaser.Geom.Rectangle.Inflate(box, 10, 10).contains(x, y))
      .sort((a, b) => a.d - b.d);
    return near[0]?.who ?? null;
  }

  /**
   * A tap that leads nowhere is still answered, so the child never thinks the game is stuck: a
   * figure hops, a tree sways, and the meadow shows a small ring under the finger. No points and
   * nothing to collect.
   */
  answerTap(x, y, figure) {
    if (figure) {
      if (this.tweens.isTweening(figure.body)) return;
      sfx.pop();
      this.hop(figure)();
      return;
    }
    const tree = this.trees.findLast((t) => t.visible && t.getBounds().contains(x, y));
    if (tree) {
      if (this.tweens.isTweening(tree)) return;
      sfx.step();
      this.tweens.add({
        targets: tree,
        angle: { from: -4, to: 4 },
        duration: 110,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.easeInOut',
        onComplete: () => tree.setAngle(0),
      });
      return;
    }
    sfx.step();
    const ring = this.add
      .ellipse(x, y, 90, 54)
      .setStrokeStyle(6, 0xffffff, 0.9)
      .setScale(0.3)
      .setDepth(GROUND + 2);
    this.tweens.add({
      targets: ring,
      scale: 1,
      alpha: 0,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  arrived() {
    if (this.round.arrive() === 'obstacle') this.atObstacle();
    else if (this.round.atPlayground()) this.openPlayground();
    else this.goHomeIfFree();
  }

  /**
   * At the playground, a dead end off the start: the games open (scenes/PlaygroundScene.js). The
   * map sleeps meanwhile and wakes where it was; nothing on the way changes.
   */
  openPlayground() {
    if (!this.round.play()) return;
    sfx.tap();
    director.play([
      {
        name: 'playground pictures',
        limit: 15000,
        run: () => makeTextures(this.textures, { ...doorTextures(), ...bubbleTextures() }, FINE),
      },
      () => {
        this.scene.launch('Playground', {
          round: this.round,
          onDone: () => {
            this.scene.wake();
            this.round.played();
            if (this.round.gamesLeft() <= 0) this.tent.setOpen(false);
          },
        });
        this.scene.bringToTop('Hud');
        this.scene.sleep();
      },
    ]);
  }

  /** A tap on the shut tent: it shakes, as a thing that does not fit does. */
  tentIsShut() {
    if (this.tweens.isTweening(this.tent)) return;
    sfx.boing();
    this.tweens.add({
      targets: this.tent,
      angle: { from: -2, to: 2 },
      duration: 70,
      yoyo: true,
      repeat: 2,
      onComplete: () => this.tent.setAngle(0),
    });
  }

  /** The child stands in front of a closed obstacle: its close-up opens. */
  atObstacle() {
    const { obstacle, task } = this.round.active;
    this.openCloseUp(CLOSE_UPS[obstacle.kind], obstacle, task);
  }

  /** The map sleeps while the close-up of the obstacle plays, and wakes with the way open. */
  openCloseUp(closeUp, obstacle, task) {
    const { edge, to } = this.round.active;
    const pictures = { ...doorTextures(), ...slideTextures(obstacle.slide ?? 'wave'), ...closeUp.pictures(task) };
    director.play([
      { name: 'close-up pictures', limit: 15000, run: () => makeTextures(this.textures, pictures, FINE) },
      () => {
        this.scene.launch(closeUp.scene, {
          task,
          obstacle,
          // The corner this place lies in: its far background shows the same corner.
          scenery: sceneryOf(this.mission, edge ? null : to, this.corners),
          round: this.round,
          onDone: () => {
            this.scene.wake();
            this.turnMap();
            this.markers[task.id].open(true);
            const from = this.round.at;
            this.round.rewarded();
            this.standPast(edge ? this.pastBridge(edge, from, to) : this.pastPlace());
            this.goHomeIfFree();
          },
          // The child left the obstacle closed to take another way: Piko's hand shows where it starts.
          onLeave: () => {
            this.scene.wake();
            this.turnMap();
            this.pointAround(task.id);
          },
        });
        this.scene.bringToTop('Hud');
        this.scene.sleep();
      },
    ]);
  }

  /** The ice-cream shop: both go in. The map sleeps meanwhile; the shop stays until the next round. */
  openIceCream(then) {
    director.play([
      { name: 'ice-cream pictures', limit: 15000, run: () => makeTextures(this.textures, iceTextures(), FINE) },
      () => {
        this.scene.launch('IceCream', { onDone: then });
        this.scene.bringToTop('Hud');
        this.scene.sleep();
      },
    ]);
  }

  /** The way on from the place the child stands at, towards home: its points, or null at home. */
  pastPlace() {
    const next = this.nextPlace();
    return next ? routePoints(this.map, [this.round.at, next]) : null;
  }

  /** The way on from a bridge: its points from the far end of the bridge to the next place. */
  pastBridge(edge, from, to) {
    const points = routePoints(this.map, [from, to]);
    const river = riverOf(
      this.map,
      this.mission.edges.find((e) => e.id === edge),
    );
    const middle = points.reduce(
      (best, q, k) =>
        Math.hypot(q.x - river.x, q.y - river.y) < Math.hypot(points[best].x - river.x, points[best].y - river.y)
          ? k
          : best,
      0,
    );
    const far = points.slice(middle);
    // The bridge itself reaches a little over each bank.
    const end = Math.min(river.width / 2 + 48, lengthOf(far) * 0.5);
    let k = 0;
    while (k < far.length - 2 && lengthOf(far.slice(0, k + 1)) < end) k += 1;
    return far.slice(k);
  }

  /**
   * After the slide both stand past the place, on the way that leads on, and not on the place
   * itself: the child sees that this place is done and where the way goes on.
   */
  standPast(points) {
    if (!points || lengthOf(points) < 40) return;
    const d = Math.min(PAST, lengthOf(points) * 0.45);
    const p = pointAt(points, d);
    const q = pointAt(points, Math.max(0, d - FOLLOW));
    this.trail = [
      { x: q.x, y: q.y },
      { x: p.x, y: p.y },
    ];
    this.moveTo(this.piko, { x: q.x, y: q.y + 6 }, 1);
    this.moveTo(this.child, p);
  }

  /** A route for walking that starts where the child really stands, which may be a little past a place. */
  fromHere(points, path) {
    const here = { x: this.child.x, y: this.child.y };
    if (!points.length) return [here, placeOf(this.byId[path.at(-1)])];
    let k = 0;
    for (let i = 1; i < Math.min(points.length, 80); i++)
      if (
        Math.hypot(points[i].x - here.x, points[i].y - here.y) < Math.hypot(points[k].x - here.x, points[k].y - here.y)
      )
        k = i;
    const near = Math.hypot(points[k].x - here.x, points[k].y - here.y) < 30;
    return [here, ...points.slice(near ? k + 1 : 0)];
  }

  /** When nothing is left on the way, both walk to the shop by themselves and the friend runs ahead. */
  goHomeIfFree() {
    const path = this.round.runHome();
    if (!path) return;
    const points = this.fromHere(routePoints(this.map, path), path);
    director.play([
      this.wait(300),
      this.walk(points.slice(0, Math.max(2, points.length - 12)), RUN, true),
      () => this.atHome(),
    ]);
  }

  /** At the shop: the round is counted, and both go in for their ice cream. */
  atHome() {
    this.round.arriveHome();
    app.finishRound();
    for (const [i, who] of [this.piko, this.child].entries()) this.time.delayedCall(i * 120, () => this.hop(who, 2)());
    director.play([this.wait(700), () => this.openIceCream(() => this.afterRound())]);
  }

  /**
   * The play time is checked only here, while both sit on the bench: used up, the friend says it
   * is very sleepy and the good-night picture comes (scenes/GoodNightScene.js); otherwise "next".
   */
  afterRound() {
    if (app.timeUp()) return director.play([this.say('friend.sleepy'), () => this.goodNight()]);
    const hud = this.scene.get('Hud');
    hud.showNext(() => {
      this.scene.stop('IceCream');
      this.scene.restart();
    });
  }

  goodNight() {
    this.scene.launch('GoodNight');
    this.scene.bringToTop('GoodNight');
    this.scene.bringToTop('Hud');
  }

  // ---------- steps for the director ----------

  wait(ms) {
    return {
      name: `wait ${ms}`,
      run: () => new Promise((resolve) => this.time.delayedCall(ms, resolve)),
      limit: ms * 3 + 5000,
    };
  }

  say(key) {
    return {
      name: `say ${key.key ?? key}`,
      run: () => new Promise((resolve) => speak(key, { onEnd: resolve })),
      limit: 15000,
    };
  }

  /** Walks the child along the points; Piko follows in the child's footsteps, or runs ahead. */
  walk(points, speed, pikoAhead = false) {
    const total = lengthOf(points);
    return {
      name: 'walk',
      limit: (total / speed) * 3000 + 5000,
      run: () =>
        new Promise((resolve) => {
          if (total < 2) return resolve();
          const state = { s: 0 };
          let lastStep = 0;
          this.tweens.add({
            targets: state,
            s: total,
            duration: (total / speed) * 1000,
            onUpdate: () => {
              const p = pointAt(points, state.s);
              this.moveTo(this.child, p);
              this.trail.push({ x: p.x, y: p.y });
              const q = pikoAhead
                ? pointAt(points, state.s + FOLLOW * 1.4)
                : pointAt(this.trail, lengthOf(this.trail) - FOLLOW);
              this.moveTo(this.piko, { x: q.x, y: q.y + 6 }, 1);
              if (this.trail.length > 400) this.trail.splice(0, 200);
              const bob = Math.abs(Math.sin(state.s / 16));
              this.child.body.y = -202 - bob * 14;
              this.piko.body.y = -bob * (pikoAhead ? 34 : 12);
              if (state.s - lastStep > 60) {
                lastStep = state.s;
                sfx.step();
              }
            },
            onComplete: () => {
              this.child.body.y = -202;
              this.piko.body.y = 0;
              resolve();
            },
          });
        }),
    };
  }

  moveTo(figure, p, extraDepth = 0) {
    if (Math.abs(p.x - figure.x) > 0.5) figure.scaleX = Math.abs(figure.scaleX) * (p.x < figure.x ? -1 : 1);
    figure.setPosition(p.x, p.y);
    figure.setDepth(p.y + 30 + extraDepth);
  }

  /** A little jump for joy. */
  hop(figure, times = 1) {
    return () =>
      new Promise((resolve) => {
        const rest = figure.body.y;
        this.tweens.add({
          targets: figure.body,
          y: rest - 60,
          duration: 180,
          yoyo: true,
          repeat: times - 1,
          ease: 'Quad.easeOut',
          onComplete: resolve,
        });
      });
  }

  // ---------- for the browser tests ----------

  /** The next place on the way home, for a test that plays like a child following the way. */
  nextPlace() {
    return this.round.graph.findPath(this.round.at, this.mission.goal, { solved: this.round.solved })?.[1] ?? null;
  }

  /** Where a place or a bridge is on the screen, in page pixels. */
  screenOf(id) {
    const bridge = this.mission.edges.find((e) => e.id === id);
    const r = bridge && riverOf(this.map, bridge);
    const p = r ? { x: r.x, y: r.y + 30 } : placeOf(this.byId[id]);
    const cam = this.cameras.main;
    const box = this.game.canvas.getBoundingClientRect();
    const k = box.width / this.scale.width;
    return {
      x: box.left + (p.x - cam.worldView.x) * cam.zoom * k,
      y: box.top + (p.y - 30 - cam.worldView.y) * cam.zoom * k,
    };
  }
}
