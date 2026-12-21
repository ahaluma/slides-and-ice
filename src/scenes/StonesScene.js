import { createStones } from '../obstacles/stones/logic.js';
import { AT, MAGIC_AT, GROW, plateLayout, boardLayout } from '../obstacles/stones/layout.js';
import { stoneKey, holeKey } from '../view/stonesart.js';
import { testerKey } from '../view/magicart.js';
import { Z } from './CloseUp.js';
import { HALF } from './GapScene.js';
import { MachineGapScene } from './MachineGapScene.js';

/**
 * The close-up of the stone bridge. Stone plates lie over the river, each with a hole in a form
 * (circle, square, triangle, rectangle; big or small). The stones wait on a board that hangs over
 * the bridge. Only a stone of the same form and size clicks in (tasks/shapes/logic.js). On level 3
 * the stones lie turned and turn straight as they go in. Everything else, the dragging and the
 * help, is the bridge with empty places (GapScene).
 *
 * With the magic machine (machines/magic) every hole also shows a colour, and one or two stones
 * are missing. The machine stands on the near bank: a stone dropped on it comes out at its mouth
 * with its colour or form changed, as the picture on its face shows. A test stone on its roof may
 * go through as often as the child likes and hops back. Using the machine is never a mistake; a
 * changed stone that goes back to the board (it did not fit, or was let go anywhere else) goes
 * back as it was, so the child can always undo the machine (MachineGapScene).
 */
export class StonesScene extends MachineGapScene {
  constructor() {
    super('Stones');
    this.AT = AT;
  }

  createModel(check) {
    return createStones(this.params, check);
  }

  magicAt() {
    return MAGIC_AT;
  }

  machinePieces() {
    return this.params.stones;
  }

  /** The test stone is drawn smaller than the stones of the bridge. */
  get testerScale() {
    return 0.62;
  }

  testerKey(info) {
    return testerKey(info);
  }

  placeLayout() {
    return plateLayout(this.params.holes.length, this.AT);
  }

  boardLayout() {
    return boardLayout(this.params.stones.length, this.AT);
  }

  pieceInfos() {
    return this.params.stones;
  }

  /** A turned stone shows a picture that is turned itself (see view/stonesart.js). */
  pieceKey(info, inPlace) {
    return stoneKey(info, !inPlace);
  }

  /** Posts, ropes and beam, and on the beam a grey stone plate with a hole for every form. */
  drawDeck() {
    this.drawRails(this.AT.left, this.AT.right, this.AT.deck);
    const g = this.add.graphics().setDepth(Z.leaf);
    const { width, height } = this.lay.plate;
    this.params.holes.forEach((h, i) => {
      const s = this.lay.spots[i];
      g.fillStyle(0x7d8a96, 0.5);
      g.fillRoundedRect(s.x - width / 2, s.y - height / 2 + 7, width, height, 18);
      g.fillStyle(0xaab6c1, 1);
      g.fillRoundedRect(s.x - width / 2, s.y - height / 2, width, height, 18);
      g.lineStyle(5, 0x7d8a96, 1);
      g.strokeRoundedRect(s.x - width / 2, s.y - height / 2, width, height, 18);
      this.marks[i] = this.add
        .image(s.x, s.y, holeKey(h))
        .setScale(HALF)
        .setDepth(Z.leaf + 0.5);
    });
  }

  /** How far a stone reaches below its middle. */
  below(stone) {
    const r = this.params.sizes[stone.info.size] * GROW;
    return { circle: r, square: r * 0.9, rectangle: r * 0.6, triangle: r * 0.8 }[stone.info.shape] ?? r;
  }

  /** Where a stone sits: its bottom on the board's shelf. */
  seat(stone) {
    const s = this.board.spots[stone.place];
    return { x: s.x, y: this.board.shelf - 4 - this.below(stone) * (stone.info.angle ? 1.15 : 1) };
  }

  /** On the ground at the machine's mouth, when it just came out. */
  outSeat(stone) {
    return { x: this.mlay.out.x, y: this.mlay.bottom - 6 - this.below(stone) };
  }

  /** It turns straight on the way in. */
  fitIn(stone) {
    stone.setTexture(this.pieceKey(stone.info, true)).setAngle(stone.info.angle);
  }

  arrowY(slot) {
    return this.lay.spots[slot].y - this.lay.plate.height / 2 - 50;
  }

  glow() {
    return 72;
  }
}
