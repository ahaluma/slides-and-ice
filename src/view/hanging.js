/**
 * A board that hangs on two ropes from high above, as the boards with the planks over a bridge.
 * Automats with more than one place to put something keep their things on such a board over the
 * places: the child takes each thing down to its place, and no place lies on the way to another
 * one (core/drop.js, `crossedWays`). `top` is the top of the board, `x` its middle. Without
 * `ropes`, the scene hangs it itself (under another board).
 */
export function drawHangingBoard(scene, { x, width, top }, depth, { ropes = true } = {}) {
  const g = scene.add.graphics().setDepth(depth);
  g.lineStyle(5, 0xb9783f, 1);
  if (ropes) {
    g.lineBetween(x - width / 2 + 34, -1500, x - width / 2 + 34, top + 4);
    g.lineBetween(x + width / 2 - 34, -1500, x + width / 2 - 34, top + 4);
  }
  g.fillStyle(0x000000, 0.12);
  g.fillRoundedRect(x - width / 2, top + 6, width, 20, 10);
  g.fillStyle(0xc98a4c, 1);
  g.fillRoundedRect(x - width / 2, top, width, 20, 10);
  g.fillStyle(0xe7b077, 1);
  g.fillRoundedRect(x - width / 2, top, width, 8, 4);
  return g;
}
