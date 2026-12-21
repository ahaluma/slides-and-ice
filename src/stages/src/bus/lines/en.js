// The bus stop in English.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
const stops = (n) => (n === 1 ? 'one stop' : `${w(n)} stops`);

export default {
  number: (n) => W(n),
  on: (by) => `Where does the bus stop if it goes ${stops(by)} on?`,
  back: (by) => `Where does the bus stop if it goes ${stops(by)} back?`,
  onResult: (from, by, to) => `${W(from)} and ${w(by)} on is ${w(to)}.`,
  backResult: (from, by, to) => `${W(from)} and ${w(by)} back is ${w(to)}.`,
  clock: (h) => `Set the clock to ${w(h)} o'clock.`,
  clockResult: (h) => `${W(h)} o'clock. The bus is coming.`,
};
