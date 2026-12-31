import { director } from '../game.js';
import { content } from '../content.js';
import { sfx } from '../core/sfx.js';
import { nextSlot, place, helperPlaces, fitting, pikoPicks, rescuePick } from '../obstacles/slots.js';
import { FINE } from '../view/svg.js';
import { CloseUp, Z, CHILD, SMALL } from './CloseUp.js';

export const HALF = 1 / FINE; // the pictures are drawn twice as fine as their size

/**
 * What the bridges with empty places in their deck have in common (the stone bridge, the
 * building-plan bridge, the stairs): the river and the rails, a board that hangs above the bridge
 * with the pieces, dragging a piece into a place, and the help. Which piece fits where is the
 * task's own (obstacles/slots.js asks its `check`).
 *
 * The child drags a piece into a place: one that fits stays there; any other wobbles and goes back
 * to the board, and that is a mistake. A piece let go anywhere else goes back too, and that is no
 * mistake. When every place is filled, both walk across and slide down.
 *
 * Nobody speaks. Help comes after a pause or a mistake, one level at a time: the hand shows the
 * way from the board to the place (never which piece), then Piko puts a piece in himself (right
 * only about every second time), and at the end either the right piece goes in by itself or,
 * where there is another way, Piko offers to take it.
 *
 * A bridge extends this and gives: `AT` (where Piko, the child, the banks, the board and the slide
 * are), `createModel()`, `placeLayout()` ({ spots, reach }), `boardLayout()` ({ width, shelf,
 * spots }), `drawDeck()` (the deck with its empty places in `this.marks`), `pieceInfos()` (each
 * with its `id`), `pieceKey(info, inPlace)`, `seat(piece)` (where it sits on the board), and may
 * change `landing(slot)`, `fitIn(piece)`, `picked(piece)`, `returned(piece)`, `drawBoard()` and
 * `crossing()` (how both get over the bridge).
 */
export class GapScene extends CloseUp {
  create() {
    this.setStage();
    this.slots = this.createModel(content.catalog.taskType(this.task.type).check);
    this.lay = this.placeLayout();
    this.board = this.boardLayout();
    this.slideAt = this.AT.slide;
    this.figuresAt = this.AT;
    this.choices = []; // the pieces on the board
    this.marks = {}; // slot -> the picture of its empty place
    this.held = null;
    this.won = false;
    this.drawRiver(this.AT);
    this.drawSlide();
    this.drawDeck();
    this.drawBoard();
    this.drawExtras?.();
    this.placeFigures();
    this.dragInput();
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.won || Boolean(this.held);
  }

  // ---------- drawing ----------

  /** The board hangs on two ropes from above; the pieces to choose from sit on it. */
  drawBoard() {
    const { width, shelf } = this.board;
    const g = this.add.graphics().setDepth(Z.machine);
    const x = this.AT.board.x;
    g.lineStyle(5, 0xb9783f, 1);
    g.lineBetween(x - width / 2 + 30, -1500, x - width / 2 + 30, shelf + 4);
    g.lineBetween(x + width / 2 - 30, -1500, x + width / 2 - 30, shelf + 4);
    g.fillStyle(0x000000, 0.12);
    g.fillRoundedRect(x - width / 2, shelf + 6, width, 20, 10);
    g.fillStyle(0xc98a4c, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 20, 10);
    g.fillStyle(0xe7b077, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 8, 4);
    this.pieceInfos().forEach((info, i) => this.newPiece(info, i));
  }

  newPiece(info, i) {
    const piece = this.add.image(0, 0, this.pieceKey(info, false)).setScale(HALF).setDepth(Z.ball);
    piece.info = info;
    piece.place = i;
    const at = this.seat(piece);
    piece.setPosition(at.x, at.y);
    piece.setInteractive({ draggable: true, useHandCursor: true });
    this.choices.push(piece);
    return piece;
  }

  /** Where a piece goes in its place. */
  landing(slot) {
    return this.lay.spots[slot];
  }

  /** How a piece changes as it goes in (a turned stone turns straight). */
  fitIn() {}

  /** The size of the glow over a place. */
  glow() {
    return 66;
  }

  // ---------- the question shows itself ----------

