// Die Knopfdose auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
const knopf = (n) => (n === 1 ? 'Ein Knopf' : `${W(n)} Knöpfe`);

export default {
  number: (n) => W(n),
  glance: 'Wie viele Knöpfe hast du gesehen?',
  glanceResult: (n) => `${knopf(n)}.`,
  fives: 'Wie viele Knöpfe hast du im Kasten gesehen?',
  fivesResult: (n) => (n > 5 ? `Fünf und ${w(n - 5)}. ${knopf(n)}.` : `${knopf(n)}.`),
  keepSame: 'Sind in beiden Reihen gleich viele Knöpfe?',
  keepMore: 'Liegen in der langen Reihe mehr Knöpfe?',
  keepResult: (n) => `${W(n)} rote und ${w(n)} blaue Knöpfe. Gleich viele.`,
  diff: 'Wie viele rote Knöpfe sind mehr da als blaue?',
  diffResult: (d) => (d === 1 ? 'Ein roter Knopf mehr.' : `${W(d)} rote Knöpfe mehr.`),
  guess: 'Wie viele Knöpfe sind ungefähr im Glas?',
  guessResult: (n, near) => (n === near ? `${knopf(n)}. Genau ${w(near)}.` : `${knopf(n)}. Ungefähr ${w(near)}.`),
};
