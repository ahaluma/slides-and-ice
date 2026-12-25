// The bead chain in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);
const name = {
  red: 'रातो',
  blue: 'निलो',
  yellow: 'पहेँलो',
  green: 'हरियो',
  circle: 'गोलो',
  square: 'वर्ग',
  triangle: 'त्रिकोण',
};
// A chain read out: "रातो, निलो, रातो, निलो।" With groups, a full stop after each part.
const say = (list, group = 0) =>
  list.map((b, i) => name[b] + (i === list.length - 1 ? '।' : group && (i + 1) % group === 0 ? '।' : ',')).join(' ');

export default {
  number: (n) => w(n),
  sort: 'यो मोती कुन बाकसमा जान्छ?',
  sortResult: 'हरेक मोती आफ्नो बाकसमा छ।',
  copy: 'तल उस्तै माला बनाऊ।',
  copyResult: 'अब दुवै माला उस्तै छन्।',
  next: 'अब कुन मोती आउँछ?',
  gap: 'खाली ठाउँमा कुन मोती छुटेको छ?',
  transfer: 'अब कुन जनावर आउँछ?',
  transferResult: 'अब जनावरहरूको ढाँचा पनि मोतीको जस्तै छ।',
  core: 'कुन भाग फेरि फेरि आउँछ?',
  chain: (list) => say(list),
  groups: (list, n) => say(list, n),
};
