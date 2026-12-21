// The cookie tray in Nepali (biscuits, apples, strawberries or grapes), written in Nepali (never word for word). Number words come from
// content/lang/ne/numbers.js; Nepali counts things with "-वटा" (तीनवटा बिस्कुट).
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);
// What lies on the tray (THINGS in plan.js). A Nepali noun counted with -वटा keeps one form.
export const THINGS = { cookie: 'बिस्कुट', apple: 'स्याउ', strawberry: 'स्ट्रबेरी', grape: 'अङ्गुर' };

export default (thing = 'cookie') => {
  const B = THINGS[thing] ?? THINGS.cookie;
  const biskut = (n) => (n === 0 ? `एउटा पनि ${B} छैन` : n === 1 ? `एउटा ${B}` : `${w(n)}वटा ${B}`);
  return {
    number: (n) => w(n),
    distribute: `${B}हरू बाँड।`,
    howMany: (plate) => `${plate} थालमा कतिवटा ${B} छन्?`,
    plate: { red: 'रातो', blue: 'निलो' },
    total: (n) => `${biskut(n)}।`,
    same: `के दुवै थालमा उत्तिकै ${B} छन्?`,
    sameResult: (r, b) => `${w(r)} र ${w(b)}। ${r === b ? 'बराबर।' : 'बराबर छैन।'}`,
    more: `कुन थालमा धेरै ${B} छन्?`,
    fewer: `कुन थालमा थोरै ${B} छन्?`,
    compareResult: (z, more) => `${z === 'red' ? 'रातो' : 'निलो'} थालमा ${more ? 'धेरै' : 'थोरै'} छन्।`,
    match: `निलो थालमा रातो थालमा जति नै ${B} राख।`,
    matchResult: (n) => (n === 1 ? 'एक र एक। बराबर।' : `${w(n)} र ${w(n)}। बराबर।`),
    left: `ट्रेमा अझै कतिवटा ${B} छन्?`,
    leftResult: (n) => (n === 1 ? `एउटा ${B} बाँकी छ।` : `${w(n)}वटा ${B} बाँकी छन्।`),
    oneIn: 'एउटा थपियो।',
    oneOut: 'चराले एउटा लगेर गयो।',
    add: `अब ढकनमुनि कतिवटा ${B} छन्?`,
    take: `अब रातो थालमा कतिवटा ${B} छन्?`,
    fill: `रातो थालमा अझै कतिवटा ${B} अटाउँछन्?`,
    hidden: `ढकनमुनि अझै कतिवटा ${B} छन्?`,
    bond: (a, b, t) => `${w(a)} र ${w(b)} मिलेर ${w(t)}।`,
    share: `के सबै ${B} दुवै थालमा बराबर बाँड्न सकिन्छ?`,
    shareYourself: 'तिमी आफैँ बाँड।',
    shareResult: (each, over) => `${w(each)} र ${w(each)}। ${over ? 'एउटा बाँकी रह्यो।' : 'बराबर।'}`,
    yes: 'हो',
    no: 'होइन',
    done: 'भयो',
  };
};
