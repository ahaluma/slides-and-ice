// The button box in English.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
const btn = (n) => (n === 1 ? 'One button' : `${W(n)} buttons`);

export default {
  number: (n) => W(n),
  glance: 'How many buttons did you see?',
  glanceResult: (n) => `${btn(n)}.`,
  fives: 'How many buttons did you see in the frame?',
  fivesResult: (n) => (n > 5 ? `Five and ${w(n - 5)}. ${btn(n)}.` : `${btn(n)}.`),
  keepSame: 'Are there the same number of buttons at the top and at the bottom?',
  keepMore: 'Are there more buttons in the long row?',
  keepResult: (n) => `${W(n)} red and ${w(n)} blue buttons. The same.`,
  diff: 'How many bears get no ice cream?',
  diffResult: (d) =>
    d === 1
      ? 'One bear has no ice cream. There is one more bear than ice creams.'
      : `${W(d)} bears have no ice cream. There are ${w(d)} more bears than ice creams.`,
  guess: 'How many buttons are in the jar?',
  guessResult: (n, near) => (n === near ? `${btn(n)}. Exactly ${w(near)}.` : `${btn(n)}. About ${w(near)}.`),
};
