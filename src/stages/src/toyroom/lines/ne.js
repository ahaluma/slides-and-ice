// The toy room in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const AT = {
  'table.on': 'टेबलमाथि',
  'table.under': 'टेबलमुनि',
  'table.beside': 'टेबलको छेउमा',
  'box.on': 'बाकसमाथि',
  'box.beside': 'बाकसको छेउमा',
  'red.front': 'रातो बाकसको अगाडि',
  'red.behind': 'रातो बाकसको पछाडि',
  'blue.front': 'निलो बाकसको अगाडि',
  'blue.behind': 'निलो बाकसको पछाडि',
  'both.between': 'दुई बाकसको बीचमा',
};
const one = (s, single) => (single ? s.replace('रातो ', '') : s);
const ORD = ['', 'पहिलो', 'दोस्रो', 'तेस्रो', 'चौथो', 'पाँचौँ'];
const SIDE = { left: 'देब्रे', right: 'दाहिने' };

export default {
  number: (n) => N[n] ?? String(n),
  where: (place, single) => `बल ${one(AT[place], single)} राख।`,
  whereResult: (place, single) => `बल ${one(AT[place], single)} छ।`,
  side: (t) => {
    const s = SIDE[t.side];
    if (t.kind === 'side') return `बल ${s} टोकरीमा राख।`;
    if (t.kind === 'far') return `बल सबैभन्दा ${s} पट्टिको टोकरीमा राख।`;
    return `बल रातो टोकरीको ${s} पट्टिको टोकरीमा राख।`;
  },
  sideResult: (t) => {
    const s = SIDE[t.side];
    if (t.kind === 'side') return `बल ${s} टोकरीमा छ।`;
    if (t.kind === 'far') return `बल सबैभन्दा ${s} पट्टिको टोकरीमा छ।`;
    return `बल रातोको ${s} पट्टिको टोकरीमा छ।`;
  },
  ordinal: (n) => `बल ${ORD[n]} डब्बामा राख।`,
  ordinalWord: (n) => ORD[n],
  ordinalResult: (n) => `बल ${ORD[n]} डब्बामा छ।`,
  first: 'पहिले के लगाउँछौ?',
  then: 'त्यसपछि के लगाउँछौ?',
  orderResult: {
    shoe: 'पहिले मोजा, अनि जुत्ता।',
    jacket: 'पहिले स्वेटर, अनि ज्याकेट।',
    jacket3: 'पहिले टिसर्ट, अनि स्वेटर, अनि ज्याकेट।',
  },
  colour: { yellow: 'पहेँलो', green: 'हरियो', red: 'रातो', purple: 'बैजनी' },
};
