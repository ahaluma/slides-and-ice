import Phaser from '../phaser.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import {
  createSorter,
  putIn,
  homeOf,
  showOne,
  pikoPicks,
  rescuePieces,
  stillWanted,
  REST_MS,
} from '../obstacles/sorter/logic.js';
import {
  AT,
  STAGE,
  SIZE,
  compartmentSpots,
  boardSpots,
  boardOf,
  catchSlot,
  MOUTH,
  GRAB,
} from '../obstacles/sorter/layout.js';
import { pieceKey, markKey } from '../view/sorterart.js';
import { drawHangingBoard } from '../view/hanging.js';
import { CloseUp, Z } from './CloseUp.js';
import { drawDoorway, openDoorAndSlide } from './doorway.js';

/**
 * The close-up of the sorting automat. Three slots on top of the machine, each under a yellow funnel
 * and with a round mark
 * of what it takes (a colour, a shape, or a size); a glass compartment under each shows with empty
 * rings how many pieces it still wants. Mixed pieces lie on a board that hangs high over the machine,
 * exactly as many as fit into the compartments, as the planks over a bridge. The child drags each piece down into a funnel;
 * only a funnel and its column catch, so a piece let go on the way goes back to the board.
 *
 * Right slot: the piece drops into its compartment. When every compartment is full, the door opens.
 * Wrong slot: the piece goes in, jumps out again with a boing and wobbles back to the board; the
 * pieces are grey for a moment (they rest), so trying every slot does not win.
 *
 * Nobody speaks. Help after a pause or a mistake (core/help.js): Piko's hand carries one piece to
 * the slot that takes it; then Piko puts one in himself (right only about half the time); at the
 * end all wanted pieces but one go in by themselves and the last one blinks, or Piko offers another way.
 */
export class SorterScene extends CloseUp {
  constructor() {
    super('Sorter');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.sorter = createSorter(p);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.resting = false;
    this.blink = null;
    drawDoorway(this, AT);
    this.drawSlide();
    this.drawMachine();
    this.drawBoard();
    this.placeFigures();
    this.dragInput({ lift: true });
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.pieces.some((x) => x.held);
  }

  // ---------- drawing ----------

