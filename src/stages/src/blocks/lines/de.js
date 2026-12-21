// Die Bauecke auf Deutsch. Zahlwörter aus content/lang/de/numbers.js.
import N from '../../../content/lang/de/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};

export default {
  number: (n) => W(n),
  mirror: 'Welche Hälfte macht das Bild ganz?',
  mirrorResult: 'Jetzt passen beide Hälften zusammen.',
  slope: 'Welcher Klotz rollt die Rampe hinunter?',
  tower: 'Welcher Klotz bleibt oben auf dem Turm liegen?',
  solid: { ball: 'Die Kugel', cube: 'Der Würfel', pyramid: 'Die Pyramide', roll: 'Die Rolle' },
  // Nur was hier passiert: dieser Klotz auf dieser Rampe, auf diesem Turm.
  rolls: (solid) => `${solid} rollt hinunter.`,
  stays: (solid) => `${solid} bleibt liegen.`,
  cupName: { red: 'roten', blue: 'blauen', yellow: 'gelben' },
  can: (cup) => `Kann eine Kugel in den ${cup} Becher rollen?`,
  canYes: (cup) => `Der Weg ist offen. Kugeln rollen in den ${cup} Becher.`,
  canNo: (cup) => `Der Weg ist zu. Keine Kugel kommt in den ${cup} Becher.`,
  more: 'In welchen Becher rollen mehr Kugeln?',
  moreResult: (cup) => `In den ${cup} Becher sind mehr Kugeln gerollt.`,
};
