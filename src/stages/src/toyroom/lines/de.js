// Das Spielzimmer auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const W = (n) => { const s = N[n] ?? String(n); return s[0].toUpperCase() + s.slice(1); };
// Wohin (Akkusativ) und wo (Dativ).
const TO = {
  'table.on': 'auf den Tisch', 'table.under': 'unter den Tisch', 'table.beside': 'neben den Tisch',
  'box.on': 'auf die Kiste', 'box.beside': 'neben die Kiste',
  'red.front': 'vor die rote Kiste', 'red.behind': 'hinter die rote Kiste',
  'blue.front': 'vor die blaue Kiste', 'blue.behind': 'hinter die blaue Kiste', 'both.between': 'zwischen die Kisten',
};
const AT = {
  'table.on': 'auf dem Tisch', 'table.under': 'unter dem Tisch', 'table.beside': 'neben dem Tisch',
  'box.on': 'auf der Kiste', 'box.beside': 'neben der Kiste',
  'red.front': 'vor der roten Kiste', 'red.behind': 'hinter der roten Kiste',
  'blue.front': 'vor der blauen Kiste', 'blue.behind': 'hinter der blauen Kiste', 'both.between': 'zwischen den Kisten',
};
// Bei nur einer Kiste heißt sie einfach "die Kiste".
const one = (s, single) => (single ? s.replace(/rote[n]? /, '') : s);
const ORD = ['', 'ersten', 'zweiten', 'dritten', 'vierten', 'fünften'];
const ORD_NOM = ['', 'Erster', 'zweiter', 'dritter', 'vierter', 'fünfter'];
const COLOUR = { yellow: 'gelben', green: 'grünen', red: 'roten', purple: 'lila' };

// Was das Kind hinlegt (THINGS in plan.js): der Ball, der Teddy oder die Ente.
export const THINGS = {
  ball: { den: 'den Ball', der: 'Der Ball' },
  teddy: { den: 'den Teddy', der: 'Der Teddy' },
  duck: { den: 'die Ente', der: 'Die Ente' },
};

export default (thing = 'ball') => {
  const T = THINGS[thing] ?? THINGS.ball;
  return {
    number: (n) => W(n),
    where: (place, single) => `Leg ${T.den} ${one(TO[place], single)}.`,
    whereResult: (place, single) => `${T.der} liegt ${one(AT[place], single)}.`,
    side: (t) => {
      const s = t.side === 'left' ? 'links' : 'rechts';
      if (t.kind === 'side') return `Leg ${T.den} in den ${t.side === 'left' ? 'linken' : 'rechten'} Korb.`;
      if (t.kind === 'far') return `Leg ${T.den} in den Korb ganz ${s}.`;
      return `Leg ${T.den} in den Korb ${s} neben dem roten Korb.`;
    },
    sideResult: (t) => {
      const s = t.side === 'left' ? 'links' : 'rechts';
      if (t.kind === 'side') return `${T.der} liegt im ${t.side === 'left' ? 'linken' : 'rechten'} Korb.`;
      if (t.kind === 'far') return `${T.der} liegt im Korb ganz ${s}.`;
      return `${T.der} liegt im Korb ${s} neben dem roten Korb.`;
    },
    ordinal: (n) => `Leg ${T.den} in den ${ORD[n]} Wagen.`,
    ordinalWord: (n) => ORD_NOM[n],
    ordinalResult: (n) => `${T.der} ist im ${ORD[n]} Wagen.`,
    first: 'Was kommt zuerst?',
    then: 'Was kommt dann?',
    orderResult: {
      box: 'Erst den Deckel auf, dann den Ball hinein.',
      box3: 'Erst den Deckel auf, dann den Ball hinein, dann den Deckel zu.',
      tower: 'Erst der große Klotz, dann der kleine.',
      cup: 'Erst den Becher hinstellen, dann den Saft eingießen.',
    },
    colour: COLOUR,
  };
};
