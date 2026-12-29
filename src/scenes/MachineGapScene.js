import { app } from '../app.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { nextSlot } from '../obstacles/slots.js';
import {
  createMagic,
  feed,
  revert,
  taken,
  isChanged,
  transform,
  rightPiece,
  pikoPicksMagic,
  fitsAfter,
} from '../machines/magic/logic.js';
import { magicLayout, overMachine, magicSpot } from '../machines/magic/layout.js';
import { machineKey } from '../view/magicart.js';
import { Z } from './CloseUp.js';
import { GapScene, HALF } from './GapScene.js';
import { machineRun } from './magicrig.js';

/**
 * A bridge with empty places that can take a magic machine (machines/magic): the stone bridge
 * (colour and form) and the stairs (minus 1). Without a machine it is the plain bridge (GapScene).
 *
 * With the machine, one or two pieces are missing and raw ones lie there instead. The machine
 * stands on the near bank: a piece dropped on it comes out at its mouth changed, as the picture on
 * its face shows. A test piece on its roof may go through as often as the child likes and hops
 * back. Using the machine is never a mistake; a changed piece that goes back to the board (it did
 * not fit, or was let go anywhere else) goes back as it was, so the child can always undo the
 * machine. A piece goes through once: put in again, it comes out as it went in.
 *
 * A bridge extends this and gives, besides GapScene's: `magicAt()` (where everything is with the
 * machine; `machine.x` is the machine's left edge), `machinePieces()` (the piece objects of
 * `this.params`, which the machine changes in place), `testerKey(info)`, `testerScale`,
 * `outSeat(piece)` (where a piece waits at the mouth) and may change `outKey(info)`.
 */
export class MachineGapScene extends GapScene {
  create() {
    const p = this.task.params;
    this.params = p.machine ? structuredClone(p) : p;
    this.magic = null;
    this.testerImg = null;
    this.testerRuns = 0;
    // A scene is used again for the next obstacle of its kind, with or without a machine.
    this.plainAT ??= this.AT;
    this.AT = p.machine ? this.magicAt() : this.plainAT;
    if (p.machine) {
      this.magic = createMagic({ rules: this.params.machine.rules, pieces: this.machinePieces() });
      this.mlay = magicLayout({ x: this.AT.machine?.x, stacked: this.params.machine.rules.length > 1 });
    }
    super.create();
  }

  /** On the board, or waiting at the machine's mouth. */
  seatOf(piece) {
    return piece.atOut ? this.outSeat(piece) : this.seat(piece);
  }

  /** Where the test piece sits on the machine's roof. */
  testerSpot() {
    return this.mlay.tester;
  }

  /** The picture of a piece that waits at the mouth. */
  outKey(info) {
    return this.pieceKey(info, false);
  }

  // ---------- the magic machine ----------

  drawExtras() {
    if (!this.magic) return;
    // A child who does not know the machine yet sees it work once, and the arrow and lights.
    this.magicGuide = app.needsGuide('magic');
    this.guide ||= this.magicGuide;
    const L = this.mlay;
    this.machineImg = this.add
      .image(L.x - 4, L.funnel.top - 4, machineKey(this.params))
      .setOrigin(0)
      .setScale(HALF)
      .setDepth(Z.machine);
    const t = this.params.machine.tester;
    const home = this.testerSpot();
    this.testerImg = this.add
      .image(home.x, home.y, this.testerKey(t))
      .setScale(HALF * this.testerScale)
      .setDepth(Z.ball);
    this.testerImg.info = t;
    this.testerImg.setInteractive({ draggable: true, useHandCursor: true });
  }

