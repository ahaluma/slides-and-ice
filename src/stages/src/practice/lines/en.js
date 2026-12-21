// The cookie tray in English, with cookies, apples, strawberries or grapes. Number words come from content/lang/en/numbers.js.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
// What lies on the tray (THINGS in plan.js): one and many.
export const THINGS = {
  cookie: { one: 'cookie', many: 'cookies' },
  apple: { one: 'apple', many: 'apples' },
  strawberry: { one: 'strawberry', many: 'strawberries' },
  grape: { one: 'grape', many: 'grapes' },
};

export default (thing = 'cookie') => {
  const T = THINGS[thing] ?? THINGS.cookie,
    K = T.many;
  const cookies = (n) => (n === 0 ? `No ${K}` : n === 1 ? `One ${T.one}` : `${W(n)} ${K}`);
  return {
    number: (n) => W(n),
    distribute: `Share out the ${K}.`,
    howMany: (plate) => `How many ${K} are on the ${plate} plate?`,
    plate: { red: 'red', blue: 'blue' },
    total: (n) => `${cookies(n)}.`,
    same: `Are there the same number of ${K} on both plates?`,
    sameResult: (r, b) => `${W(r)} and ${w(b)}. ${r === b ? 'The same.' : 'Not the same.'}`,
    more: `Where are there more ${K}?`,
    fewer: `Where are there fewer ${K}?`,
    compareResult: (z, more) => `The ${z === 'red' ? 'red' : 'blue'} plate has ${more ? 'more' : 'fewer'}.`,
    match: `Put as many ${K} on the blue plate as on the red plate.`,
    matchResult: (n) => (n === 1 ? 'One and one. The same.' : `${W(n)} and ${w(n)}. The same.`),
    left: `How many ${K} are still on the tray?`,
    leftResult: (n) => (n === 1 ? `One ${T.one} is left.` : `${W(n)} ${K} are left.`),
    oneIn: 'One more comes in.',
    oneOut: 'A bird took one away.',
    add: `How many ${K} are under the cover now?`,
    take: `How many ${K} are on the red plate now?`,
    fill: `How many more ${K} fit on the red plate?`,
    hidden: `How many ${K} are still under the cover?`,
    bond: (a, b, t) => `${W(a)} and ${w(b)} make ${w(t)}.`,
    share: `Can you share all the ${K} equally between both plates?`,
    shareYourself: 'Share them out.',
    shareResult: (each, over) => `${W(each)} and ${w(each)}. ${over ? 'One is left over.' : 'The same.'}`,
    yes: 'Yes',
    no: 'No',
    done: 'Done',
  };
};
