/**
 * The parcel train, without pictures: a train of equal wagons with its engine on one side, a
 * board that says which wagon the parcel goes into, the parcel, and the door behind the train.
 *
 * - Right wagon: the parcel stays in it, the train whistles and drives off, the way to the door is
 *   free and the door opens.
 * - Wrong wagon: the wagon shakes the parcel off, the parcel goes back. It counts as a mistake, and
 *   the parcel rests for a moment (`REST_MS`), so trying one wagon after another does not win.
 *
 * state: { wagons, answer, mistakes, tried, open }
 * The task type (src/tasks/ordinal) makes the params.
 */
import { answerOf } from '../../tasks/ordinal/logic.js';

export const REST_MS = 1500;

/** The wagon that is right comes from the rule (counted from the engine) when the task names its place. */
export function createTrain({ wagons, answer, place, from }) {
  return {
    wagons,
    answer: place !== undefined ? answerOf(wagons, place, from) : answer,
    mistakes: 0,
    tried: [],
    open: false,
  };
}

/** The parcel goes into wagon `index`. Returns { open } or null for no wagon. */
export function load(train, index) {
  if (train.open) return { open: true };
  if (!(index >= 0 && index < train.wagons)) return null;
  if (index === train.answer) {
    train.open = true;
    return { open: true };
  }
  train.mistakes += 1;
  train.tried.push(index);
  return { open: false };
}
