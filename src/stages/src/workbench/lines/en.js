// The workbench in English. Number words come from content/lang/en/numbers.js.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};

export default {
  number: (n) => W(n),
  reach: 'Which board reaches across the gap?',
  colour: { red: 'red', blue: 'blue', yellow: 'yellow' },
  reachResult: (colour) => `The ${colour} board is long enough.`,
  order: 'Build a staircase with the boards.',
  orderResult: 'The longest board at the bottom, the shortest at the top.',
  pour: (cups) => `Which cup holds ${cups > 2 ? 'the most' : 'more'} water?`,
  pourResult: (colour, cups) => `The ${colour} cup holds ${cups > 2 ? 'the most' : 'more'} water.`,
  compose: 'Which block fills the hole?',
  composeTwo: 'Which two blocks fill the hole?',
  // Only what the child sees here: no rule about shapes, which would not always hold.
  composeResult: 'Now the hole is full.',
  fit: 'Which block fits in the hole?',
  shape: {
    circle: 'The circle',
    square: 'The square',
    triangle: 'The triangle',
    rectangle: 'The rectangle',
    hexagon: 'The hexagon',
  },
  fitResult: (shape) => `${shape} fits.`,
  measure: 'How many blocks long is the board?',
  measureResult: (n) => `The board is ${w(n)} blocks long.`,
  weigh: 'Which is heavier?',
  thing: {
    feather: 'The feather',
    leaf: 'The leaf',
    balloon: 'The balloon',
    pillow: 'The pillow',
    ball: 'The ball',
    apple: 'The apple',
    pebble: 'The pebble',
    stone: 'The stone',
  },
  weighResult: (thing) => `${thing} is heavier.`,
  balance: 'How many blocks must go on the empty side so that both weigh the same?',
  balanceResult: (a, b) => `${W(a)} and ${w(b)}. The scale is level.`,
};
