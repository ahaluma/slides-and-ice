import { app } from '../app.js';
import { director } from '../game.js';
import { content } from '../content.js';
import { sfx } from '../core/sfx.js';
import { createDeck, nextGap, place, helperPlaces, pikoPicks, rescuePick } from '../obstacles/planks/logic.js';
import { AT, MAGIC_AT, deckLayout, boardLayout } from '../obstacles/planks/layout.js';
import { transform } from '../machines/magic/logic.js';
import { magicLayout, overMachine, magicSpot } from '../machines/magic/layout.js';
import { machineKey, STAR_KEY } from '../view/magicart.js';
import { guessChoice } from '../core/piko.js';
import { machineRun } from './magicrig.js';
import { plankKey, planksSheet, GAP_KEY, PLANK_ORIGIN } from '../view/planksart.js';
import { FINE } from '../view/svg.js';
import { CloseUp, Z, CHILD, PIKO, SMALL } from './CloseUp.js';

const HALF = 0.5; // the pictures are drawn twice as fine as their size
const TESTER = 0.7; // the test plank is drawn smaller than the planks of the board

/**
 * The close-up of the plank bridge. Planks with signs lie over the river in a row (a pattern, or
 * numbers in order), and some are missing. The planks to choose from wait on a board that hangs
 * over the bridge. The child drags one into a gap: the right one stays and a new one of its kind
 * appears on the board; a wrong one wobbles and falls back. When the bridge is whole, both walk
 * across and slide down on the far bank.
 *
 * Nobody speaks. What is right is decided by obstacles/planks/logic.js, where things lie by
 * obstacles/planks/layout.js. Help comes after a pause or a mistake, one level at a time: the
 * hand shows the way from the board to the gap (never which plank), then Piko lays a plank
 * himself (right only about every second time), and at the end either the right plank goes in
 * by itself or, where there is another way, Piko offers to take it.
 *
 * With the plus-1 machine (machines/magic, kind `plus`; only the number row) the plank of one gap
 * is not on the board; the plank one less hangs there. The machine stands on the near bank: a
 * plank dropped on it comes out at its mouth one more. A test plank on its roof may go through as
 * often as the child likes. Using the machine is never a mistake; a plank that goes back to the
 * board goes back as it was, and a plank goes through once (put in again, it stays as it is). A
 * plank laid from the machine gets a new one of its old kind on the board.
 */
export class PlanksScene extends CloseUp {
  constructor() {
    super('Planks');
  }

  create() {
    const p = this.task.params;
    this.AT = p.machine ? MAGIC_AT : AT;
    this.setStage();
    this.deck = createDeck(p, content.catalog.taskType(this.task.type).check);
    this.lay = deckLayout(p.sequence.length, this.AT);
    this.board = boardLayout(p.choices.length, this.AT);
    this.slideAt = this.AT.slide;
    this.figuresAt = this.AT;
    this.rules = p.machine?.rules ?? null;
    this.mlay = p.machine ? magicLayout({ x: this.AT.machine.x }) : null;
    this.out = null; // the plank that waits at the machine's mouth
    this.tester = null;
    this.testerRuns = 0;
    this.runs = 0;
    this.cutSheet();
    this.choices = []; // the planks on the board
    this.gaps = {}; // gap index -> its dashed place
    this.held = null;
    this.won = false;
    this.drawBackdrop();
    this.drawSlide();
    this.drawBridge();
    this.drawBoard();
    this.drawMachine();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.won || Boolean(this.held);
  }

  // ---------- drawing ----------

  drawBackdrop() {
    this.drawRiver(this.AT);
  }

