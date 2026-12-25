// The workbench in Nepali. Number words come from content/lang/ne/numbers.js.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);

export default {
  number: (n) => w(n),
  reach: 'कुन फल्याक खाली ठाउँ वारपार पुग्छ?',
  colour: { red: 'रातो', blue: 'निलो', yellow: 'पहेँलो' },
  reachResult: (colour) => `${colour} फल्याक पुग्ने गरी लामो छ।`,
  order: 'फल्याकहरूले भर्याङ बनाऊ।',
  orderResult: 'सबैभन्दा लामो फल्याक तल, सबैभन्दा छोटो माथि।',
  pour: (cups) => `कुन कपमा ${cups > 2 ? 'सबैभन्दा धेरै' : 'धेरै'} पानी अटाउँछ?`,
  pourResult: (colour, cups) => `${colour} कपमा ${cups > 2 ? 'सबैभन्दा धेरै' : 'धेरै'} पानी अटाउँछ।`,
  compose: 'कुन ब्लकले प्वाल भरिन्छ?',
  composeTwo: 'कुन दुई ब्लकले प्वाल भरिन्छ?',
  composeResult: 'अब प्वाल भरियो।',
  fit: 'कुन ब्लक प्वालमा मिल्छ?',
  shape: { circle: 'गोलो', square: 'वर्ग', triangle: 'त्रिकोण', rectangle: 'आयत', hexagon: 'षट्कोण' },
  fitResult: (shape) => `${shape} मिल्छ।`,
  measure: 'फल्याक कतिवटा ब्लक लामो छ?',
  measureResult: (n) => `फल्याक ${w(n)}वटा ब्लक लामो छ।`,
  weigh: 'कुन चाहिँ गह्रौँ छ?',
  thing: {
    feather: 'प्वाँख',
    leaf: 'पात',
    balloon: 'बेलुन',
    pillow: 'सिरानी',
    ball: 'बल',
    apple: 'स्याउ',
    pebble: 'सानो ढुङ्गा',
    stone: 'ढुङ्गा',
  },
  weighResult: (thing) => `${thing} गह्रौँ छ।`,
  balance: 'दुवै पट्टि बराबर गह्रौँ बनाउन खाली पट्टि कतिवटा ब्लक राख्नुपर्छ?',
  balanceResult: (a, b) => `${w(a)} र ${w(b)}। तराजु बराबर भयो।`,
};
