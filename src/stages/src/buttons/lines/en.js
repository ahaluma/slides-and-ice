// The button box in English, with buttons, marbles or sweets (THINGS in plan.js).
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => { const s = w(n); return s[0].toUpperCase() + s.slice(1); };
export const THINGS = {
  button: { one: 'button', many: 'buttons' },
  marble: { one: 'marble', many: 'marbles' },
  sweet: { one: 'sweet', many: 'sweets' },
};

export default (thing = 'button') => {
  const T = THINGS[thing] ?? THINGS.button, K = T.many;
  const btn = (n) => (n === 1 ? `One ${T.one}` : `${W(n)} ${K}`);
  return {
    number: (n) => W(n),
    glance: `How many ${K} did you see?`,
    glanceResult: (n) => `${btn(n)}.`,
    fives: `How many ${K} did you see in the frame?`,
    fivesResult: (n) => (n > 5 ? `Five and ${w(n - 5)}. ${btn(n)}.` : `${btn(n)}.`),
    keepSame: `Are there the same number of ${K} in both rows?`,
    keepMore: `Are there more ${K} in the long row?`,
    keepResult: (n) => `${W(n)} red and ${w(n)} blue ${K}. The same.`,
    diff: `How many more red ${K} are there than blue ones?`,
    diffResult: (d) => (d === 1 ? `One more red ${T.one}.` : `${W(d)} more red ${K}.`),
    guess: `How many ${K} are in the jar, more or less?`,
    guessResult: (n, near) => (n === near ? `${btn(n)}. Exactly ${w(near)}.` : `${btn(n)}. About ${w(near)}.`),
  };
};
