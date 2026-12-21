import { createSlots } from '../slots.js';

/**
 * The building-plan bridge without pictures. The deck is a grid of empty fields; the lid of a
 * crate on the near bank shows the plan, the same grid with coloured tiles. A tile fits a field
 * when it is the kind the plan shows there (tasks/position/logic.js); the rest is the bridge with
 * empty places (obstacles/slots.js). Fields are numbered row by row, the back row first.
 */
export const createPlan = (params, check) =>
  createSlots(params, { count: params.plan.length, pieces: params.tiles.map((t) => t.id), check });