  /** Posts, ropes, the beam, the planks that lie, and the dashed places of the missing ones. */
  drawBridge() {
    const { left, right } = this.AT;
    this.drawRails(left, right, this.AT.deck);
    const p = this.task.params;
    p.sequence.forEach((token, i) => {
      const s = this.lay.spots[i];
      if (p.gaps.includes(i))
        this.gaps[i] = this.add
          .image(s.x, s.y, this.sheet, GAP_KEY)
          .setOrigin(PLANK_ORIGIN.x, PLANK_ORIGIN.y)
          .setScale(HALF * this.lay.scale)
          .setDepth(Z.leaf);
      else this.plank(token, s.x, s.y, this.lay.scale, Z.ball);
    });
  }

  /** The board hangs on two ropes from above; the planks to choose from stand on it. */
  drawBoard() {
    const { width, shelf } = this.board;
    const g = this.add.graphics().setDepth(Z.machine);
    const x = this.AT.board.x;
    g.lineStyle(5, 0xb9783f, 1);
    g.lineBetween(x - width / 2 + 34, -1500, x - width / 2 + 34, shelf + 4);
    g.lineBetween(x + width / 2 - 34, -1500, x + width / 2 - 34, shelf + 4);
    g.fillStyle(0x000000, 0.12);
    g.fillRoundedRect(x - width / 2, shelf + 6, width, 20, 10);
    g.fillStyle(0xc98a4c, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 20, 10);
    g.fillStyle(0xe7b077, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 8, 4);
    this.task.params.choices.forEach((token, i) => this.newChoice(token, i));
  }

  /** The planks are on one sheet (view/planksart.js); each gets its frame on it. */
  cutSheet() {
    const { key, frames } = planksSheet(this.task.params);
    this.sheet = key;
    const texture = this.textures.get(key);
    for (const [name, f] of Object.entries(frames))
      if (!texture.has(name)) texture.add(name, 0, f.x * FINE, f.y * FINE, f.width * FINE, f.height * FINE);
  }

  plank(token, x, y, scale, depth) {
    const image = this.add
      .image(x, y, this.sheet, plankKey(this.task.params.tokens[token]))
      .setOrigin(PLANK_ORIGIN.x, PLANK_ORIGIN.y)
      .setScale(HALF * scale)
      .setDepth(depth);
    image.token = token;
    return image;
  }

  /** A plank on the board at place `i`; it can be dragged. */
  newChoice(token, i, pop = false) {
    const s = this.board.spots[i];
    const plank = this.plank(token, s.x, s.y, this.board.scale, Z.ball).setAngle(s.angle);
    plank.place = i;
    plank.orig = token;
    plank.setInteractive({ draggable: true, useHandCursor: true });
    this.choices.push(plank);
    if (pop)
      this.tweens.add({
        targets: plank,
        scale: { from: 0, to: HALF * this.board.scale },
        duration: 260,
        ease: 'Back.easeOut',
      });
    return plank;
  }

  // ---------- the question shows itself ----------