  drawMachine() {
    const p = this.task.params;
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 80, 30);
    this.add
      .image(m.x - 10, m.y - 10, 'sorter-machine')
      .setOrigin(0)
      .setScale(0.5)
      .setDepth(Z.machine);
    // A yellow funnel on top over each slot, as on the other automats: the pieces go in there.
    this.funnels = AT.slots.map((s) =>
      this.add
        .image(s.x, AT.funnel.y, 'door-funnel')
        .setOrigin(0.5, 16 / 60)
        .setScale(AT.funnel.scale)
        .setDepth(Z.slot),
    );
    this.marks = p.values.map((v, i) => {
      const r = p.feature === 'size' ? SIZE.mark[v] : AT.mark.r - 8;
      return this.add
        .image(AT.slots[i].x, AT.mark.y, markKey(p.feature, v))
        .setDisplaySize(r * 2.4, r * 2.4)
        .setDepth(Z.slot);
    });
    // The empty rings: how many each compartment still wants.
    this.rings = p.values.map((v, i) =>
      compartmentSpots(i, p.per).map((s) => {
        const ring = this.add.graphics({ x: s.x, y: s.y }).setDepth(Z.tube - 0.5);
        ring.lineStyle(3, 0x9db8c0, 1);
        ring.strokeCircle(0, 0, SIZE.inside.medium);
        return ring;
      }),
    );
  }

  /** The board hangs on two ropes from above, as at the bridges; the pieces stand on it. */
  drawBoard() {
    const p = this.task.params;
    const { x, width, top } = boardOf(p.pieces.length);
    drawHangingBoard(this, { x, width, top }, Z.basket);
    this.spots = boardSpots(p.pieces.map((x) => SIZE.tray[x.size]));
    this.pieces = p.pieces.map((x, i) => {
      const r = SIZE.tray[x.size];
      const img = this.add
        .image(this.spots[i].x, this.spots[i].y, pieceKey(x.shape, x.color))
        .setDisplaySize(r * 2.4, r * 2.4)
        .setDepth(Z.ball);
      Object.assign(img, { id: x.id, spot: i, size: x.size, r });
      // Every piece, also a small one, is taken by a finger anywhere within GRAB of its middle.
      img.setInteractive({
        draggable: true,
        hitArea: new Phaser.Geom.Circle(img.width / 2, img.height / 2, GRAB / img.scaleX),
        hitAreaCallback: Phaser.Geom.Circle.Contains,
        useHandCursor: true,
      });
      return img;
    });
  }

  pieceOf(id) {
    return this.pieces.find((x) => x.id === id);
  }

  // ---------- the question shows itself ----------

  /** The marks, the board and the compartments light up; an arrow stays over the slots. */
  intro() {
    const lights = [
      ...AT.slots.map((s) => [s.x, (AT.funnel.y + AT.mark.y) / 2, 70]),
      [AT.board.x, AT.board.top - 40, 150],
      ...AT.slots.map((s) => [s.x, (AT.compartment.top + AT.compartment.bottom) / 2, 60]),
    ];
    director.play([
      this.wait(450),
      ...this.lightUp(lights),
      () => {
        if (this.guide) this.arrowAtSlots();
        this.busy = false;
      },
    ]);
  }
  pointTheWay() {
    this.arrowAtSlots();
  }

  arrowAtSlots() {
    this.arrow = this.add
      .image(AT.slots[1].x, AT.funnel.y - 24, 'door-arrow')
      .setOrigin(84 / 90, 0.5)
      .setAngle(90)
      .setScale(0.5)
      .setDepth(Z.sign);
    this.tweens.add({
      targets: this.arrow,
      y: this.arrow.y - 14,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // ---------- the child's hands ----------

  pickUp(piece) {
    if (this.busy || this.resting || piece.done) return;
    piece.held = true;
    this.help.activity();
    piece.setDepth(Z.drag);
    this.tweens.killTweensOf(piece);
    piece.setDisplaySize(piece.r * 2.8, piece.r * 2.8);
    sfx.tap();
  }

  /** The funnel that would take the piece glows. */
  aimOf(piece) {
    const index = catchSlot(piece.x, piece.y);
    return index < 0 ? null : { x: AT.slots[index].x, y: AT.funnel.y + 4, r: MOUTH };
  }

  /** A tapped piece may go into every funnel. */
  tapSpots() {
    return AT.slots.map((s, i) => ({ x: s.x, y: AT.funnel.y + 4, r: MOUTH, hit: (x, y) => catchSlot(x, y) === i }));
  }

  letGo(piece) {
    if (!piece.held) return;
    piece.held = false;
    const index = catchSlot(piece.x, piece.y);
    this.help.activity();
    if (this.busy || this.resting || index < 0) return this.backToBoard(piece);
    this.drop(piece, index, { byChild: true });
  }

  backToBoard(piece, delay = 0) {
    const s = this.spots[piece.spot];
    piece.setDepth(Z.ball);
    return new Promise((resolve) =>
      this.tweens.add({
        targets: piece,
        x: s.x,
        y: s.y,
        displayWidth: piece.r * 2.4,
        displayHeight: piece.r * 2.4,
        delay,
        duration: 280,
        ease: 'Quad.easeOut',
        onComplete: resolve,
      }),
    );
  }

  /** The piece goes into the slot at `index`. The child's wrong piece is a mistake; Piko's is not. */
  drop(piece, index, { byChild }) {
    this.clearSigns();
    const slot = AT.slots[index];
    const right = homeOf(this.sorter, piece.id) === index;
    const answer = byChild || right ? putIn(this.sorter, piece.id, index) : { result: 'wrong', open: false };
    this.busy = true;
    const toSlot = {
      name: 'to the slot',
      limit: 3000,
      run: () =>
        new Promise((resolve) =>
          this.tweens.add({
            targets: piece,
            x: slot.x,
            y: AT.funnel.y + 2,
            displayWidth: piece.r * 2.2,
            displayHeight: piece.r * 2.2,
            duration: 220,
            ease: 'Quad.easeOut',
            onComplete: resolve,
          }),
        ),
    };
    if (answer.result === 'in') {
      const k = this.sorter.inside[index].length - 1;
      const place = compartmentSpots(index, this.sorter.per)[k];
      const r = SIZE.inside[piece.size];
      piece.done = true;
      piece.disableInteractive();
      return director.play([
        toSlot,
        {
          name: 'falls in',
          limit: 3000,
          run: () =>
            new Promise((resolve) => {
              piece.setDepth(Z.tube);
              sfx.pop();
              this.tweens.add({
                targets: piece,
                x: place.x,
                y: place.y,
                displayWidth: r * 2.4,
                displayHeight: r * 2.4,
                duration: 380,
                ease: 'Bounce.easeOut',
                onComplete: resolve,
              });
            }),
        },
        ...(answer.open
          ? [() => (this.result = this.round.solve()), this.wait(300), ...this.openAndSlide()]
          : [() => (this.busy = false)]),
      ]);
    }
    // Not taken: it jumps out again and goes back.
    if (byChild && answer.result === 'wrong') this.round.mistake();
    return director.play([
      toSlot,
      {
        name: 'jumps out',
        limit: 4000,
        run: () =>
          new Promise((resolve) => {
            sfx.boing();
            this.tweens.add({ targets: this.marks[index], scale: '*=1.2', duration: 150, yoyo: true, repeat: 1 });
            this.tweens.add({
              targets: piece,
              y: piece.y - 60,
              angle: { from: -16, to: 16 },
              duration: 160,
              yoyo: true,
              repeat: 2,
              ease: 'Sine.easeInOut',
              onComplete: () => (piece.setAngle(0), resolve()),
            });
          }),
      },
      { name: 'back', limit: 3000, run: () => this.backToBoard(piece) },
      ...(byChild && answer.result === 'wrong' ? this.rest() : []),
      () => {
        this.busy = false;
        if (byChild && answer.result === 'wrong') this.help.mistake();
      },
    ]);
  }

  /** After a wrong piece the pieces on the board are grey for a moment and cannot be taken. */
  rest() {
    const waiting = () => this.pieces.filter((x) => !x.done);
    return [
      () => {
        this.resting = true;
        waiting().forEach((x) => x.setTint(0xaab4b8));
      },
      this.wait(this.restMs(REST_MS)),
      () => {
        this.resting = false;
        waiting().forEach((x) => x.clearTint());
      },
    ];
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    super.clearSigns();
    this.blink?.stop();
    this.blink = null;
  }

  /** Level 1: Piko's hand carries one piece to the slot that takes it, as a shadow. It shows where, the child puts it in. */
  showSteps() {
    const one = showOne(this.sorter);
    if (!one) return [];
    const piece = this.pieceOf(one.id);
    const slot = AT.slots[one.index];
    return [
      {
        name: 'hand shows where',
        limit: 10000,
        run: () =>
          new Promise((resolve) => {
            const hand = this.hand(piece.x + 6, piece.y - 4);
            const ghost = this.add
              .image(piece.x, piece.y, piece.texture.key)
              .setDisplaySize(piece.r * 2.4, piece.r * 2.4)
              .setAlpha(0.6)
              .setDepth(Z.drag);
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=14', duration: 220, yoyo: true, repeat: 1 },
                {
                  x: slot.x + 6,
                  y: AT.funnel.y + 2,
                  duration: 1000,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => ghost.setPosition(hand.x - 6, hand.y + 4),
                },
                {
                  y: '+=0',
                  duration: 300,
                  onStart: () => this.tweens.add({ targets: ghost, y: AT.funnel.y + 50, alpha: 0, duration: 280 }),
                },
              ],
              onComplete: () => (hand.destroy(), ghost.destroy(), resolve()),
            });
          }),
      },
    ];
  }

  /** Level 2: Piko puts one piece in himself. He is right only about half the time; a wrong one jumps out. Then the hand points at the board. */
  pikoTries() {
    const pick = pikoPicks(this.sorter);
    if (!pick) return [];
    const piece = this.pieceOf(pick.id);
    return [
      this.say('piko.myTry'),
      this.together({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      { name: 'piko puts one in', limit: 12000, run: () => this.drop(piece, pick.index, { byChild: false }) },
      this.wait(300),
      () => this.pointAt(AT.board.x, AT.board.top + 60),
    ];
  }

  /** Level 3, only where there is no other way: the wanted pieces but one go in by themselves; the last one blinks. */
  rescue() {
    const plan = rescuePieces(this.sorter);
    return [
      ...plan.map(({ id, index }) => ({
        name: 'goes in',
        limit: 8000,
        run: () => this.drop(this.pieceOf(id), index, { byChild: false }),
      })),
      () => {
        const last = stillWanted(this.sorter)[0];
        if (last === undefined) return;
        const piece = this.pieceOf(last);
        this.blink = this.tweens.add({
          targets: piece,
          scale: { from: piece.scale, to: piece.scale * 1.18 },
          duration: 360,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    ];
  }

  openAndSlide() {
    return openDoorAndSlide(this, AT);
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen: 'piece:<id>', 'slot:<index>', 'back'. */
  screenOf(what) {
    if (what === 'back') return this.onScreen(this.back);
    const [kind, n] = what.split(':');
    if (kind === 'piece') return this.onScreen(this.pieceOf(Number(n)));
    if (kind === 'slot') return this.onScreen({ x: AT.slots[Number(n)].x, y: AT.slot.y });
    return null;
  }
}
