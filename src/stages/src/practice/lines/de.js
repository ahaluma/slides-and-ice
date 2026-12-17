// Die Keksbühne auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => { const s = w(n); return s[0].toUpperCase() + s.slice(1); };
const kekse = (n) => (n === 0 ? 'Keine Kekse' : n === 1 ? 'Ein Keks' : `${W(n)} Kekse`);

export default {
  number: (n) => W(n),
  distribute: 'Verteil die Kekse.',
  howMany: (plate) => `Wie viele Kekse liegen auf dem ${plate} Teller?`,
  plate: { red: 'roten', blue: 'blauen' },
  total: (n) => `${kekse(n)}.`,
  same: 'Sind auf beiden Tellern gleich viele Kekse?',
  sameResult: (r, b) => `${W(r)} und ${w(b)}. ${r === b ? 'Gleich viele.' : 'Nicht gleich viele.'}`,
  more: 'Wo sind mehr Kekse?',
  fewer: 'Wo sind weniger Kekse?',
  compareResult: (z, more) => `Auf dem ${z === 'red' ? 'roten' : 'blauen'} Teller liegen ${more ? 'mehr' : 'weniger'}.`,
  match: 'Leg auf den blauen Teller genauso viele Kekse wie auf den roten.',
  matchResult: (n) => (n === 1 ? 'Einer und einer. Gleich viele.' : `${W(n)} und ${w(n)}. Gleich viele.`),
  left: 'Wie viele Kekse liegen noch auf dem Tablett?',
  leftResult: (n) => (n === 1 ? 'Ein Keks ist übrig.' : `${W(n)} Kekse sind übrig.`),
  oneIn: 'Einer kommt dazu.',
  oneOut: 'Ein Vogel hat einen weggenommen.',
  add: 'Wie viele Kekse sind jetzt unter der Glocke?',
  take: 'Wie viele Kekse liegen jetzt auf dem roten Teller?',
  fill: 'Wie viele Kekse passen noch auf den roten Teller?',
  hidden: 'Wie viele Kekse liegen noch unter der Glocke?',
  bond: (a, b, t) => `${W(a)} und ${w(b)} sind ${w(t)}.`,
  share: 'Können wir alle Kekse gerecht auf beide Teller verteilen?',
  shareYourself: 'Verteil sie.',
  shareResult: (each, over) => `${W(each)} und ${w(each)}. ${over ? 'Einer bleibt übrig.' : 'Gleich viele.'}`,
  yes: 'Ja', no: 'Nein', done: 'Fertig',
};
