// The machine in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);

export default {
  number: (n) => w(n),
  press: (n) => `${w(n)} थिच।`,
  pressResult: (n) => `यो ${w(n)} हो।`,
  // The amount is said too: a child who cannot read the label yet still knows what to pay.
  money: (n) => `${w(n)} पैसा हाल।`,
  moneyResult: (n) => `${w(n)} पैसा। लेबलमा जति नै।`,
};
