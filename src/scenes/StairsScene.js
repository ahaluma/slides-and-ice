import { createSlots } from '../obstacles/slots.js';
import { AT, MAGIC_AT, stairLayout, rackLayout } from '../obstacles/stairs/layout.js';
import { blockKey, testBlockKey } from '../view/stairsart.js';
import { STAGE } from '../obstacles/stage.js';
import { PLATE, dashedPath } from '../view/place.js';
import { Z, PIKO } from './CloseUp.js';
import { HALF } from './GapScene.js';
import { MachineGapScene } from './MachineGapScene.js';

/**
 * The close-up of the stairs bridge. A high bridge stands over the river, whole. Only the stair
 * up to it from the near bank is broken: some steps are missing, also in the middle. Each step is
 * one unit higher than the one before. The blocks lie on a rack that hangs over the bridge; picked
 * up, a block stands up. It fits a gap only when it is exactly as long as that step
 * (tasks/order-size/logic.js). Everything else, the dragging and the help, is the bridge with
 * empty places (GapScene). Then both climb the stair, cross, go down on the far bank and slide.
 *
 * With the minus-1 machine (machines/magic, MachineGapScene) the block of one step is missing and
 * a block one unit longer lies on the rack instead. Through the machine it comes out one unit
 * shorter and stands beside the machine, ready to go in.
 */
export class StairsScene extends MachineGapScene {
  constructor() {
    super('Stairs');
    this.AT = AT;
  }

  /** The places are the missing steps, in order from the bottom. */
  createModel(check) {
    const p = this.params;
    return createSlots(p, {
      count: p.gaps.length,
      pieces: p.blocks.map((b) => b.id),
      check: (params, slot, id) => check(params, params.gaps[slot], id),
    });
  }

  placeLayout() {
    this.stair = stairLayout(this.params.lengths, this.AT);
    const gaps = this.params.gaps;
    return { ...this.stair, spots: gaps.map((g) => this.stair.spots[g]), steps: gaps.map((g) => this.stair.steps[g]) };
  }

  boardLayout() {
    return rackLayout(this.params.blocks.length, this.AT);
  }

  pieceInfos() {
    return this.params.blocks;
  }

  look() {
    return { unit: this.stair.unit, width: this.stair.width, dots: this.params.dots };
  }

  // ---------- with the minus-1 machine ----------

  magicAt() {
    return MAGIC_AT;
  }

  machinePieces() {
    return this.params.blocks;
  }

  get testerScale() {
    return 0.6;
  }

  testerKey(info) {
    return testBlockKey(info.len, this.look());
  }

  /** The test block stands on the machine's roof, left of the funnel. */
  testerSpot() {
    const h = this.params.machine.tester.len * this.stair.unit * this.testerScale;
    return { x: this.mlay.x + 24, y: this.mlay.y - h / 2 - 4 };
  }

  /** A block the machine made stands in front of its mouth, on the ground (beside the machine it would look like a step of the stair). */
  outSeat(block) {
    return { x: this.mlay.out.x, y: STAGE.ground + 2 - (block.info.len * this.stair.unit) / 2 };
  }

  outKey(info) {
    return this.pieceKey(info, true);
  }

  pieceKey(info, standing) {
    return blockKey(info.len, standing, this.look());
  }

  /** On the rack a block lies, its left end at the shelf's start. */
  seat(block) {
    const s = this.board.spots[block.place];
    return { x: s.x + (block.info.len * this.stair.unit) / 2, y: s.y };
  }

  picked(block) {
    block.setTexture(this.pieceKey(block.info, true));
  }

  returned(block) {
    super.returned(block);
    block.setTexture(this.pieceKey(block.info, false));
  }

  fitIn(block) {
    block.setTexture(this.pieceKey(block.info, true));
  }

  arrowY(slot) {
    return this.lay.steps[slot].top - 46;
  }

  glow() {
    return 40;
  }