  /** The gaps light up, then the board; the arrow stays over the first gap. A child who masters the controls gets neither. */
  intro() {
    const gaps = this.deck.open.map((i) => this.lay.spots[i]);
    director.play([
      this.wait(450),
      ...this.lightUp([
        ...gaps.map((s) => [s.x, s.y, 62]),
        [this.AT.board.x, this.AT.board.y, Math.min(this.board.width / 2, 190)],
      ]),
      ...(this.magicGuide
        ? [
            this.light(this.mlay.x + this.mlay.width / 2, this.mlay.y + this.mlay.height / 2 - 30, 130),
            this.runMachine(this.tester),
          ]
        : []),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }
  tourExtras() {
    return this.rules
      ? [
          this.light(this.mlay.x + this.mlay.width / 2, this.mlay.y + this.mlay.height / 2 - 30, 130),
          this.runMachine(this.tester),
        ]
      : [];
  }

  /** The arrow hangs over the gap that comes next. */
  pointArrow() {
    this.arrow?.destroy();
    this.arrow = null;
    if (!this.guide) return;
    const gap = nextGap(this.deck);
    if (gap === null) return;
    const s = this.lay.spots[gap];
    this.arrow = this.add
      .image(s.x, s.y - 64, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setAngle(90)
      .setScale(HALF)
      .setDepth(Z.sign);
    this.tweens.add({
      targets: this.arrow,
      y: this.arrow.y - 16,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ---------- the child's hands ----------

  pickUp(plank) {
    if (this.busy || this.won || !(this.choices.includes(plank) || plank === this.tester)) return;
    this.held = plank;
    this.help.activity();
    this.pointer?.destroy();
    this.pointer = null;
    this.tweens.killTweensOf(plank);
    plank.setDepth(Z.drag).setAngle(0);
    if (plank !== this.tester) plank.setScale(HALF * this.board.scale * 1.12);
    sfx.tap();
  }

  /** A tapped plank may go into every gap that is open, and into the machine; the test plank only into the machine. */
  tapSpots(plank) {
    const machine = this.rules ? [magicSpot(this.mlay)] : [];
    if (plank === this.tester) return machine;
    return [...this.deck.open.map((i) => ({ x: this.lay.spots[i].x, y: this.lay.spots[i].y, r: 56 })), ...machine];
  }

  /** Let go over a gap, the plank is laid there; anywhere else it goes back to the board. */
  letGo(plank) {
    if (plank !== this.held) return;
    this.held = null;
    this.help.activity();
    if (this.rules && !this.busy && overMachine(this.mlay, plank.x, plank.y)) {
      this.busy = true;
      director.play([this.runMachine(plank), () => this.afterMachine()]);
      return;
    }
    if (plank === this.tester) return this.testerHome();
    const gap = this.busy ? null : this.gapAt(plank.x, plank.y);
    const result = gap === null ? null : place(this.deck, gap, plank.token);
    if (!result) return this.backToBoard(plank);
    this.busy = true;
    if (result.fits) {
      director.play([this.layDown(plank, gap), () => this.afterLaid()]);
    } else {
      this.round.mistake();
      director.play([
        this.bounceOff(plank, gap),
        () => {
          this.busy = false;
          this.help.mistake();
        },
      ]);
    }
  }

  /** The open gap a plank is over, or null. */
  gapAt(x, y) {
    const { reach, spots } = this.lay;
    let best = null;
    for (const i of this.deck.open) {
      const dx = Math.abs(spots[i].x - x);
      if (dx < reach.x && Math.abs(spots[i].y - y) < reach.y && (best === null || dx < Math.abs(spots[best].x - x)))
        best = i;
    }
    return best;
  }

  backToBoard(plank, duration = 260) {
    this.asItWas(plank);
    const s = this.board.spots[plank.place];
    this.tweens.add({
      targets: plank,
      x: s.x,
      y: s.y,
      angle: s.angle,
      scale: HALF * this.board.scale,
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => plank.setDepth(Z.ball),
    });
  }

  /** The plank fits: it lies down in the gap, and a new one of its kind appears on the board. */
  layDown(plank, gap) {
    return {
      name: 'plank lies down',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          const s = this.lay.spots[gap];
          this.choices.splice(this.choices.indexOf(plank), 1);
          plank.disableInteractive();
          this.gaps[gap]?.destroy();
          delete this.gaps[gap];
          this.clearSigns();
          if (this.out === plank) this.out = null;
          this.newChoice(plank.orig, plank.place, true);
          this.tweens.add({
            targets: plank,
            x: s.x,
            y: s.y,
            angle: 0,
            scale: HALF * this.lay.scale,
            duration: 200,
            ease: 'Quad.easeOut',
            onComplete: () => {
              plank.setDepth(Z.ball);
              sfx.pop();
              this.tweens.add({ targets: plank, y: s.y + 6, duration: 90, yoyo: true, onComplete: resolve });
            },
          });
        }),
    };
  }

  /** The plank does not fit: it wobbles over the gap and falls back to its place on the board. */
  bounceOff(plank, gap) {
    return {
      name: 'plank does not fit',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const s = this.lay.spots[gap];
          sfx.boing();
          this.tweens.chain({
            targets: plank,
            tweens: [
              { x: s.x, y: s.y - 10, scale: HALF * this.lay.scale * 1.08, duration: 160 },
              { angle: { from: -13, to: 13 }, duration: 110, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' },
              { y: s.y - 70, angle: 0, duration: 180, ease: 'Quad.easeOut' },
            ],
            onComplete: () => {
              this.backToBoard(plank, 420);
              this.time.delayedCall(460, resolve);
            },
          });
        }),
    };
  }

  /** After a plank that fits: the next gap, or the bridge is whole. */
  afterLaid() {
    if (this.deck.open.length) {
      this.pointArrow();
      this.busy = false;
      return;
    }
    this.won = true;
    this.busy = true;
    this.result = this.round.solve();
    director.play(this.crossAndSlide());
  }

  // ---------- help, one level at a time ----------

  /** Level 1: Piko's hand goes from the board down to the gap and taps there. It shows the way, never which plank. */
  showSteps() {
    return [
      {
        name: 'hand shows the way',
        limit: 10000,
        run: () =>
          new Promise((resolve) => {
            const gap = nextGap(this.deck);
            if (gap === null) return resolve();
            const s = this.lay.spots[gap];
            const hand = this.hand(this.AT.board.x + 6, this.board.shelf + 30);
            const L = this.mlay;
            const via = this.rules && this.rightWay(gap)?.via;
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=16', duration: 220, yoyo: true, repeat: 1 },
                ...(via
                  ? [
                      { x: L.funnel.x + 6, y: L.funnel.top + 10, duration: 800, ease: 'Sine.easeInOut' },
                      { y: '-=16', duration: 220, yoyo: true, repeat: 1 },
                      { x: L.out.x + 6, y: L.out.y, duration: 600, ease: 'Sine.easeInOut' },
                    ]
                  : []),
                { x: s.x + 6, y: s.y - 12, duration: 950, ease: 'Sine.easeInOut' },
                { y: '-=22', duration: 200, yoyo: true, repeat: 2 },
              ],
              onComplete: () => {
                hand.destroy();
                resolve();
              },
            });
          }),
      },
      () => this.pointArrow(),
    ];
  }

