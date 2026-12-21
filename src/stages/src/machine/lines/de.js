// Der Automat auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
// Die Ziffer als Name: "die Drei", "die Sieben".
const digit = (n) => W(n);

export default {
  number: (n) => W(n),
  press: (n) => `Drück die ${digit(n)}.`,
  pressResult: (n) => `Das ist die ${digit(n)}.`,
  // The amount is said too: a child who cannot read the label yet still knows what to pay.
  money: (n) => (n === 1 ? 'Wirf einen Cent ein.' : `Wirf ${w(n)} Cent ein.`),
  moneyResult: (n) => `${W(n)} Cent. Genau so viel steht auf dem Schild.`,
};
