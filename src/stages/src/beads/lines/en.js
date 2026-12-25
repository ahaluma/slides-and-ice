// The bead chain in English.
import N from '../../../content/lang/en/numbers.js';

const w = (n) => N[n] ?? String(n);
const W = (n) => {
  const s = w(n);
  return s[0].toUpperCase() + s.slice(1);
};
const name = {
  red: 'red',
  blue: 'blue',
  yellow: 'yellow',
  green: 'green',
  circle: 'circle',
  square: 'square',
  triangle: 'triangle',
};
// A chain read out: "Red, blue, red, blue." With groups, a full stop after each part.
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
  sort: 'Which box does the bead go in?',
  sortResult: 'Every bead is in its box.',
  copy: 'Make the same chain at the bottom.',
  copyResult: 'Now both chains are the same.',
  next: 'Which bead comes next?',
  gap: 'Which bead is missing in the gap?',
  transfer: 'How does the chain at the bottom go on?',
  transferResult: 'Now the shapes have the same pattern.',
  core: 'Which part comes again and again?',
  // The result only reads out the chain that lies there.
  chain: (list) => say(list),
  groups: (list, n) => say(list, n),
};