  /** A plank of the board flies to a gap by itself; it stays when it fits and falls back when not. */
  flyTo(pick, name) {
    return {
      name,
      limit: 12000,
      run: () =>
        new Promise((resolve) => {
          const plank = pick && (pick.plank ?? this.choices.find((c) => c.token === pick.token));
          const result = plank ? helperPlaces(this.deck, pick.gap, pick.token) : null;
          if (!result) return resolve();
          const s = this.lay.spots[pick.gap];
          plank.setDepth(Z.drag).setAngle(0);
          this.tweens.add({
            targets: plank,
            x: s.x,
            y: s.y - 70,
            duration: 650,
            ease: 'Sine.easeInOut',
            onComplete: () =>
              (result.fits ? this.layDown(plank, pick.gap) : this.bounceOff(plank, pick.gap)).run().then(resolve),
          });
        }),
    };
  }

  /** After a helper's plank: go on like after the child's own, but a plank that fell back changes nothing. */
  afterHelp() {
    if (!this.deck.open.length) this.afterLaid();
    else this.pointArrow();
  }

  /** Level 2: Piko has a try and lays a plank himself. He is right only about every second time. */
  pikoTries() {
    if (this.rules) {
      const gap = nextGap(this.deck);
      const right = this.rightWay(gap);
      const plank = guessChoice(right?.plank, this.choices, { random: Math.random });
      const pick = plank === right?.plank ? right : { gap, plank, via: false, back: plank.token !== plank.orig };
      return [
        this.say('piko.myTry'),
        () => this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
        ...this.helperWay(pick, 'piko lays a plank'),
        () => this.afterHelp(),
      ];
    }
    return [
      this.say('piko.myTry'),
      () => this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      { name: 'piko picks', limit: 14000, run: () => this.flyTo(pikoPicks(this.deck), 'piko lays a plank').run() },
      () => this.afterHelp(),
    ];
  }