  /** The places light up, then the board (and what else shows the question); the arrow stays over the first place. A child who masters the controls gets neither. */
  intro() {
    director.play([
      this.wait(450),
      ...this.lightUp([
        ...this.slots.open.map((i) => [this.lay.spots[i].x, this.lay.spots[i].y, this.glow(i)]),
        [this.AT.board.x, this.board.shelf - 50, Math.min(this.board.width / 2, 200)],
      ]),
      ...(this.guide ? (this.alsoShows?.() ?? []) : []),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }
  tourExtras() {
    return this.alsoShows?.() ?? [];
  }

  /** The arrow hangs over the place that comes next. */
  pointArrow() {
    this.arrow?.destroy();
    this.arrow = null;
    if (!this.guide) return;
    const slot = nextSlot(this.slots);
    if (slot === null) return;
    const s = this.lay.spots[slot];
    this.arrow = this.add
      .image(s.x, this.arrowY(slot), 'door-arrow')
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

  pickUp(piece) {
    if (this.busy || this.won || !this.choices.includes(piece)) return;
    this.held = piece;
    this.help.activity();
    this.pointer?.destroy();
    this.pointer = null;
    this.tweens.killTweensOf(piece);
    piece.setDepth(Z.drag).setScale(HALF * 1.1);
    this.picked?.(piece);
    sfx.tap();
  }

  /** A tapped piece may go into every place that is open. */
  tapSpots() {
    return this.slots.open.map((i) => ({ x: this.lay.spots[i].x, y: this.lay.spots[i].y, r: this.glow(i) }));
  }

  /** Let go over a place, the piece is tried there; anywhere else it goes back to the board, and that is no mistake. */
  letGo(piece) {
    if (piece !== this.held) return;
    this.held = null;
    this.help.activity();
    const slot = this.busy ? null : this.slotAt(piece.x, piece.y);
    const result = slot === null ? null : place(this.slots, slot, piece.info.id);
    if (!result) return this.backToBoard(piece);
    this.busy = true;
    if (result.fits) {
      director.play([this.goIn(piece, slot), () => this.afterLaid()]);
    } else {
      this.round.mistake();
      director.play([
        this.bounceOff(piece, slot),
        () => {
          this.busy = false;
          this.help.mistake();
        },
      ]);
    }
  }

  /** The open place a piece is over, or null. */
  slotAt(x, y) {
    const { reach, spots } = this.lay;
    let best = null;
    const far = (i) => Math.hypot((spots[i].x - x) / reach.x, (spots[i].y - y) / reach.y);
    for (const i of this.slots.open)
      if (
        Math.abs(spots[i].x - x) < reach.x &&
        Math.abs(spots[i].y - y) < reach.y &&
        (best === null || far(i) < far(best))
      )
        best = i;
    return best;
  }

  backToBoard(piece, duration = 260) {
    this.returned?.(piece);
    const at = this.seat(piece);
    this.tweens.add({
      targets: piece,
      x: at.x,
      y: at.y,
      angle: 0,
      scale: HALF,
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => piece.setDepth(Z.ball),
    });
  }

  /** The piece fits: it goes into its place and clicks. */
  goIn(piece, slot) {
    return {
      name: 'piece goes in',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          const s = this.landing(slot);
          this.choices.splice(this.choices.indexOf(piece), 1);
          piece.disableInteractive();
          this.clearSigns();
          this.fitIn(piece, slot);
          this.tweens.add({
            targets: piece,
            x: s.x,
            y: s.y,
            angle: 0,
            scale: HALF,
            duration: 220,
            ease: 'Quad.easeOut',
            onComplete: () => {
              piece.setDepth(Z.ball);
              this.marks[slot]?.destroy();
              delete this.marks[slot];
              sfx.pop();
              this.tweens.add({ targets: piece, scale: HALF * 0.94, duration: 90, yoyo: true, onComplete: resolve });
            },
          });
        }),
    };
  }

  /** The piece does not fit: it wobbles over the place and goes back to the board. */
  bounceOff(piece, slot) {
    return {
      name: 'piece does not fit',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const s = this.landing(slot);
          sfx.boing();
          this.tweens.chain({
            targets: piece,
            tweens: [
              { x: s.x, y: s.y - 12, scale: HALF * 1.05, duration: 160 },
              { angle: { from: -13, to: 13 }, duration: 110, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' },
              { y: s.y - 90, angle: 0, duration: 180, ease: 'Quad.easeOut' },
            ],
            onComplete: () => {
              this.backToBoard(piece, 420);
              this.time.delayedCall(460, resolve);
            },
          });
        }),
    };
  }

