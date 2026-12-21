// The machine (docs/stages.md): a stage with no story, like the cookie tray, for numerals and money.
// Pure: no DOM and no storage, so the order, the levels and the tasks can be tested.
//
// Numerals and money are conventions: people agreed on them. The machine uses the convention and shows the
// consequence: the button with that numeral opens its own compartment; too little money and nothing comes out,
// too much and the machine gives the rest back.
import { makeLevels, any, shuffle } from '../practice/levels.js';

// Ids never change once released: the child's progress hangs on them.
export const STEPS = [
  { id: 'numeral', skill: 'numeral' },
  { id: 'money', skill: 'money' },
];
export const { SKILLS, fresh, level, secure, record, planRun } = makeLevels(STEPS, 'machine');
export const ITEMS = ['apple', 'juice', 'ball', 'star', 'duck', 'pear', 'car', 'cookie', 'flower', 'fish'];

// Numerals: a button for each compartment, 1 to 5 in one row, 1 to 10 in two rows of five.
// Level 0: 1 to 5, the buttons show the numeral and its dots. Level 1: 1 to 5, the numeral alone. Level 2: 1 to
// 10, the numeral alone.
const NUMERAL = [
  { most: 5, dots: true },
  { most: 5, dots: false },
  { most: 10, dots: false },
];
const runs = (state) => state?.runs ?? 0;
export function numeralTask(state, random = Math.random) {
  const m = NUMERAL[level(state, 'numeral')];
  const list = Array.from({ length: m.most }, (_, i) => i + 1);
  // Even and odd take turns from run to run, as at the cookie tray.
  const odd = runs(state) % 2 === 0,
    same = list.filter((n) => (n % 2 === 1) === odd);
  return { most: m.most, dots: m.dots, n: any(same, random), items: shuffle(ITEMS, random).slice(0, m.most) };
}

// Money: a price on the label, coins on the table. Level 0: 2 to 4 cents, only 1-cent coins. Level 1: 3 to 5
// cents, 1- and 2-cent coins. Level 2: 5 to 9 cents, 1-, 2- and 5-cent coins. There are always more coins than
// needed, and the price can always be paid exactly.
const MONEY = [
  { prices: [2, 3, 4], coins: [1, 1, 1, 1, 1, 1] },
  { prices: [3, 4, 5], coins: [2, 2, 1, 1, 1] },
  { prices: [5, 6, 7, 8, 9], coins: [5, 2, 2, 1, 1, 1] },
];
export function moneyTask(state, random = Math.random) {
  const m = MONEY[level(state, 'money')];
  return {
    price: any(m.prices, random),
    coins: shuffle(m.coins, random),
    item: any(['juice', 'apple', 'ball', 'cookie'], random),
  };
}
// What the machine does with the coins put in: give the item and the rest back, or wait for more.
export const pay = (price, paid) => ({
  enough: paid >= price,
  back: Math.max(0, paid - price),
  missing: Math.max(0, price - paid),
});
// Coins that make the missing amount, biggest first (1, 2 and 5 cents).
export function coinsFor(amount) {
  const out = [];
  for (const c of [5, 2, 1])
    while (amount >= c) {
      out.push(c);
      amount -= c;
    }
  return out;
}
