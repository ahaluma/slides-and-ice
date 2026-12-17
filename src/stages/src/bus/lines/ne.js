// The bus stop in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);
const stops = (n) => `${w(n)} बिसौनी`;

export default {
  number: (n) => w(n),
  on: (by) => `बस ${stops(by)} अगाडि गयो भने कहाँ रोकिन्छ?`,
  back: (by) => `बस ${stops(by)} पछाडि गयो भने कहाँ रोकिन्छ?`,
  onResult: (from, by, to) => `${w(from)}बाट ${w(by)} अगाडि भनेको ${w(to)}।`,
  backResult: (from, by, to) => `${w(from)}बाट ${w(by)} पछाडि भनेको ${w(to)}।`,
  clock: (h) => `घडीलाई ${w(h)} बजेमा मिलाऊ।`,
  clockResult: (h) => `${w(h)} बज्यो। बस आउँदैछ।`,
};
