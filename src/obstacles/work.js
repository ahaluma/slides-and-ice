/**
 * The part of the stage the child plays in at each close-up, by the key of its scene: { from, to },
 * its left and right edge in stage pixels. On a screen held upright the camera shows only this part
 * (core/view.js), so things are as big under a finger as on a phone held sideways. Everything the
 * child touches or has to see lies inside. The door and the slide need not: they come into
 * the picture when the way is open. A bridge with a long board of pieces takes more room (GapScene, `work`). A new close-up needs its line here (test/view.test.js).
 */
export const WORK = {
  Door: { from: 30, to: 800 },
  Flash: { from: 30, to: 800 },
  Funnels: { from: 120, to: 930 },
  Sorter: { from: 320, to: 990 },
  Scale: { from: 0, to: 840 },
  Lockers: { from: 150, to: 800 },
  Change: { from: 0, to: 850 },
  Gate: { from: 150, to: 950 },
  Knock: { from: 150, to: 890 },
  Plugs: { from: 150, to: 870 },
  Train: { from: 220, to: 960 },
  Lift: { from: 30, to: 860 },
  Eggs: { from: 20, to: 800 },
  Jars: { from: 150, to: 810 },
  Planks: { from: 100, to: 940 },
  Seesaw: { from: 60, to: 960 },
  Slope: { from: 10, to: 1030 },
  Stones: { from: 100, to: 940 },
  Plan: { from: 100, to: 940 },
  Wings: { from: 100, to: 940 },
  Balls: { from: 100, to: 940 },
  Stairs: { from: 100, to: 900 },
  Board: { from: 100, to: 960 },
  Pier: { from: 100, to: 940 },
  IceCream: { from: 340, to: 1170 },
};