  /** Level 3, only where there is no other way: the right plank goes into the next gap by itself. */
  rescue() {
    if (this.rules) return [...this.helperWay(this.rightWay(nextGap(this.deck)), 'rescue'), () => this.afterHelp()];
    return [
      { name: 'rescue', limit: 14000, run: () => this.flyTo(rescuePick(this.deck), 'rescue').run() },
      () => this.afterHelp(),
    ];
  }

  // ---------- the plus-1 machine ----------

  drawMachine() {
    if (!this.rules) return;
    // A child who does not know the machine yet sees it work once, and the arrow and lights.
    this.magicGuide = app.needsGuide('magic');
    this.guide ||= this.magicGuide;
    const L = this.mlay;
    this.machineImg = this.add
      .image(L.x - 4, L.funnel.top - 4, machineKey(this.task.params))
      .setOrigin(0)
      .setScale(HALF)
      .setDepth(Z.machine);
    const t = this.task.params.machine.tester.token;
    const plank = this.plank(t, 0, 0, 1, Z.ball);
    const star = this.add.image(40, -34, STAR_KEY).setScale(0.8); // in its corner, so the dots stay to be seen
    const c = this.add
      .container(L.tester.x + 10, L.tester.y - 2, [plank, star])
      .setDepth(Z.ball)
      .setScale(TESTER);
    Object.assign(c, { plank, token: t, orig: t, home: { x: L.tester.x + 10, y: L.tester.y - 2 } });
    c.setSize(100, 80);
    c.setInteractive({ draggable: true, useHandCursor: true });
    this.tester = c;
  }

  /** A plank shows `token`. */
  showToken(plank, token) {
    plank.token = token;
    (plank.plank ?? plank).setFrame(plankKey(this.task.params.tokens[token]));
  }

  testerHome(duration = 300) {
    const t = this.tester;
    this.showToken(t, t.orig);
    return new Promise((resolve) =>
      this.tweens.add({
        targets: t,
        x: t.home.x,
        y: t.home.y,
        angle: 0,
        scale: TESTER,
        duration,
        ease: 'Quad.easeOut',
        onComplete: () => (t.setDepth(Z.ball), resolve()),
      }),
    );
  }

  /** A plank that goes back to the board, for whatever reason, goes back as it was. */
  asItWas(plank) {
    if (plank.token !== plank.orig) this.showToken(plank, plank.orig);
    if (this.out === plank) this.out = null;
  }

  /** A plank goes through the machine: the test plank shows itself and hops home; a plank of the board waits at the mouth (and the one that waited there goes back). It changes once: what comes out is made from the plank as it hung on the board. */
  runMachine(plank) {
    const tester = plank === this.tester;
    return machineRun(this, plank, {
      lay: this.mlay,
      machineImg: this.machineImg,
      scale: tester ? TESTER : HALF * this.board.scale,
      tester,
      home: () => this.testerHome(420),
      inside: () => {
        const again = !tester && plank.token !== plank.orig;
        if (tester) this.testerRuns += 1;
        else {
          this.runs += 1;
          if (this.out && this.out !== plank) this.backToBoard(this.out, 420);
          this.out = plank;
        }
        this.showToken(plank, transform({ token: plank.orig }, this.rules).token);
        plank.setAngle(0);
        return { again };
      },
      at: () =>
        tester ? { x: this.mlay.out.x, y: this.mlay.bottom - 34 } : { x: this.mlay.out.x, y: this.mlay.bottom - 30 },
    });
  }

