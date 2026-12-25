// Die Werkbank auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};

export default {
  number: (n) => W(n),
  reach: 'Welches Brett reicht über die Lücke?',
  colour: { red: 'rote', blue: 'blaue', yellow: 'gelbe' },
  reachResult: (colour) => `Das ${colour} Brett reicht.`,
  order: 'Bau eine Treppe aus den Brettern.',
  orderResult: 'Unten das längste Brett, oben das kürzeste.',
  pour: (cups) => `In welchen Becher passt ${cups > 2 ? 'am meisten' : 'mehr'} Wasser?`,
  pourResult: (colour, cups) => `In den ${colour}n Becher passt ${cups > 2 ? 'am meisten' : 'mehr'} Wasser.`,
  compose: 'Welcher Stein macht das Loch voll?',
  composeTwo: 'Welche zwei Steine machen das Loch voll?',
  // Only what the child sees here: no rule about shapes, which would not always hold.
  composeResult: 'Jetzt ist das Loch voll.',
  fit: 'Welcher Stein passt in das Loch?',
  shape: {
    circle: 'Der Kreis',
    square: 'Das Quadrat',
    triangle: 'Das Dreieck',
    rectangle: 'Das Rechteck',
    hexagon: 'Das Sechseck',
  },
  fitResult: (shape) => `${shape} passt.`,
  measure: 'Wie viele Klötze lang ist das Brett?',
  measureResult: (n) => `Das Brett ist ${w(n)} Klötze lang.`,
  weigh: 'Was ist schwerer?',
  thing: {
    feather: 'Die Feder',
    leaf: 'Das Blatt',
    balloon: 'Der Luftballon',
    pillow: 'Das Kissen',
    ball: 'Der Ball',
    apple: 'Der Apfel',
    pebble: 'Das Steinchen',
    stone: 'Der Stein',
  },
  weighResult: (thing) => `${thing} ist schwerer.`,
  balance: 'Wie viele Klötze müssen auf die leere Seite, damit beide gleich schwer sind?',
  balanceResult: (a, b) => `${W(a)} und ${w(b)}. Die Waage ist gerade.`,
};
