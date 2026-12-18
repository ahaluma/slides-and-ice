// The toy room in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const AT = {
  'table.on': 'टेबलमाथि', 'table.under': 'टेबलमुनि', 'table.beside': 'टेबलको छेउमा',
  'box.on': 'बाकसमाथि', 'box.beside': 'बाकसको छेउमा',
  'red.front': 'रातो बाकसको अगाडि', 'red.behind': 'रातो बाकसको पछाडि',
  'blue.front': 'निलो बाकसको अगाडि', 'blue.behind': 'निलो बाकसको पछाडि', 'both.between': 'दुई बाकसको बीचमा',
};
const one = (s, single) => (single ? s.replace('रातो ', '') : s);
const ORD = ['', 'पहिलो', 'दोस्रो', 'तेस्रो', 'चौथो', 'पाँचौँ'];
const SIDE = { left: 'देब्रे', right: 'दाहिने' };

// What the child puts down (THINGS in plan.js): the ball, the teddy or the duck.
export const THINGS = { ball: 'बल', teddy: 'टेडी', duck: 'हाँस' };

export default (thing = 'ball') => {
  const T = THINGS[thing] ?? THINGS.ball;
  return {
    number: (n) => N[n] ?? String(n),
    where: (place, single) => `${T} ${one(AT[place], single)} राख।`,
    whereResult: (place, single) => `${T} ${one(AT[place], single)} छ।`,
    side: (t) => {
      const s = SIDE[t.side];
      if (t.kind === 'side') return `${T} ${s} टोकरीमा राख।`;
      if (t.kind === 'far') return `${T} सबैभन्दा ${s} पट्टिको टोकरीमा राख।`;
      return `${T} रातो टोकरीको ${s} पट्टिको टोकरीमा राख।`;
    },
    sideResult: (t) => {
      const s = SIDE[t.side];
      if (t.kind === 'side') return `${T} ${s} टोकरीमा छ।`;
      if (t.kind === 'far') return `${T} सबैभन्दा ${s} पट्टिको टोकरीमा छ।`;
      return `${T} रातोको ${s} पट्टिको टोकरीमा छ।`;
    },
    ordinal: (n) => `${T} ${ORD[n]} डब्बामा राख।`,
    ordinalWord: (n) => ORD[n],
    ordinalResult: (n) => `${T} ${ORD[n]} डब्बामा छ।`,
    first: 'पहिले के आउँछ?',
    then: 'त्यसपछि के आउँछ?',
    orderResult: {
      box: 'पहिले ढकन खोल्ने, अनि बल हाल्ने।',
      box3: 'पहिले ढकन खोल्ने, अनि बल हाल्ने, अनि ढकन बन्द गर्ने।',
      tower: 'पहिले ठूलो ब्लक, अनि सानो।',
      cup: 'पहिले कप राख्ने, अनि जुस हाल्ने।',
    },
    colour: { yellow: 'पहेँलो', green: 'हरियो', red: 'रातो', purple: 'बैजनी' },
  };
};
