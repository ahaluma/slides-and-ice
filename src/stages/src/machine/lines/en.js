// The machine in English.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};

export default {
  number: (n) => W(n),
  press: (n) => `Press the ${w(n)}.`,
  pressResult: (n) => `That is the ${w(n)}.`,
  // The amount is said too: a child who cannot read the label yet still knows what to pay.
  money: (n) => (n === 1 ? 'Put in one cent.' : `Put in ${w(n)} cents.`),
  moneyResult: (n) => `${W(n)} cents. Just what the label says.`,
};
