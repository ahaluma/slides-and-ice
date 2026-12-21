import { createWings } from '../obstacles/wings/logic.js';
import { AT, TILE, wingLayout, boardLayout } from '../obstacles/wings/layout.js';
import { tileKey, FIELD_KEY, BODY_KEY } from '../view/wingsart.js';
import { Z } from './CloseUp.js';
import { GapScene, HALF } from './GapScene.js';

/**
 * The close-up of the butterfly bridge (symmetry). A butterfly sits in the middle of the deck over
 * the river. Its left wing is whole: tiles lie in the fields left of the body. The fields of the
 * right wing are empty. The child lays the mirror image: the tile next to the body on the left
 * belongs next to the body on the right, and a wedge leans the other way. A tile goes in only where
 * it is the mirror image (tasks/symmetry/logic.js). Everything else, the dragging and the help, is
 * the bridge with empty places (GapScene).
 */
export class WingsScene extends GapScene {
  constructor() {
    super('Wings');
    this.AT = AT;
  }

  createModel(check) {
    return createWings(this.task.params, check);
  }

  wings() {
    const { rows, side } = this.task.params;
    return wingLayout(rows, side);
  }

  placeLayout() {
    const w = this.wings();
    return { pitch: w.pitch, spots: w.right, reach: w.reach };
  }

  boardLayout() {
    return boardLayout(this.task.params.tiles.length);
  }

  pieceInfos() {
    return this.task.params.tiles;
  }

  pieceKey(info) {
    return tileKey(this.task.params.kinds[info.kind]);
  }

  seat(tile) {
    return this.board.spots[tile.place];
  }

  arrowY(slot) {
    return this.lay.spots[slot].y - TILE / 2 - 46;
  }

  glow() {
    return 60;
  }

  /** Posts, ropes and beam; the frame of planks under a back row; the butterfly; the left wing's tiles and the right wing's empty fields. */
  drawDeck() {
    this.drawRails(AT.left, AT.right, AT.deck);
    const { rows, left, kinds } = this.task.params;
    const w = this.wings();
    const top = Math.min(...w.left.map((s) => s.y)) - TILE / 2 - 8;
    if (rows > 1) {
      const g = this.add.graphics().setDepth(Z.inside + 0.2);
      const x0 = Math.min(...w.left.map((s) => s.x)) - TILE / 2 - 12;
      const x1 = Math.max(...w.right.map((s) => s.x)) + TILE / 2 + 12;
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(x0, top, x1 - x0, AT.deck - top, 12);
      g.fillStyle(0xe7b077, 1);
      g.fillRoundedRect(x0 + 8, top + 8, x1 - x0 - 16, AT.deck - top - 16, 8);
    }
    this.drawWingShapes(w);
    this.butterfly = this.add
      .image(AT.body, AT.deck - 4, `${BODY_KEY}-${rows}`)
      .setOrigin(0.5, 1)
      .setScale(HALF)
      .setDepth(Z.leaf + 1);
    this.wing = w.left.map((s, k) => this.add.image(s.x, s.y, tileKey(kinds[left[k]])).setScale(HALF).setDepth(Z.leaf));
    this.lay.spots.forEach(
      (s, i) => (this.marks[i] = this.add.image(s.x, s.y, FIELD_KEY).setScale(HALF).setDepth(Z.leaf)),
    );
  }

  /**
   * The wings behind the fields: on each side a large upper lobe and a smaller lower one, light
   * violet with a darker edge, the right side the mirror of the left. They make the deck a butterfly.
   */
  drawWingShapes(w) {
    const g = this.add.graphics().setDepth(Z.inside + 0.5);
    const xs = w.left.map((s) => AT.body - s.x);
    const ys = w.right.map((s) => s.y);
    const reach = Math.max(...xs) + TILE / 2 + 18;
    const top = Math.min(...ys) - TILE / 2;
    const bottom = Math.max(...ys) + TILE / 2;
    for (const dir of [-1, 1]) {
      const cx = AT.body + (dir * reach) / 2;
      const upper = { w: reach + 10, h: bottom - top + 70 };
      const lower = { w: reach * 0.7, h: (bottom - top) * 0.6 + 20 };
      for (const [fill, line] of [
        [0x9c7bd1, 0],
        [0xeadcff, 5],
      ]) {
        g.fillStyle(fill, 1);
        g.fillEllipse(cx + dir * 6, top + upper.h / 2 - 50 + line / 2, upper.w - line * 2, upper.h - line * 2);
        g.fillEllipse(cx - dir * 6, bottom - lower.h / 2 + 18, lower.w - line * 2, lower.h - line * 2);
      }
    }
  }

  /** The left wing lights up too: it says what goes where. */
  alsoShows() {
    const w = this.wings();
    const xs = w.left.map((s) => s.x);
    const ys = w.left.map((s) => s.y);
    return [
      this.light(
        (Math.min(...xs) + Math.max(...xs)) / 2,
        (Math.min(...ys) + Math.max(...ys)) / 2,
        (Math.max(...xs) - Math.min(...xs)) / 2 + TILE / 2 + 10,
      ),
    ];
  }

  /** Over the bridge on the front row. */
  crossing() {
    return [
      this.move(this.child, { x: AT.right - 30, duration: 2300, bob: 14 }, this.piko, {
        x: AT.right - 150,
        delay: 260,
      }),
    ];
  }
}
