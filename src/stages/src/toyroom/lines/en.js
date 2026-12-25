// The toy room in English.
import N from '../../../content/lang/en/numbers.js';

const W = (n) => {
  const s = N[n] ?? String(n);
  return s[0].toUpperCase() + s.slice(1);
};
const AT = {
  'table.on': 'on the table',
  'table.under': 'under the table',
  'table.beside': 'next to the table',
  'box.on': 'on the box',
  'box.beside': 'next to the box',
  'red.front': 'in front of the red box',
  'red.behind': 'behind the red box',
  'blue.front': 'in front of the blue box',
  'blue.behind': 'behind the blue box',
  'both.between': 'between the boxes',
};
const one = (s, single) => (single ? s.replace('red ', '') : s);
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth'];

export default {
  number: (n) => W(n),
  where: (place, single) => `Put the ball ${one(AT[place], single)}.`,
  whereResult: (place, single) => `The ball is ${one(AT[place], single)}.`,
  side: (t) => {
    if (t.kind === 'side') return `Put the ball in the ${t.side} basket.`;
    if (t.kind === 'far') return `Put the ball in the basket on the far ${t.side}.`;
    return `Put the ball in the basket to the ${t.side} of the red basket.`;
  },
  sideResult: (t) => {
    if (t.kind === 'side') return `The ball is in the ${t.side} basket.`;
    if (t.kind === 'far') return `The ball is in the basket on the far ${t.side}.`;
    return `The ball is in the basket to the ${t.side} of the red one.`;
  },
  ordinal: (n) => `Put the ball in the ${ORD[n]} wagon.`,
  ordinalWord: (n) => {
    const s = ORD[n];
    return n === 1 ? s[0].toUpperCase() + s.slice(1) : s;
  },
  ordinalResult: (n) => `The ball is in the ${ORD[n]} wagon.`,
  first: 'What do you put on first?',
  then: 'What do you put on next?',
  orderResult: {
    shoe: 'First the sock, then the shoe.',
    jacket: 'First the sweater, then the jacket.',
    jacket3: 'First the T-shirt, then the sweater, then the jacket.',
  },
  colour: { yellow: 'yellow', green: 'green', red: 'red', purple: 'purple' },
};
