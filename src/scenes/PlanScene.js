import { createPlan } from '../obstacles/plan/logic.js';
import { AT, TILE, PLAN_TILE, fieldLayout, planLayout, boardLayout } from '../obstacles/plan/layout.js';
import { tileKey, FIELD_KEY } from '../view/planart.js';
import { Z } from './CloseUp.js';
import { GapScene, HALF } from './GapScene.js';

/**
 * The close-up of the building-plan bridge. The deck over the river is a grid of empty fields.
 * On the near bank stands a crate; its lid, on a post, shows the plan: the same grid with the
 * tiles in it, never mirrored. The tiles wait on a board over the bridge. A tile goes into a
 * field only when the plan shows that tile there (tasks/position/logic.js). Everything else, the
 * dragging and the help, is the bridge with empty places (GapScene).
 */
export class PlanScene extends GapScene {
  constructor() {
    super('Plan');
    this.AT = AT;
  }

  createModel(check) {
    return createPlan(this.task.params, check);
  }

  placeLayout() {
    const { rows, cols } = this.task.params;
    return fieldLayout(rows, cols);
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

  /** Posts, ropes and beam; on the beam the empty fields, a second row standing on planks behind. */
  drawDeck() {
    this.drawRails(AT.left, AT.right, AT.deck);
    const { rows, cols } = this.task.params;
    if (rows > 1) {
      // The back rows lie on a frame of planks over the front row.
      const g = this.add.graphics().setDepth(Z.inside + 1);
      const top = this.lay.spots[0].y - TILE / 2 - 8;
      const w = (cols - 1) * this.lay.pitch + TILE + 24;
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(590 - w / 2, top, w, AT.deck - top, 12);
      g.fillStyle(0xe7b077, 1);
      g.fillRoundedRect(590 - w / 2 + 8, top + 8, w - 16, AT.deck - top - 16, 8);
    }
    this.lay.spots.forEach(
      (s, i) => (this.marks[i] = this.add.image(s.x, s.y, FIELD_KEY).setScale(HALF).setDepth(Z.leaf)),
    );
  }

  /** The crate on the near bank, and its lid on a post with the plan. */
  drawExtras() {
    const { rows, cols, plan, kinds } = this.task.params;
    const lid = planLayout(rows, cols);
    const g = this.add.graphics().setDepth(Z.inside);
    const { x, y } = AT.crate;
    g.fillStyle(0x8a5a2f, 1);
    g.fillRect(AT.lid.x - 5, AT.lid.y, 10, y - AT.lid.y);
    g.fillStyle(0xc98a4c, 1);
    g.fillRoundedRect(x - 40, y - 74, 80, 74, 6);
    g.lineStyle(4, 0x8a5a2f, 1);
    g.strokeRoundedRect(x - 40, y - 74, 80, 74, 6);
    g.lineBetween(x - 40, y - 50, x + 40, y - 50);
    g.lineBetween(x - 40, y - 26, x + 40, y - 26);
    const sign = this.add.graphics().setDepth(Z.machine);
    sign.fillStyle(0x000000, 0.15);
    sign.fillRoundedRect(AT.lid.x - lid.width / 2, AT.lid.y - lid.height / 2 + 6, lid.width, lid.height, 10);
    sign.fillStyle(0xf3e1c4, 1);
    sign.fillRoundedRect(AT.lid.x - lid.width / 2, AT.lid.y - lid.height / 2, lid.width, lid.height, 10);
    sign.lineStyle(5, 0x8a5a2f, 1);
    sign.strokeRoundedRect(AT.lid.x - lid.width / 2, AT.lid.y - lid.height / 2, lid.width, lid.height, 10);
    this.planned = plan.map((kind, i) =>
      this.add
        .image(lid.spots[i].x, lid.spots[i].y, tileKey(kinds[kind]))
        .setScale((HALF * PLAN_TILE) / TILE)
        .setDepth(Z.machine + 1),
    );
  }

  /** The plan lights up too: it says what goes where. */
  alsoShows() {
    const lid = planLayout(this.task.params.rows, this.task.params.cols);
    return [this.light(AT.lid.x, AT.lid.y, Math.max(lid.width, lid.height) / 2 + 14)];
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
