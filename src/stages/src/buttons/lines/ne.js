// The button box in Nepali.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);
const btn = (n) => (n === 1 ? 'एउटा बटन' : `${w(n)}वटा बटन`);

export default {
  number: (n) => w(n),
  glance: 'तिमीले कतिवटा बटन देख्यौ?',
  glanceResult: (n) => `${btn(n)}।`,
  fives: 'तिमीले फ्रेममा कतिवटा बटन देख्यौ?',
  fivesResult: (n) => (n > 5 ? `पाँच र ${w(n - 5)}। ${btn(n)}।` : `${btn(n)}।`),
  keepSame: 'के दुवै लाइनमा उत्तिकै बटन छन्?',
  keepMore: 'के लामो लाइनमा धेरै बटन छन्?',
  keepResult: (n) => `${w(n)}वटा रातो र ${w(n)}वटा निलो बटन। बराबर।`,
  diff: 'निलोभन्दा रातो बटन कतिवटा बढी छन्?',
  diffResult: (d) => (d === 1 ? 'एउटा रातो बटन बढी।' : `${w(d)}वटा रातो बटन बढी।`),
  guess: 'भाँडोमा लगभग कतिवटा बटन छन्?',
  guessResult: (n, near) => (n === near ? `${btn(n)}। ठ्याक्कै ${w(near)}।` : `${btn(n)}। लगभग ${w(near)}।`),
};
