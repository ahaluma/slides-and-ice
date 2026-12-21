// The building corner in English.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};

export default {
  number: (n) => W(n),
  mirror: 'Which half makes the picture whole?',
  mirrorResult: 'Now both halves fit together.',
  slope: 'Which block rolls down the ramp?',
  tower: 'Which block stays on top of the tower?',
  solid: { ball: 'The ball', cube: 'The cube', pyramid: 'The pyramid', roll: 'The roll' },
  // Only what happens here: this block on this ramp, on this tower.
  rolls: (solid) => `${solid} rolls down.`,
  stays: (solid) => `${solid} stays where it is.`,
  cupName: { red: 'red', blue: 'blue', yellow: 'yellow' },
  can: (cup) => `Can a marble roll into the ${cup} cup?`,
  canYes: (cup) => `The way is open. Marbles roll into the ${cup} cup.`,
  canNo: (cup) => `The way is shut. No marble gets into the ${cup} cup.`,
  more: 'Which cup do more marbles roll into?',
  moreResult: (cup) => `More marbles rolled into the ${cup} cup.`,
};
