// Die Perlenkette auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
const name = {
  red: 'rot',
  blue: 'blau',
  yellow: 'gelb',
  green: 'grün',
  circle: 'Kreis',
  square: 'Quadrat',
  triangle: 'Dreieck',
};
// Eine Kette vorgelesen: "Rot, blau, rot, blau." Mit groups wird nach jedem Stück ein Punkt gesetzt.
const say = (list, group = 0) => {
  const parts = list.map((b, i) => {
    const s = name[b];
    const start = i === 0 || (group && i % group === 0);
    return start ? s[0].toUpperCase() + s.slice(1) : s;
  });
  return parts.map((p, i) => p + (i === parts.length - 1 ? '.' : group && (i + 1) % group === 0 ? '.' : ',')).join(' ');
};

export default {
  number: (n) => W(n),
  sort: 'In welche Kiste gehört die Perle?',
  sortResult: 'Jede Perle liegt in ihrer Kiste.',
  copy: 'Mach unten die gleiche Kette.',
  copyResult: 'Jetzt sind beide Ketten gleich.',
  next: 'Welche Perle kommt als Nächste?',
  gap: 'Welche Perle fehlt in der Lücke?',
  transfer: 'Welches Tier kommt als Nächstes?',
  transferResult: 'Jetzt haben die Tiere das gleiche Muster wie die Perlen.',
  core: 'Welches Stück kommt immer wieder?',
  // Das Ergebnis liest nur die Kette vor, die da liegt.
  chain: (list) => say(list),
  groups: (list, n) => say(list, n),
};
