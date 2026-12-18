// The button box in Nepali, with buttons, marbles or sweets (THINGS in plan.js). A noun counted with -वटा keeps one form.
import N from '../../../content/lang/ne/numbers.js';

const w = (n) => N[n] ?? String(n);
export const THINGS = { button: 'बटन', marble: 'गुच्चा', sweet: 'चक्लेट' };

export default (thing = 'button') => {
  const B = THINGS[thing] ?? THINGS.button;
  const btn = (n) => (n === 1 ? `एउटा ${B}` : `${w(n)}वटा ${B}`);
  return {
    number: (n) => w(n),
    glance: `तिमीले कतिवटा ${B} देख्यौ?`,
    glanceResult: (n) => `${btn(n)}।`,
    fives: `तिमीले फ्रेममा कतिवटा ${B} देख्यौ?`,
    fivesResult: (n) => (n > 5 ? `पाँच र ${w(n - 5)}। ${btn(n)}।` : `${btn(n)}।`),
    keepSame: `के दुवै लाइनमा उत्तिकै ${B} छन्?`,
    keepMore: `के लामो लाइनमा धेरै ${B} छन्?`,
    keepResult: (n) => `${w(n)}वटा रातो र ${w(n)}वटा निलो ${B}। बराबर।`,
    diff: `निलोभन्दा रातो ${B} कतिवटा बढी छन्?`,
    diffResult: (d) => (d === 1 ? `एउटा रातो ${B} बढी।` : `${w(d)}वटा रातो ${B} बढी।`),
    guess: `भाँडोमा लगभग कतिवटा ${B} छन्?`,
    guessResult: (n, near) => (n === near ? `${btn(n)}। ठ्याक्कै ${w(near)}।` : `${btn(n)}। लगभग ${w(near)}।`),
  };
};
