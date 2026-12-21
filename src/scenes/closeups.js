import { flashTextures } from '../view/flashart.js';
import { funnelsTextures } from '../view/funnelsart.js';
import { sorterTextures } from '../view/sorterart.js';
import { scaleTextures } from '../view/scaleart.js';
import { lockersTextures } from '../view/lockersart.js';
import { changeTextures } from '../view/changeart.js';
import { knockTextures } from '../view/knockart.js';
import { plugsTextures } from '../view/plugsart.js';
import { trainTextures } from '../view/trainart.js';
import { liftTextures } from '../view/liftart.js';
import { eggsTextures } from '../view/eggsart.js';
import { jarsTextures } from '../view/jarsart.js';
import { planksTextures } from '../view/planksart.js';
import { seesawTextures } from '../view/seesawart.js';
import { stonesTextures } from '../view/stonesart.js';
import { planTextures } from '../view/planart.js';
import { wingsTextures } from '../view/wingsart.js';
import { ballsTextures } from '../view/ballsart.js';
import { stairsTextures } from '../view/stairsart.js';
import { boardTextures } from '../view/boardart.js';
import { pierTextures } from '../view/pierart.js';
import { stairLayout, MAGIC_AT as STAIRS_MAGIC_AT } from '../obstacles/stairs/layout.js';

/**
 * The one list of close-ups: for every obstacle kind of src/data/obstacles.json the key of its
 * Phaser scene and the pictures its task needs besides the shared ones. The map opens a close-up
 * from here, and game.js adds (and stops) the scenes from here, so a new obstacle is listed once.
 * A test checks that every obstacle has its close-up.
 */
export const CLOSE_UPS = {
  door: { scene: 'Door', pictures: () => ({}) },
  flash: { scene: 'Flash', pictures: (task) => flashTextures(task.params) },
  funnels: { scene: 'Funnels', pictures: () => funnelsTextures() },
  sorter: { scene: 'Sorter', pictures: (task) => sorterTextures(task.params) },
  scale: { scene: 'Scale', pictures: (task) => scaleTextures(task.params) },
  lockers: { scene: 'Lockers', pictures: (task) => lockersTextures(task.params) },
  change: { scene: 'Change', pictures: () => changeTextures() },
  gate: { scene: 'Gate', pictures: () => ({}) },
  knock: { scene: 'Knock', pictures: () => knockTextures() },
  plugs: { scene: 'Plugs', pictures: (task) => plugsTextures(task.params) },
  train: { scene: 'Train', pictures: (task) => trainTextures(task.params) },
  eggs: { scene: 'Eggs', pictures: (task) => eggsTextures(task.params) },
  jars: { scene: 'Jars', pictures: (task) => jarsTextures(task.params) },
  lift: { scene: 'Lift', pictures: (task) => liftTextures(task.params) },
  planks: { scene: 'Planks', pictures: (task) => planksTextures(task.params) },
  seesaw: { scene: 'Seesaw', pictures: (task) => seesawTextures(task.params) },
  slope: { scene: 'Slope', pictures: (task) => seesawTextures(task.params) },
  stones: { scene: 'Stones', pictures: (task) => stonesTextures(task.params) },
  plan: { scene: 'Plan', pictures: (task) => planTextures(task.params) },
  wings: { scene: 'Wings', pictures: (task) => wingsTextures(task.params) },
  balls: { scene: 'Balls', pictures: (task) => ballsTextures(task.params) },
  stairs: {
    scene: 'Stairs',
    pictures: (task) =>
      stairsTextures(task.params, stairLayout(task.params.lengths, task.params.machine ? STAIRS_MAGIC_AT : undefined)),
  },
  board: { scene: 'Board', pictures: (task) => boardTextures(task.params) },
  pier: { scene: 'Pier', pictures: (task) => pierTextures(task.params) },
};