  /** The rack: two ropes from above, a shelf for every block. */
  drawBoard() {
    const { width, shelves } = this.board;
    const x = this.AT.rack.x;
    const g = this.add.graphics().setDepth(Z.machine);
    g.lineStyle(5, 0xb9783f, 1);
    g.lineBetween(x - width / 2 + 8, -1500, x - width / 2 + 8, shelves.at(-1) + 4);
    g.lineBetween(x + width / 2 - 8, -1500, x + width / 2 - 8, shelves.at(-1) + 4);
    for (const y of shelves) {
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(x - width / 2, y, width, 12, 6);
      g.fillStyle(0xe7b077, 1);
      g.fillRoundedRect(x - width / 2, y, width, 5, 2.5);
    }
    this.pieceInfos().forEach((info, i) => this.newPiece(info, i));
  }

  /** The high bridge, the stair with its gaps, and the whole stair down on the far bank. */
  drawDeck() {
    const { left, right, deck, down } = this.AT;
    const ground = STAGE.ground;
    const g = this.add.graphics().setDepth(Z.inside);
    // Pillars, the deck and its rails.
    for (const x of [left + 8, right - 8]) {
      g.fillStyle(0xb9783f, 1);
      g.fillRoundedRect(x - 12, deck, 24, ground - deck + 40, 8);
    }
    g.fillStyle(0x8a5a2f, 0.4);
    g.fillRoundedRect(left - 4, deck + 6, right - left + 8, 22, 9);
    g.fillStyle(0xe7b077, 1);
    g.fillRoundedRect(left - 4, deck, right - left + 8, 22, 9);
    g.lineStyle(4, 0xb9783f, 1);
    g.strokeRoundedRect(left - 4, deck, right - left + 8, 22, 9);
    g.lineStyle(7, 0xc98a4c, 1);
    for (const x of [left + 8, right - 8]) g.lineBetween(x, deck, x, deck - 80);
    g.lineBetween(left + 8, deck - 76, right - 8, deck - 76);
    g.lineBetween(left + 8, deck - 40, right - 8, deck - 40);
    // The stair down on the far bank: whole.
    const n = 5;
    for (let i = 0; i < n; i++) {
      const h = ((ground - deck) * (n - i)) / n;
      g.fillStyle(0xd99a5b, 1);
      g.fillRoundedRect(right + (i * down) / n, ground - h, down / n + 2, h, 4);
    }
    // The steps that stand, and the dashed places of the missing ones.
    const p = this.params;
    this.stair.steps.forEach((step, i) => {
      if (p.gaps.includes(i)) return;
      this.add
        .image(step.x + step.width / 2, step.top + step.height / 2, this.pieceKey({ len: p.lengths[i] }, true))
        .setScale(HALF)
        .setDepth(Z.ball);
    });
    p.gaps.forEach((gi, slot) => {
      const step = this.stair.steps[gi];
      const m = this.add.graphics().setDepth(Z.leaf);
      // An empty place (view/place.js): opaque plate, dark dashed edge down to the ground.
      m.fillStyle(PLATE, 1);
      m.fillRoundedRect(step.x + 2, step.top, step.width - 4, STAGE.ground - step.top, 8);
      dashedPath(m, [
        [step.x + 2, step.top],
        [step.x + step.width - 2, step.top],
        [step.x + step.width - 2, STAGE.ground],
        [step.x + 2, STAGE.ground],
      ]);
      this.marks[slot] = m;
    });
  }

  /** Up the stair, over the high bridge and down on the far bank. */
  crossing() {
    const { left, right, deck, down } = this.AT;
    const foot = 648 - STAGE.ground;
    const lift = 54 * PIKO;
    const x0 = this.stair.steps[0].x;
    const way = [
      { x: x0, y: STAGE.ground + foot, duration: 500 },
      { x: left, y: deck + foot, duration: 1300 },
      { x: right, y: deck + foot, duration: 1400 },
      { x: right + down, y: STAGE.ground + foot, duration: 700 },
    ];
    return [
      {
        name: 'over the high bridge',
        limit: 16000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.chain({
              targets: this.child,
              tweens: way.map((w) => ({ ...w, onUpdate: () => this.stepSound() })),
            });
            this.tweens.chain({
              targets: this.piko,
              delay: 350,
              tweens: way.map((w) => ({ ...w, x: w.x - 70, y: w.y - lift - foot + 2 })),
              onComplete: resolve,
            });
          }),
      },
    ];
  }
}
