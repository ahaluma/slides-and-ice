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
  money: 'Wirf genau so viel Geld ein, wie auf dem Schild steht.',
  moneyResult: (n) => `${W(n)} Cent. Genau so viel steht auf dem Schild.`,
};