  afterMachine() {
    this.busy = false;
    this.pointArrow();
  }

  /** The right plank for `gap` and its way: as it is, back to the board first (changed in vain), or through the machine. */
  rightWay(gap) {
    if (gap === null) return null;
    const need = this.task.params.sequence[gap];
    const direct = this.choices.find((c) => c.token === need);
    if (direct) return { gap, plank: direct, via: false, back: false };
    const back = this.choices.find((c) => c.orig === need);
    if (back) return { gap, plank: back, via: false, back: true };
    const via = this.choices.find((c) => transform({ token: c.orig }, this.rules).token === need);
    return via ? { gap, plank: via, via: true, back: via.token !== via.orig } : null;
  }

  /** A helper's plank: back to the board first when it was changed in vain, through the machine when that makes it fit, then into the gap. */
  helperWay(pick, name) {
    if (!pick?.plank) return [];
    const plank = pick.plank;
    return [
      ...(pick.back ? [() => this.backToBoard(plank, 380), this.wait(420)] : []),
      ...(pick.via ? [this.runMachine(plank)] : []),
      this.flyTo(
        { gap: pick.gap, plank, token: pick.via ? transform({ token: plank.orig }, this.rules).token : plank.orig },
        name,
      ),
    ];
  }

  leave(quick) {
    if (this.rules) app.recordControl('magic', this.result);
    super.leave(quick);
  }

  /** Level 4: Piko offers the other way. The child may also stay, so the arrow shows the gap again. */
  otherWay() {
    return [...super.otherWay(), () => this.pointArrow()];
  }

  // ---------- the bridge is whole: across and down the slide ----------

  crossAndSlide() {
    const { slide, right } = this.AT;
    const base = { x: slide.x + this.use.climb.x, y: slide.y + this.use.climb.base };
    return [
      () => {
        this.busy = true;
        this.clearSigns();
        this.back?.setVisible(false);
        sfx.chime();
      },
      this.wait(350),
      this.move(this.child, { x: right - 30, duration: 2300, bob: 14 }, this.piko, { x: right - 150, delay: 260 }),
      // The slide stands further back: both walk to its ladder and get smaller on the way.
      {
        name: 'to the ladder',
        limit: 6000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.add({
              targets: this.child,
              x: base.x,
              y: base.y,
              scale: CHILD * SMALL,
              duration: 700,
              ease: 'Sine.easeInOut',
              onUpdate: () => this.stepSound(),
            });
            this.tweens.add({
              targets: this.piko,
              x: base.x - 30,
              y: base.y - 54 * PIKO * SMALL,
              scale: PIKO * SMALL,
              duration: 800,
              ease: 'Sine.easeInOut',
              onComplete: resolve,
            });
          }),
      },
      ...this.slideSteps(),
    ];
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'right' / 'wrong' (a plank of the board for the next gap), 'gap', 'back'. */
  screenOf(what) {
    const gap = nextGap(this.deck);
    const fits = (c) => gap !== null && c.token === this.task.params.sequence[gap];
    if (this.rules) {
      if (what === 'machine') return this.onScreen({ x: this.mlay.funnel.x, y: this.mlay.y + 40 });
      if (what === 'tester') return this.onScreen(this.tester);
      if (what === 'out') return this.onScreen(this.out);
      if (what === 'raw')
        return this.onScreen(
          gap === null
            ? null
            : this.choices.find(
                (c) =>
                  c.token === c.orig &&
                  !fits(c) &&
                  transform({ token: c.orig }, this.rules).token === this.task.params.sequence[gap],
              ),
        );
    }
    if (what === 'right') return this.onScreen(this.choices.find(fits));
    if (what === 'wrong') return this.onScreen(this.choices.find((c) => !fits(c)));
    if (what === 'gap') return this.onScreen(gap === null ? null : this.lay.spots[gap]);
    return this.onScreen(what === 'back' ? this.back : null);
  }
}
