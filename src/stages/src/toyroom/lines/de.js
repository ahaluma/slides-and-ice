// Das Spielzimmer auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const W = (n) => {
  const s = N[n] ?? String(n);
  return s[0].toUpperCase() + s.slice(1);
};
// Wohin (Akkusativ) und wo (Dativ).
const TO = {
  'table.on': 'auf den Tisch',
  'table.under': 'unter den Tisch',
  'table.beside': 'neben den Tisch',
  'box.on': 'auf die Kiste',
  'box.beside': 'neben die Kiste',
  'red.front': 'vor die rote Kiste',
  'red.behind': 'hinter die rote Kiste',
  'blue.front': 'vor die blaue Kiste',
  'blue.behind': 'hinter die blaue Kiste',
  'both.between': 'zwischen die Kisten',
};
const AT = {
  'table.on': 'auf dem Tisch',
  'table.under': 'unter dem Tisch',
  'table.beside': 'neben dem Tisch',
  'box.on': 'auf der Kiste',
  'box.beside': 'neben der Kiste',
  'red.front': 'vor der roten Kiste',
  'red.behind': 'hinter der roten Kiste',
  'blue.front': 'vor der blauen Kiste',
  'blue.behind': 'hinter der blauen Kiste',
  'both.between': 'zwischen den Kisten',
};
// Bei nur einer Kiste heißt sie einfach "die Kiste".
const one = (s, single) => (single ? s.replace(/rote[n]? /, '') : s);
const ORD = ['', 'ersten', 'zweiten', 'dritten', 'vierten', 'fünften'];
const ORD_NOM = ['', 'Erster', 'zweiter', 'dritter', 'vierter', 'fünfter'];
const COLOUR = { yellow: 'gelben', green: 'grünen', red: 'roten', purple: 'lila' };

export default {
  number: (n) => W(n),
  where: (place, single) => `Leg den Ball ${one(TO[place], single)}.`,
  whereResult: (place, single) => `Der Ball liegt ${one(AT[place], single)}.`,
  side: (t) => {
    const s = t.side === 'left' ? 'links' : 'rechts';
    if (t.kind === 'side') return `Leg den Ball in den ${t.side === 'left' ? 'linken' : 'rechten'} Korb.`;
    if (t.kind === 'far') return `Leg den Ball in den Korb ganz ${s}.`;
    return `Leg den Ball in den Korb ${s} neben dem roten Korb.`;
  },
  sideResult: (t) => {
    const s = t.side === 'left' ? 'links' : 'rechts';
    if (t.kind === 'side') return `Der Ball liegt im ${t.side === 'left' ? 'linken' : 'rechten'} Korb.`;
    if (t.kind === 'far') return `Der Ball liegt im Korb ganz ${s}.`;
    return `Der Ball liegt im Korb ${s} neben dem roten Korb.`;
  },
  ordinal: (n) => `Leg den Ball in den ${ORD[n]} Wagen.`,
  ordinalWord: (n) => ORD_NOM[n],
  ordinalResult: (n) => `Der Ball ist im ${ORD[n]} Wagen.`,
  first: 'Was ziehst du zuerst an?',
  then: 'Was ziehst du dann an?',
  orderResult: {
    shoe: 'Erst die Socke, dann der Schuh.',
    jacket: 'Erst der Pulli, dann die Jacke.',
    jacket3: 'Erst das T-Shirt, dann der Pulli, dann die Jacke.',
  },
  colour: COLOUR,
};
