import { STAGE } from '../stage.js';

/**
 * Where everything of the ball bridge is in the close-up, without pictures. Piko and the child on
 * the near bank with the tray for the balls of another colour, the row of places over the river,
 * the slide on the far bank. The ball machines stand on a board that hangs over the bridge.
 */
export const AT = {
  piko: { x: 40, y: 650 },
  child: { x: 150, y: 648 },
  left: 300, // the edges of the two banks
  right: 880,
  deck: STAGE.ground - 5,
  board: { x: 560, y: 300 }, // the middle of the board's top: the machines stand on it
  slide: { x: 896, y: 273 },
  tray: { x: 244, y: STAGE.ground - 20 },
};

export const BALL = 40; // radius of a ball in its place on the bridge
export const SMALL_BALL = 17; // radius of a ball in a globe
export const MACHINE = { width: 120, body: 100, globe: 84 }; // the body stands on the board, the globe on the body

/** The places of `n` balls side by side over the river: { pitch, spots }. */
export function placeLayout(n) {
  const pitch = Math.min((AT.right - AT.left) / n, 2 * BALL + 40);
  const first = (AT.left + AT.right) / 2 - ((n - 1) * pitch) / 2;
  return { pitch, spots: Array.from({ length: n }, (_, i) => ({ x: first + i * pitch, y: AT.deck - BALL + 1 })) };
}

const PITCH = 210;

/** The machines on the board: { width, shelf, machines: [{ x, body, globe, spout }] }. */
export function machineLayout(k) {
  const first = AT.board.x - ((k - 1) * PITCH) / 2;
  const shelf = AT.board.y;
  return {
    width: k * PITCH + 40,
    shelf,
    machines: Array.from({ length: k }, (_, i) => {
      const x = first + i * PITCH;
      const body = { x, y: shelf - MACHINE.body / 2 };
      return {
        x,
        body,
        globe: { x, y: shelf - MACHINE.body - MACHINE.globe + 12 },
        spout: { x: x + MACHINE.width / 2 - 6, y: shelf - 30 },
      };
    }),
  };
}

/** Where `n` balls lie in a globe, from the bottom up, packed in rows. */
export function globeSpots(n, globe) {
  const out = [];
  const d = SMALL_BALL * 2 + 2;
  const rows = [3, 4, 3, 4, 2];
  let k = 0;
  for (let r = 0; k < n && r < rows.length; r++) {
    const inRow = Math.min(rows[r], n - k);
    for (let i = 0; i < inRow; i++, k++)
      out.push({ x: globe.x + (i - (inRow - 1) / 2) * d, y: globe.y + MACHINE.globe - 16 - SMALL_BALL - r * (d - 5) });
  }
  return out;
}
