// Where the places and the ball are in the toy room (docs/stages.md), as boxes { x, y, w, h } on the stage.
// Pure, so the rule "no place lies on the way to another one" (src/core/targets.js) is tested without a page.
// The ball is BALL wide; `ballStart` is its top left corner.

export const BALL = 90;

/** At the table (and the box): the table at tx, the box beside it at the top level. */
export function wherePlaces(two) {
  const tx = two ? 200 : 470;
  return {
    tx,
    places: {
      'table.on': { x: tx + 110, y: 238, w: 120, h: 100 },
      'table.under': { x: tx + 110, y: 515, w: 120, h: 100 },
      'table.beside': { x: tx + 370, y: 515, w: 120, h: 100 },
      'box.on': { x: 860, y: 318, w: 120, h: 100 },
      'box.beside': { x: 1050, y: 515, w: 120, h: 100 },
    },
  };
}

/** In front of, behind and between the boxes: the boxes at their x. */
export function frontPlaces(two) {
  const boxes = two ? { red: 330, blue: 750 } : { red: 540 };
  const places = {};
  for (const [c, x] of Object.entries(boxes)) {
    places[`${c}.front`] = { x: x + 40, y: 545, w: 120, h: 110 };
    places[`${c}.behind`] = { x: x + 40, y: 328, w: 120, h: 100 };
  }
  places['both.between'] = { x: 560, y: 500, w: 160, h: 110 };
  return { boxes, places };
}

/** The baskets in a row. */
export function sidePlaces(n) {
  const gap = n === 2 ? 360 : n === 3 ? 280 : 230;
  const x0 = Math.round(640 - ((n - 1) * gap) / 2) - 85;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * gap, y: 390, w: 170, h: 170 }));
}

/**
 * The toy train: the engine and n wagons; a place is a wagon, from just over its top down. Only so close over
 * the wagons, so a ball carried slantwise to a far wagon does not stop at a near one.
 */
export function ordinalPlaces(n, left) {
  const unit = 175,
    total = (n + 1) * unit - 25,
    x0 = Math.round(640 - total / 2);
  const engineX = left ? x0 : x0 + n * unit;
  const wagonX = (at) => (left ? x0 + (at + 1) * unit : x0 + at * unit);
  return { engineX, wagons: Array.from({ length: n }, (_, at) => ({ x: wagonX(at), y: 450, w: 150, h: 130 })) };
}

/**
 * Where the ball waits, so that no place lies on its way to another one: high on the wall at the table; at two
 * boxes on the floor at the back between them; over the baskets and the train in the middle.
 */
export function ballStart(kind, two = false) {
  if (kind === 'where') return { x: 895, y: 55 };
  if (kind === 'front') return two ? { x: 575, y: 255 } : { x: 1120, y: 60 };
  if (kind === 'ordinal') return { x: 595, y: 20 };
  return { x: 595, y: 60 };
}

/** The middle of the ball at its start. */
export const ballMiddle = (start) => ({ x: start.x + BALL / 2, y: start.y + BALL / 2 });
