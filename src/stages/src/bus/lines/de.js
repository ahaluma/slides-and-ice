// Die Bushaltestelle auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
const stops = (n) => (n === 1 ? 'eine Haltestelle' : `${w(n)} Haltestellen`);
// Bei der Uhr heißt es "ein Uhr", nicht "eins Uhr".
const hour = (n) => (n === 1 ? 'ein' : w(n));
const Hour = (n) => {
  const s = hour(n);
  return s[0].toUpperCase() + s.slice(1);
};

export default {
  number: (n) => W(n),
  on: (by) => `Wo hält der Bus, wenn er ${stops(by)} weiterfährt?`,
  back: (by) => `Wo hält der Bus, wenn er ${stops(by)} zurückfährt?`,
  onResult: (from, by, to) => `${W(from)} und ${w(by)} weiter ist ${w(to)}.`,
  backResult: (from, by, to) => `${W(from)} und ${w(by)} zurück ist ${w(to)}.`,
  clock: (h) => `Stell die Uhr auf ${hour(h)} Uhr.`,
  clockResult: (h) => `${Hour(h)} Uhr. Der Bus kommt.`,
};
