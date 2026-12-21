import { createSlots } from '../obstacles/slots.js';
import { pierAt, partsLayout, shelfLayout, THICK } from '../obstacles/pier/layout.js';
import { plankKey, signKey, PLANK_ORIGIN } from '../view/pierart.js';
import { STAGE } from '../obstacles/stage.js';
import { drawPlace, EDGE } from '../view/place.js';
import { sfx } from '../core/sfx.js';
import { Z } from './CloseUp.js';
import { GapScene, HALF } from './GapScene.js';

/**
 * The close-up of the pier bridge (Plankenbrücke mit Pfeiler). A stone pier stands in the river and
 * splits it in two parts. The child lays one plank from the near bank to the pier and one from the
 * pier to the far bank (tasks/plank-pair/logic.js); the two meet on the pier. A plank as long as
 * its part stays; one too short tips into the water at its far end, one too long sticks out and
 * wobbles back. Both go back to the board, and each is a mistake. Everything else, the dragging and
 * the help, is the bridge with empty places (GapScene), with two places.
 */
export class PierScene extends GapScene {
  constructor() {
    super('Pier');
  }

  create() {
    this.AT = pierAt(this.task.params);
    super.create();
  }

  createModel(check) {
    const p = this.task.params;
    return createSlots(p, { count: 2, pieces: p.planks.map((b) => b.id), check });
  }

  placeLayout() {
    return partsLayout(this.task.params, this.AT);
  }

  boardLayout() {
    return shelfLayout(this.task.params, this.AT);
  }

  pieceInfos() {
    return this.task.params.planks;
  }

  pieceKey(info) {
    return plankKey(info.len, this.AT.unit, this.task.params.digits);
  }

  newPiece(info, i) {
    return super.newPiece(info, i).setOrigin(PLANK_ORIGIN.x, PLANK_ORIGIN.y);
  }

  seat(piece) {
    return this.board.spots[piece.info.id];
  }

  arrowY() {
    return this.AT.deck - 46;
  }

  glow(slot) {
    return Math.max(50, this.lay.widths[slot] / 2 + 14);
  }

  /** The stone pier in the river, the empty parts, and from level 2 the sign with the whole over the river. */
  drawDeck() {
    this.drawPier();
    this.drawParts();
    if (this.task.params.sign) this.drawSign();
  }

  /**
   * A pier of grey stone blocks, a little wider at its foot, with a broad cap stone on top that the
   * two planks rest on. The water flows round it: a light ring where it stands in the water, and
   * below that it is tinted by the water. At both banks a low stone edge holds the plank ends.
   */
  drawPier() {
    const { pier, deck, left, right } = this.AT;
    const top = deck + THICK / 2 + 1;
    const half = 26;
    const foot = 32;
    const bottom = 760;
    const g = this.add.graphics().setDepth(Z.inside);
    g.fillStyle(0x000000, 0.16);
    g.fillRect(pier - half + 6, top + 10, half * 2, bottom - top);
    // The body, wider at the foot.
    g.fillStyle(0x8e99a4, 1);
    g.fillPoints(
      [
        { x: pier - half, y: top + 8 },
        { x: pier + half, y: top + 8 },
        { x: pier + foot, y: bottom },
        { x: pier - foot, y: bottom },
      ],
      true,
    );
    g.fillStyle(0x76818c, 1);
    g.fillPoints(
      [
        { x: pier + half - 11, y: top + 8 },
        { x: pier + half, y: top + 8 },
        { x: pier + foot, y: bottom },
        { x: pier + foot - 13, y: bottom },
      ],
      true,
    );
    // The joints between the stone blocks, every other row offset.
    g.lineStyle(2, 0x5f6973, 0.85);
    for (let y = top + 24, r = 0; y < bottom; y += 16, r++) {
      const w = half + ((foot - half) * (y - top)) / (bottom - top);
      g.lineBetween(pier - w, y, pier + w, y);
      for (const dx of r % 2 ? [-10, 14] : [2]) g.lineBetween(pier + dx, y - 16, pier + dx, y);
    }
    // The cap stone the two planks rest on.
    g.fillStyle(0x6b7580, 1);
    g.fillRoundedRect(pier - half - 10, top + 2, (half + 10) * 2, 12, 4);
    g.fillStyle(0xc3ccd4, 1);
    g.fillRoundedRect(pier - half - 10, top - 1, (half + 10) * 2, 11, 4);
    // The water round the pier.
    const water = 676;
    g.fillStyle(0x2f8fe0, 0.4);
    g.fillPoints(
      [
        { x: pier - half - 3, y: water },
        { x: pier + half + 3, y: water },
        { x: pier + foot, y: bottom },
        { x: pier - foot, y: bottom },
      ],
      true,
    );
    g.lineStyle(4, 0xffffff, 0.8);
    g.strokeEllipse(pier, water, half * 2 + 30, 12);
    g.lineStyle(3, 0xffffff, 0.5);
    g.lineBetween(pier + half + 20, water + 10, pier + half + 44, water + 10);
    g.lineBetween(pier - half - 40, water + 14, pier - half - 22, water + 14);
    // A low stone edge on each bank where a plank end lies.
    for (const [x, dir] of [
      [left, -1],
      [right, 1],
    ]) {
      const x0 = dir < 0 ? x - 30 : x;
      g.fillStyle(0x7d8892, 1);
      g.fillRoundedRect(x0, top - 2, 30, 30, 5);
      g.fillStyle(0xc3ccd4, 1);
      g.fillRoundedRect(x0, top - 3, 30, 9, 4);
      g.lineStyle(2, 0x5f6973, 0.8);
      g.lineBetween(x0, top + 14, x0 + 30, top + 14);
    }
  }

