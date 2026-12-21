import { createSlots, nextSlot } from '../slots.js';

/**
 * The stone bridge without pictures. The deck is a row of stone plates, each with a hole in a
 * form; stones wait above the bridge. Only a stone of the same form and size fits into a hole
 * (tasks/shapes/logic.js); the rest is the bridge with empty places (obstacles/slots.js).
 */
export const createStones = (params, check) =>
  createSlots(params, { count: params.holes.length, pieces: params.stones.map((s) => s.id), check });

export const nextHole = nextSlot;
export { whole, place, helperPlaces, fitting, pikoPicks, rescuePick } from '../slots.js';
