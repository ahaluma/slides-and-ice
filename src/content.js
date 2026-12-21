import skills from './data/skills.json';
import obstacles from './data/obstacles.json';
import playthings from './data/playthings.json';
import template from './data/missions/piko-lost.json';
import meadow from './data/regions/meadow.json';
import forest from './data/regions/forest.json';
import { createCatalog } from './core/catalog.js';
import { matchAmount, matchNumeral, completeAmount } from './tasks/amounts/logic.js';
import { patternRow } from './tasks/pattern-row/logic.js';
import { numberRow } from './tasks/number-row/logic.js';
import { balance } from './tasks/balance/logic.js';
import { slopeOne, slopeDiff } from './tasks/slope/logic.js';
import { shapes } from './tasks/shapes/logic.js';
import { orderSize } from './tasks/order-size/logic.js';
import { position } from './tasks/position/logic.js';
import { chance } from './tasks/chance/logic.js';
import { flashAmount } from './tasks/subitize/logic.js';
import { compareLength } from './tasks/length/logic.js';
import { plankPair } from './tasks/plank-pair/logic.js';
import { twoFunnels, funnelFive } from './tasks/split/logic.js';
import { sortPieces } from './tasks/sort/logic.js';
import { weighNumeral } from './tasks/weigh/logic.js';
import { lockerNumeral } from './tasks/numerals/logic.js';
import { changeFive } from './tasks/five-frame/logic.js';
import { countKnocks } from './tasks/knocks/logic.js';
import { ordinalWagon } from './tasks/ordinal/logic.js';
import { countDown } from './tasks/count-back/logic.js';
import { eggFive, eggTen } from './tasks/friends/logic.js';
import { compareJars } from './tasks/compare-jars/logic.js';
import { symmetry } from './tasks/symmetry/logic.js';
import { gateTasks } from './tasks/gate/logic.js';
import { plugNumeral } from './tasks/plug-numeral/logic.js';

/**
 * Everything the game is made of, in one place: the data under src/data and the math of every
 * task type. To add a task type, write its folder under src/tasks and list it here.
 */
export const content = {
  skills,
  template,
  regions: { meadow, forest },
  catalog: createCatalog({
    obstacles,
    playthings,
    taskTypes: [
      matchAmount,
      matchNumeral,
      completeAmount,
      patternRow,
      numberRow,
      balance,
      slopeOne,
      slopeDiff,
      shapes,
      orderSize,
      position,
      chance,
      compareLength,
      plankPair,
      flashAmount,
      twoFunnels,
      funnelFive,
      sortPieces,
      weighNumeral,
      lockerNumeral,
      changeFive,
      countKnocks,
      ordinalWagon,
      countDown,
      eggFive,
      eggTen,
      compareJars,
      symmetry,
      plugNumeral,
      ...gateTasks,
    ],
  }),
};
