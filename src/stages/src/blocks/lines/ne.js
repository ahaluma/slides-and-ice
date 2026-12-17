// The building corner in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);

export default {
  number: (n) => w(n),
  mirror: 'कुन आधाले चित्र पूरा बनाउँछ?',
  mirrorResult: 'अब दुवै आधा मिले।',
  slope: 'कुन ब्लक ढलानबाट गुड्छ?',
  tower: 'कुन ब्लक धरहराको टुप्पोमा टिक्छ?',
  solid: { ball: 'बल', cube: 'घन', pyramid: 'पिरामिड', roll: 'बेलन' },
  rolls: (solid) => `${solid} गुडेर तल जान्छ।`,
  stays: (solid) => `${solid} जहाँको त्यहीँ रहन्छ।`,
  cupName: { red: 'रातो', blue: 'निलो', yellow: 'पहेँलो' },
  can: (cup) => `के गुच्चा ${cup} कपमा गुडेर जान सक्छ?`,
  canYes: (cup) => `बाटो खुला छ। गुच्चाहरू ${cup} कपमा गुडेर जान्छन्।`,
  canNo: (cup) => `बाटो बन्द छ। कुनै गुच्चा ${cup} कपमा पुग्दैन।`,
  more: 'कुन कपमा धेरै गुच्चा गुडेर जान्छन्?',
  moreResult: (cup) => `${cup} कपमा धेरै गुच्चा गुडेर गए।`,
};
