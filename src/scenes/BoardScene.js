import { createSlots } from '../obstacles/slots.js';
import { boardAt, deckLayout, rowsLayout, UNIT, THICK, ROCK } from '../obstacles/board/layout.js';
import { boardKey } from '../view/boardart.js';
import { STAGE } from '../obstacles/stage.js';
import { sfx } from '../core/sfx.js';
import { Z } from './CloseUp.js';
import { GapScene, HALF } from './GapScene.js';

/**
 * The close-up of the board bridge. A small stream, no bridge over it. Boards of different lengths
 * lie on the meadow of the near bank, each in its own row. The child lays one over the stream:
 * long enough, it lies on both banks and both walk over it (tasks/length/logic.js); too short, one
 * end tips into the water and it goes back. On level 3 a big stone lies on the far bank: a board
 * that is too long hits it, the stone shakes and the board goes back. Everything else, the dragging and the help, is the
 * bridge with empty places (GapScene), with one place: the stream.
 */
export class BoardScene extends GapScene {
  constructor() {
    super('Board');
  }

  create() {
    this.AT = boardAt(this.task.params);
    super.create();
  }

  createModel(check) {
    const p = this.task.params;
    return createSlots(p, { count: 1, pieces: p.boards.map((b) => b.id), check });
  }

  placeLayout() {
    return deckLayout(this.AT);
  }

  boardLayout() {
    return rowsLayout(this.task.params);
  }

  pieceInfos() {
    return this.task.params.boards;
  }

  pieceKey(info) {
    return boardKey(info.len);
  }

  /** A board lies in its row, its left end where the row says. */
  seat(board) {
    const s = this.board.spots[board.place];
    return { x: s.x + (board.info.len * UNIT) / 2, y: s.y };
  }

  arrowY() {
    return STAGE.ground - 110;
  }

  glow() {
    return Math.max(70, this.lay.width / 2 + 10);
  }

  /** Nothing over the stream: what is missing is the bridge itself. On level 3, the stone on the far bank. */
  drawDeck() {
    const x = this.AT.rock;
    if (x == null) return;
    const { width: w, height: h } = ROCK;
    const y = STAGE.ground + 6;
    const g = this.add.graphics({ x: x + w / 2, y }).setDepth(Z.inside);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, 0, w + 16, 16);
    g.fillStyle(0x7d8a96, 1);
    g.fillRoundedRect(-w / 2, -h, w, h, { tl: 30, tr: 26, bl: 10, br: 10 });
    g.fillStyle(0xaab6c1, 1);
    g.fillRoundedRect(-w / 2 + 6, -h + 6, w - 22, h - 22, 20);
    g.fillStyle(0xffffff, 0.35);
    g.fillEllipse(-w / 4, -h + 18, 18, 10);
    this.rock = g;
  }

  /** The boards lie on the meadow, each on a patch of flattened grass. */
  drawBoard() {
    const g = this.add.graphics().setDepth(Z.inside);
    this.task.params.boards.forEach((b, i) => {
      const s = this.board.spots[i];
      g.fillStyle(0x4ea84b, 0.45);
      g.fillEllipse(s.x + (b.len * UNIT) / 2, s.y + THICK / 2 + 4, b.len * UNIT + 30, 18);
    });
    this.pieceInfos().forEach((info, i) => this.newPiece(info, i));
  }

  /** Too short: it lies over the stream, one end tips into the water, and it goes back to its row. Too long: it hits the stone. */
  bounceOff(board) {
    if (board.info.len > this.task.params.gap) return this.hitsRock(board);
    return {
      name: 'board too short',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const s = this.lay.spots[0];
          const half = (board.info.len * UNIT) / 2;
          // It lies with its left end on the near bank, so the gap shows at the far end.
          const x = this.AT.left - 6 + half;
          this.tweens.chain({
            targets: board,
            tweens: [
              { x, y: s.y, scale: HALF, angle: 0, duration: 200, ease: 'Quad.easeOut' },
              { angle: 4, duration: 260, yoyo: true, hold: 120, ease: 'Sine.easeInOut' },
              { angle: 22, x: x + 10, y: s.y + 22, duration: 300, ease: 'Quad.easeIn', onStart: () => sfx.boing() },
              { y: s.y + 30, duration: 180, yoyo: true, ease: 'Sine.easeInOut' },
            ],
            onComplete: () => {
              this.splash(x + half * 0.85, STAGE.ground + 20);
              this.backToBoard(board, 480);
              this.time.delayedCall(520, resolve);
            },
          });
        }),
    };
  }

  /** The board comes down over the stream, its far end bumps into the stone, the stone shakes, and the board goes back. */
  hitsRock(board) {
    return {
      name: 'board too long',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const s = this.lay.spots[0];
          const half = (board.info.len * UNIT) / 2;
          // Its far end stops at the stone, so it hangs back over the near bank.
          const x = this.AT.rock - half - 4;
          this.tweens.chain({
            targets: board,
            tweens: [
              { x: x - 30, y: s.y - 60, scale: HALF, angle: 0, duration: 220, ease: 'Quad.easeOut' },
              { x: x + 6, y: s.y - 14, duration: 240, ease: 'Quad.easeIn', onComplete: () => this.shake() },
              { x: x - 24, angle: -6, duration: 160, ease: 'Quad.easeOut' },
              { angle: 6, duration: 110, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' },
            ],
            onComplete: () => {
              this.backToBoard(board, 480);
              this.time.delayedCall(520, resolve);
            },
          });
        }),
    };
  }

  shake() {
    sfx.boing();
    if (!this.rock) return;
    this.tweens.add({ targets: this.rock, x: this.rock.x + 5, duration: 50, yoyo: true, repeat: 3 });
  }

  /** The boards that are left fade away, so nobody walks over them, and both go over the board. */
  crossing() {
    const { right } = this.AT;
    return [
      () => this.tweens.add({ targets: this.choices, alpha: 0, duration: 400 }),
      this.move(this.child, { x: right - 30, duration: 2300, bob: 14 }, this.piko, { x: right - 150, delay: 260 }),
    ];
  }

  /** A few drops jump up where the board touched the water. */
  splash(x, y) {
    for (const dx of [-26, 0, 26]) {
      const d = this.add.circle(x + dx, y, dx ? 6 : 8, 0xffffff, 0.9).setDepth(Z.sign);
      this.tweens.add({
        targets: d,
        y: y - 34 + Math.abs(dx) / 2,
        x: x + dx * 1.5,
        alpha: 0,
        duration: 520,
        ease: 'Quad.easeOut',
        onComplete: () => d.destroy(),
      });
    }
  }
}