  /** After a piece that fits: the next place, or the bridge is whole. */
  afterLaid() {
    if (this.slots.open.length) {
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

  /** Level 1: Piko's hand goes from the board down to the place and taps there. It shows the way, never which piece. */
  showSteps() {
    return [
      ...(this.alsoShows?.() ?? []),
      {
        name: 'hand shows the way',
        limit: 10000,
        run: () =>
          new Promise((resolve) => {
            const slot = nextSlot(this.slots);
            if (slot === null) return resolve();
            const s = this.lay.spots[slot];
            const hand = this.hand(this.AT.board.x + 6, this.board.shelf + 30);
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=16', duration: 220, yoyo: true, repeat: 1 },
                { x: s.x + 6, y: s.y - 8, duration: 950, ease: 'Sine.easeInOut' },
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

  /** A piece of the board flies to a place by itself; it stays when it fits and goes back when not. */
  flyTo(pick, name) {
    return {
      name,
      limit: 12000,
      run: () =>
        new Promise((resolve) => {
          const piece = pick && this.choices.find((c) => c.info.id === pick.id);
          const result = piece ? helperPlaces(this.slots, pick.slot, pick.id) : null;
          if (!result) return resolve();
          const s = this.landing(pick.slot);
          piece.setDepth(Z.drag);
          this.tweens.add({
            targets: piece,
            x: s.x,
            y: s.y - 90,
            duration: 650,
            ease: 'Sine.easeInOut',
            onComplete: () =>
              (result.fits ? this.goIn(piece, pick.slot) : this.bounceOff(piece, pick.slot)).run().then(resolve),
          });
        }),
    };
  }

  /** After a helper's piece: go on like after the child's own, but a piece that went back changes nothing. */
  afterHelp() {
    if (!this.slots.open.length) this.afterLaid();
    else this.pointArrow();
  }

  /** Level 2: Piko has a try and puts a piece in himself. He is right only about every second time. */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      () => this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      { name: 'piko picks', limit: 14000, run: () => this.flyTo(pikoPicks(this.slots), 'piko puts a piece in').run() },
      () => this.afterHelp(),
    ];
  }

  /** Level 3, only where there is no other way: the right piece goes into the next place by itself. */
  rescue() {
    return [
      { name: 'rescue', limit: 14000, run: () => this.flyTo(rescuePick(this.slots), 'rescue').run() },
      () => this.afterHelp(),
    ];
  }

  /** Level 4: Piko offers the other way. The child may also stay, so the arrow shows the place again. */
  otherWay() {
    return [...super.otherWay(), () => this.pointArrow()];
  }

  /** Upright: a long board with many pieces hangs out over the part played in, so the view gets as wide as it is. */
  get work() {
    const part = super.work;
    const board = this.board;
    if (!part || !board) return part;
    const half = board.width / 2 + 10;
    return { from: Math.min(part.from, this.AT.board.x - half), to: Math.max(part.to, this.AT.board.x + half) };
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
      this.showAll(),
      ...(this.crossing?.() ?? [
        this.move(this.child, { x: right - 30, duration: 2300, bob: 14 }, this.piko, { x: right - 150, delay: 260 }),
      ]),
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
              y: base.y,
              scale: CHILD * SMALL,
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

  /** Where something is on the screen, in page pixels: 'right' / 'wrong' (a piece of the board for the next place), 'gap', 'back'. */
  screenOf(what) {
    const slot = nextSlot(this.slots);
    const right = slot === null ? null : fitting(this.slots, slot);
    if (what === 'right') return this.onScreen(this.choices.find((c) => c.info.id === right));
    if (what === 'wrong')
      return this.onScreen(
        this.choices.find((c) => slot !== null && !this.slots.check(this.slots.params, slot, c.info.id)),
      );
    if (what === 'gap') return this.onScreen(slot === null ? null : this.lay.spots[slot]);
    return this.onScreen(what === 'back' ? this.back : null);
  }
}
