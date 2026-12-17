// The cookie tray in Nepali, written in Nepali (never word for word). Number words come from
// content/lang/ne/numbers.js; Nepali counts things with "-वटा" (तीनवटा बिस्कुट).
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);
const biskut = (n) => (n === 0 ? 'एउटा पनि बिस्कुट छैन' : n === 1 ? 'एउटा बिस्कुट' : `${w(n)}वटा बिस्कुट`);

export default {
  number: (n) => w(n),
  distribute: 'बिस्कुटहरू बाँड।',
  howMany: (plate) => `${plate} थालमा कतिवटा बिस्कुट छन्?`,
  plate: { red: 'रातो', blue: 'निलो' },
  total: (n) => `${biskut(n)}।`,
  same: 'के दुवै थालमा उत्तिकै बिस्कुट छन्?',
  sameResult: (r, b) => `${w(r)} र ${w(b)}। ${r === b ? 'बराबर।' : 'बराबर छैन।'}`,
  more: 'कुन थालमा धेरै बिस्कुट छन्?',
  fewer: 'कुन थालमा थोरै बिस्कुट छन्?',
  compareResult: (z, more) => `${z === 'red' ? 'रातो' : 'निलो'} थालमा ${more ? 'धेरै' : 'थोरै'} छन्।`,
  match: 'निलो थालमा रातो थालमा जति नै बिस्कुट राख।',
  matchResult: (n) => (n === 1 ? 'एक र एक। बराबर।' : `${w(n)} र ${w(n)}। बराबर।`),
  left: 'ट्रेमा अझै कतिवटा बिस्कुट छन्?',
  leftResult: (n) => (n === 1 ? 'एउटा बिस्कुट बाँकी छ।' : `${w(n)}वटा बिस्कुट बाँकी छन्।`),
  oneIn: 'एउटा थपियो।',
  oneOut: 'चराले एउटा लगेर गयो।',
  add: 'अब ढकनमुनि कतिवटा बिस्कुट छन्?',
  take: 'अब रातो थालमा कतिवटा बिस्कुट छन्?',
  fill: 'रातो थालमा अझै कतिवटा बिस्कुट अटाउँछन्?',
  hidden: 'ढकनमुनि अझै कतिवटा बिस्कुट छन्?',
  bond: (a, b, t) => `${w(a)} र ${w(b)} मिलेर ${w(t)}।`,
  share: 'के सबै बिस्कुट दुवै थालमा बराबर बाँड्न सकिन्छ?',
  shareYourself: 'तिमी आफैँ बाँड।',
  shareResult: (each, over) => `${w(each)} र ${w(each)}। ${over ? 'एउटा बाँकी रह्यो।' : 'बराबर।'}`,
  yes: 'हो', no: 'होइन', done: 'भयो',
};
