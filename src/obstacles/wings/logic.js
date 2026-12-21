import { createSlots } from '../slots.js';

/**
 * The butterfly bridge without pictures. A butterfly sits in the middle of the deck; the fields of
 * its left wing hold tiles, the fields of its right wing are empty. A tile fits a field of the
 * right wing when it is the mirror image of the left tile across the body (tasks/symmetry); the
 * rest is the bridge with empty places (obstacles/slots.js).
 */
export const createWings = (params, check) =>
  createSlots(params, { count: params.left.length, pieces: params.tiles.map((t) => t.id), check });