  intro() {
    if (!this.magic) return super.intro();
    const L = this.mlay;
    director.play([
      this.wait(450),
      ...this.lightUp([
        ...this.slots.open.map((i) => [this.lay.spots[i].x, this.lay.spots[i].y, this.glow(i)]),
        [this.AT.board.x, this.board.shelf - 50, Math.min(this.board.width / 2, 200)],
      ]),
      ...(this.magicGuide
        ? [this.light(L.x + L.width / 2, L.y + L.height / 2 - 30, 130), this.runMachine(this.testerImg)]
        : []),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }
  tourExtras() {
    const L = this.mlay;
    return [
      ...super.tourExtras(),
      ...(this.magic
        ? [this.light(L.x + L.width / 2, L.y + L.height / 2 - 30, 130), this.runMachine(this.testerImg)]
        : []),
    ];
  }

  pickUp(piece) {
    if (piece !== this.testerImg) return super.pickUp(piece);
    if (this.busy || this.won) return;
    this.held = piece;
    this.help.activity();
    this.pointer?.destroy();
    this.pointer = null;
    piece.setDepth(Z.drag);
    sfx.tap();
  }

  /** A tapped piece may also go into the machine; the test piece only there. */
  tapSpots(piece) {
    if (!this.magic) return super.tapSpots(piece);
    const machine = [magicSpot(this.mlay)];
    return piece === this.testerImg ? machine : [...super.tapSpots(piece), ...machine];
  }

  /** Let go on the machine, the piece goes in; the test piece anywhere else hops home. Everything else is the bridge's. */
  letGo(piece) {
    if (piece !== this.held) return;
    if (this.magic && !this.busy && overMachine(this.mlay, piece.x, piece.y)) {
      this.held = null;
      this.help.activity();
      this.busy = true;
      director.play([this.runMachine(piece), () => this.afterMachine()]);
      return;
    }
    if (piece === this.testerImg) {
      this.held = null;
      this.help.activity();
      this.testerHome();
      return;
    }
    super.letGo(piece);
  }

  afterMachine() {
    this.busy = false;
    this.pointArrow();
  }

  testerHome(duration = 300) {
    const t = this.testerImg;
    t.info = this.params.machine.tester;
    t.setTexture(this.testerKey(t.info));
    const home = this.testerSpot();
    return new Promise((resolve) =>
      this.tweens.add({
        targets: t,
        x: home.x,
        y: home.y,
        angle: 0,
        scale: HALF * this.testerScale,
        duration,
        ease: 'Quad.easeOut',
        onComplete: () => (t.setDepth(Z.ball), resolve()),
      }),
    );
  }

  /**
   * A piece goes through the machine. The test piece shows itself at the mouth a moment and hops
   * back home as it was; a piece of the bridge waits at the mouth (and the one that waited there
   * goes back to the board as it was).
   */
  runMachine(piece) {
    const tester = piece === this.testerImg;
    return machineRun(this, piece, {
      lay: this.mlay,
      machineImg: this.machineImg,
      scale: HALF * (tester ? this.testerScale : 1),
      tester,
      home: () => this.testerHome(420),
      inside: () => {
        if (tester) {
          this.testerRuns += 1;
          piece.setTexture(this.testerKey(transform(piece.info, this.params.machine.rules)));
          return { again: false };
        }
        const { back, again } = feed(this.magic, piece.info.id);
        if (back !== null) this.sendBack(this.choices.find((c) => c.info.id === back));
        piece.atOut = true;
        piece.setTexture(this.outKey(piece.info));
        return { again };
      },
      at: () => (tester ? { x: this.mlay.out.x, y: this.mlay.bottom - 40 } : this.outSeat(piece)),
    });
  }

  /** A changed piece goes back to the board as it was before the machine. */
  sendBack(piece) {
    if (!piece) return;
    revert(this.magic, piece.info.id);
    piece.atOut = false;
    piece.setTexture(this.pieceKey(piece.info, false));
    const at = this.seat(piece);
    this.tweens.add({
      targets: piece,
      x: at.x,
      y: at.y,
      angle: 0,
      scale: HALF,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => piece.setDepth(Z.ball),
    });
  }

  /** A changed piece that goes back to the board, for whatever reason, goes back as it was (machines/magic). */
  returned(piece) {
    if (!this.magic) return;
    if (isChanged(this.magic, piece.info.id)) revert(this.magic, piece.info.id);
    else if (this.magic.out === piece.info.id) this.magic.out = null;
    piece.atOut = false;
    piece.setTexture(this.pieceKey(piece.info, false));
  }

  goIn(piece, slot) {
    if (this.magic) {
      taken(this.magic, piece.info.id);
      piece.atOut = false;
    }
    return super.goIn(piece, slot);
  }

  leave(quick) {
    if (this.magic) app.recordControl('magic', this.result);
    super.leave(quick);
  }

  // ---------- help with the machine ----------

  /** Level 1: the hand taps the test piece, then shows the way from the board through the machine (when the next place needs it) to the place. */
  showSteps() {
    if (!this.magic) return super.showSteps();
    const L = this.mlay;
    return [
      {
        name: 'hand shows the way through the machine',
        limit: 14000,
        run: () =>
          new Promise((resolve) => {
            const slot = nextSlot(this.slots);
            if (slot === null) return resolve();
            const s = this.lay.spots[slot];
            const via = rightPiece(this.slots, this.magic)?.via;
            const home = this.testerSpot();
            const hand = this.hand(home.x + 6, home.y + 10);
            const path = [
              { y: '-=16', duration: 220, yoyo: true, repeat: 1 },
              { x: this.AT.board.x + 6, y: this.board.shelf + 30, duration: 800, ease: 'Sine.easeInOut' },
              { y: '-=16', duration: 220, yoyo: true, repeat: 1 },
              ...(via
                ? [
                    { x: L.funnel.x + 6, y: L.funnel.top + 10, duration: 800, ease: 'Sine.easeInOut' },
                    { y: '-=16', duration: 220, yoyo: true, repeat: 1 },
                    { x: L.out.x + 6, y: L.out.y, duration: 600, ease: 'Sine.easeInOut' },
                  ]
                : []),
              { x: s.x + 6, y: s.y - 8, duration: 900, ease: 'Sine.easeInOut' },
              { y: '-=22', duration: 200, yoyo: true, repeat: 2 },
            ];
            this.tweens.chain({ targets: hand, tweens: path, onComplete: () => (hand.destroy(), resolve()) });
          }),
      },
      () => this.pointArrow(),
    ];
  }

  /** A helper's piece: back to the board first when it was changed in vain, through the machine when that makes it fit, then into the place. */
  viaMachine(pick, name) {
    if (!pick) return [];
    const piece = this.choices.find((c) => c.info.id === pick.id);
    if (!piece) return [this.flyTo(pick, name)];
    return [
      ...(pick.back ? [() => this.sendBack(piece), this.wait(450)] : []),
      ...(pick.via ? [this.runMachine(piece)] : []),
      this.flyTo(pick, name),
    ];
  }

  pikoTries() {
    if (!this.magic) return super.pikoTries();
    return [
      this.say('piko.myTry'),
      () => this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      ...this.viaMachine(pikoPicksMagic(this.slots, this.magic), 'piko puts a piece in'),
      () => this.afterHelp(),
    ];
  }

  rescue() {
    if (!this.magic) return super.rescue();
    return [...this.viaMachine(rightPiece(this.slots, this.magic), 'rescue'), () => this.afterHelp()];
  }

  // ---------- for the browser tests ----------

  /** Besides the bridge's: 'machine', 'tester', 'out', 'right' (a piece that fits the next place as it is), 'raw' (a piece the machine makes fit the next place), 'never' (a piece that fits nowhere, not even after the machine). */
  screenOf(what) {
    if (!this.magic) return super.screenOf(what);
    const L = this.mlay;
    const slot = nextSlot(this.slots);
    const free = this.choices.filter((c) => this.slots.free.includes(c.info.id));
    if (what === 'machine') return this.onScreen({ x: L.funnel.x, y: L.y + 40 });
    if (what === 'tester') return this.onScreen(this.testerImg);
    if (what === 'out') return this.onScreen(this.choices.find((c) => c.atOut));
    if (what === 'right') {
      const r = rightPiece(this.slots, this.magic);
      return this.onScreen(r && !r.via && !r.back ? this.choices.find((c) => c.info.id === r.id) : null);
    }
    if (what === 'raw')
      return this.onScreen(
        slot === null
          ? null
          : free.find(
              (c) =>
                !this.slots.check(this.params, slot, c.info.id) &&
                !isChanged(this.magic, c.info.id) &&
                fitsAfter(this.slots, this.magic, slot, c.info.id),
            ),
      );
    if (what === 'never')
      return this.onScreen(
        free.find((c) =>
          this.slots.open.every(
            (i) => !this.slots.check(this.params, i, c.info.id) && !fitsAfter(this.slots, this.magic, i, c.info.id),
          ),
        ),
      );
    if (what === 'wrong')
      return this.onScreen(slot === null ? null : free.find((c) => !this.slots.check(this.params, slot, c.info.id)));
    return super.screenOf(what);
  }
}
