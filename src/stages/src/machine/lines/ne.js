// The machine in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);

export default {
  number: (n) => w(n),
  press: (n) => `${w(n)} थिच।`,
  pressResult: (n) => `यो ${w(n)} हो।`,
  money: 'लेबलमा जति लेखेको छ, त्यति नै पैसा हाल।',
  moneyResult: (n) => `${w(n)} पैसा। लेबलमा जति नै।`,
};
