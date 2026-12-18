// Die Knopfdose auf Deutsch, mit Knöpfen, Murmeln oder Bonbons (THINGS in plan.js). Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => { const s = w(n); return s[0].toUpperCase() + s.slice(1); };
// Einzahl, Mehrzahl, und wie "ein roter ..." mit dem Geschlecht des Wortes heißt.
export const THINGS = {
  button: { one: 'Knopf', many: 'Knöpfe', ein: 'Ein', rot: 'roter' },
  marble: { one: 'Murmel', many: 'Murmeln', ein: 'Eine', rot: 'rote' },
  sweet: { one: 'Bonbon', many: 'Bonbons', ein: 'Ein', rot: 'rotes' },
};

export default (thing = 'button') => {
  const T = THINGS[thing] ?? THINGS.button, K = T.many;
  const knopf = (n) => (n === 1 ? `${T.ein} ${T.one}` : `${W(n)} ${K}`);
  return {
    number: (n) => W(n),
    glance: `Wie viele ${K} hast du gesehen?`,
    glanceResult: (n) => `${knopf(n)}.`,
    fives: `Wie viele ${K} hast du im Kasten gesehen?`,
    fivesResult: (n) => (n > 5 ? `Fünf und ${w(n - 5)}. ${knopf(n)}.` : `${knopf(n)}.`),
    keepSame: `Sind in beiden Reihen gleich viele ${K}?`,
    keepMore: `Liegen in der langen Reihe mehr ${K}?`,
    keepResult: (n) => `${W(n)} rote und ${w(n)} blaue ${K}. Gleich viele.`,
    diff: `Wie viele rote ${K} sind mehr da als blaue?`,
    diffResult: (d) => (d === 1 ? `${T.ein} ${T.rot} ${T.one} mehr.` : `${W(d)} rote ${K} mehr.`),
    guess: `Wie viele ${K} sind ungefähr im Glas?`,
    guessResult: (n, near) => (n === near ? `${knopf(n)}. Genau ${w(near)}.` : `${knopf(n)}. Ungefähr ${w(near)}.`),
  };
};