  /** Each part shows where its plank goes: a dashed outline, and on level 1 (and the near part on level 2) one dashed square for each unit. */
  drawParts() {
    const { unit, deck } = this.AT;
    const p = this.task.params;
    const counted = p.marks === 'both' ? [0, 1] : p.marks === 'left' ? [0] : [];
    p.parts.forEach((len, i) => {
      const s = this.lay.spots[i];
      const w = len * unit;
      const g = this.add.graphics().setDepth(Z.leaf);
      const x0 = s.x - w / 2 + 3;
      const y0 = deck - THICK / 2;
      drawPlace(g, x0, y0, w - 6, THICK);
      if (counted.includes(i)) {
        for (let k = 0; k < len; k++) {
          const cx = s.x - w / 2 + (k + 0.5) * unit;
          if (k) {
            g.lineStyle(2, EDGE, 0.6);
            for (let y = y0 + 5; y < y0 + THICK - 5; y += 8) g.lineBetween(cx - unit / 2, y, cx - unit / 2, y + 4);
          }
          g.lineStyle(3, EDGE, 1);
          g.strokeCircle(cx, deck + 1, 6.5);
        }
      }
      this.marks[i] = g;
    });
  }

  /**
   * Over the river, just above the planks, a white line with a tick at each bank marks the whole
   * width. Its sign hangs under the board, right over the middle of the river, so it says: all of
   * this is so long.
   */
  drawSign() {
    const { left, right, deck } = this.AT;
    const p = this.task.params;
    const y = deck - 34;
    const g = this.add.graphics().setDepth(Z.frame);
    g.lineStyle(4, 0xffffff, 0.9);
    g.lineBetween(left + 2, y, right - 2, y);
    for (const x of [left + 2, right - 2]) g.lineBetween(x, y - 12, x, y + 12);
    const x = (left + right) / 2;
    const top = this.board.shelf + 18;
    const sign = this.add
      .image(x, top + 14, signKey(p.total, p.digits))
      .setOrigin(0.5, 0)
      .setScale(HALF)
      .setDepth(Z.machine);
    const strings = this.add.graphics().setDepth(Z.machine);
    strings.lineStyle(3, 0xb9783f, 1);
    strings.lineBetween(x - 30, top, x - 30, top + 18);
    strings.lineBetween(x + 30, top, x + 30, top + 18);
    this.signs = [g, sign, strings];
  }

  /** The planks lie on a board of one to three shelves that hangs on two ropes over the river. */
  drawBoard() {
    const { width, rows } = this.board;
    const x = this.AT.board.x;
    const g = this.add.graphics().setDepth(Z.machine);
    g.lineStyle(5, 0xb9783f, 1);
    g.lineBetween(x - width / 2 + 24, -1500, x - width / 2 + 24, rows.at(-1) + 4);
    g.lineBetween(x + width / 2 - 24, -1500, x + width / 2 - 24, rows.at(-1) + 4);
    for (const top of rows) {
      g.fillStyle(0x000000, 0.12);
      g.fillRoundedRect(x - width / 2, top + 6, width, 18, 9);
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(x - width / 2, top, width, 18, 9);
      g.fillStyle(0xe7b077, 1);
      g.fillRoundedRect(x - width / 2, top, width, 7, 4);
    }
    this.pieceInfos().forEach((info, i) => this.newPiece(info, i));
  }

  /** Where a part begins: the near bank for the first, the pier for the second. */
  start(slot) {
    return slot === 0 ? this.AT.left : this.AT.pier;
  }

  /** Too short: it lies from the start of its part, the far end tips into the water. Too long: it sticks out over the pier or the bank and wobbles back. */
  bounceOff(piece, slot) {
    const len = piece.info.len * this.AT.unit;
    const short = piece.info.len < this.task.params.parts[slot];
    const x = this.start(slot) + len / 2;
    const y = this.AT.deck;
    const tweens = short
      ? [
          { x, y, scale: HALF, angle: 0, duration: 200, ease: 'Quad.easeOut' },
          { angle: 3, duration: 240, yoyo: true, hold: 100, ease: 'Sine.easeInOut' },
          { angle: 18, x: x + 6, y: y + 20, duration: 300, ease: 'Quad.easeIn', onStart: () => sfx.boing() },
        ]
      : [
          { x, y: y - 10, scale: HALF, angle: 0, duration: 200, ease: 'Quad.easeOut', onComplete: () => sfx.boing() },
          { angle: { from: -6, to: 6 }, duration: 110, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' },
          { y: y - 90, angle: 0, duration: 180, ease: 'Quad.easeOut' },
        ];
    return {
      name: short ? 'plank too short' : 'plank too long',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          this.tweens.chain({
            targets: piece,
            tweens,
            onComplete: () => {
              if (short) this.splash(x + len / 2 - 6, STAGE.ground + 24);
              this.backToBoard(piece, 460);
              this.time.delayedCall(500, resolve);
            },
          });
        }),
    };
  }

  /** The planks that are left and the sign fade, and both walk over the two planks. */
  crossing() {
    const { right } = this.AT;
    return [
      () => this.tweens.add({ targets: [...this.choices, ...(this.signs ?? [])], alpha: 0, duration: 400 }),
      this.move(this.child, { x: right - 30, duration: 2300, bob: 14 }, this.piko, { x: right - 150, delay: 260 }),
    ];
  }

  /** A few drops jump up where the plank touched the water. */
  splash(x, y) {
    for (const dx of [-22, 0, 22]) {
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
