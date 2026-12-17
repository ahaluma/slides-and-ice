// The cookie tray in English. Number words come from content/lang/en/numbers.js.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => { const s = w(n); return s[0].toUpperCase() + s.slice(1); };
const cookies = (n) => (n === 0 ? 'No cookies' : n === 1 ? 'One cookie' : `${W(n)} cookies`);

export default {
  number: (n) => W(n),
  distribute: 'Share out the cookies.',
  howMany: (plate) => `How many cookies are on the ${plate} plate?`,
  plate: { red: 'red', blue: 'blue' },
  total: (n) => `${cookies(n)}.`,
  same: 'Are there the same number of cookies on both plates?',
  sameResult: (r, b) => `${W(r)} and ${w(b)}. ${r === b ? 'The same.' : 'Not the same.'}`,
  more: 'Where are there more cookies?',
  fewer: 'Where are there fewer cookies?',
  compareResult: (z, more) => `The ${z === 'red' ? 'red' : 'blue'} plate has ${more ? 'more' : 'fewer'}.`,
  match: 'Put as many cookies on the blue plate as on the red plate.',
  matchResult: (n) => (n === 1 ? 'One and one. The same.' : `${W(n)} and ${w(n)}. The same.`),
  left: 'How many cookies are still on the tray?',
  leftResult: (n) => (n === 1 ? 'One cookie is left.' : `${W(n)} cookies are left.`),
  oneIn: 'One more comes in.',
  oneOut: 'A bird took one away.',
  add: 'How many cookies are under the cover now?',
  take: 'How many cookies are on the red plate now?',
  fill: 'How many more cookies fit on the red plate?',
  hidden: 'How many cookies are still under the cover?',
  bond: (a, b, t) => `${W(a)} and ${w(b)} make ${w(t)}.`,
  share: 'Can we share all the cookies fairly between the two plates?',
  shareYourself: 'Share them out.',
  shareResult: (each, over) => `${W(each)} and ${w(each)}. ${over ? 'One is left over.' : 'The same.'}`,
  yes: 'Yes', no: 'No', done: 'Done',
};
