// Die Keksbühne auf Deutsch, für Kekse, Äpfel, Erdbeeren oder Weintrauben. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
// Was auf dem Tablett liegt (THINGS in plan.js): Einzahl, Mehrzahl und ob es "der" (m) oder "die" (f) heißt.
export const THINGS = {
  cookie: { one: 'Keks', many: 'Kekse', g: 'm' },
  apple: { one: 'Apfel', many: 'Äpfel', g: 'm' },
  strawberry: { one: 'Erdbeere', many: 'Erdbeeren', g: 'f' },
  grape: { one: 'Weintraube', many: 'Weintrauben', g: 'f' },
};

export default (thing = 'cookie') => {
  const T = THINGS[thing] ?? THINGS.cookie,
    f = T.g === 'f',
    K = T.many;
  const ein = f ? 'Eine' : 'Ein',
    einer = f ? 'Eine' : 'Einer',
    einen = f ? 'eine' : 'einen';
  const kekse = (n) => (n === 0 ? `Keine ${K}` : n === 1 ? `${ein} ${T.one}` : `${W(n)} ${K}`);
  return {
    number: (n) => W(n),
    distribute: `Verteil die ${K}.`,
    howMany: (plate) => `Wie viele ${K} liegen auf dem ${plate} Teller?`,
    plate: { red: 'roten', blue: 'blauen' },
    total: (n) => `${kekse(n)}.`,
    same: `Sind auf beiden Tellern gleich viele ${K}?`,
    sameResult: (r, b) => `${W(r)} und ${w(b)}. ${r === b ? 'Gleich viele.' : 'Nicht gleich viele.'}`,
    more: `Wo sind mehr ${K}?`,
    fewer: `Wo sind weniger ${K}?`,
    compareResult: (z, more) =>
      `Auf dem ${z === 'red' ? 'roten' : 'blauen'} Teller liegen ${more ? 'mehr' : 'weniger'}.`,
    match: `Leg auf den blauen Teller genauso viele ${K} wie auf den roten.`,
    matchResult: (n) =>
      n === 1 ? `${einer} und ${einer.toLowerCase()}. Gleich viele.` : `${W(n)} und ${w(n)}. Gleich viele.`,
    left: `Wie viele ${K} liegen noch auf dem Tablett?`,
    leftResult: (n) => (n === 1 ? `${ein} ${T.one} ist übrig.` : `${W(n)} ${K} sind übrig.`),
    oneIn: `${einer} kommt dazu.`,
    oneOut: `Ein Vogel hat ${einen} weggenommen.`,
    add: `Wie viele ${K} sind jetzt unter der Glocke?`,
    take: `Wie viele ${K} liegen jetzt auf dem roten Teller?`,
    fill: `Wie viele ${K} passen noch auf den roten Teller?`,
    hidden: `Wie viele ${K} liegen noch unter der Glocke?`,
    bond: (a, b, t) => `${W(a)} und ${w(b)} sind ${w(t)}.`,
    share: `Kannst du auf beide Teller gleich viele ${K} verteilen?`,
    shareYourself: 'Verteil sie.',
    shareResult: (each, over) => `${W(each)} und ${w(each)}. ${over ? `${einer} bleibt übrig.` : 'Gleich viele.'}`,
    yes: 'Ja',
    no: 'Nein',
    done: 'Fertig',
  };
};
