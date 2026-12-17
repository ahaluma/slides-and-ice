// Nepali grammar the game needs when it puts sentences together (docs/stages.md, "Languages"); the same parts as
// content/lang/en/grammar.js. Nepali counts with "-वटा" and keeps the verb after 1 as it is, so `one` has
// nothing to change.
//
//   ear       only for the speech engine, never the caption: no respellings for now
//   address   a question to the child with the child's name in front
//   sentence  no "होइन?" at the end, no negative question, no verdicts, no words on how to operate the game
export default {
  // Words that point at a thing: a line with one of them needs a pointing mark ({@name}, src/stage/pointer.js).
  pointing: /(यो चाहिँ|त्यो चाहिँ|यी चाहिँ|ती चाहिँ)/,
  one: [],
  ear: [],
  address: (name, text) => `${name}, ${text}`,
  sentence: {
    tag: /, (होइन|हैन|है)\?$/,
    negative: (t) => /(छैन|होइन|हैन|सक्दैन)\?$/.test(t),
    verdict: /(स्याबास|वाह|शाबास|गलत|मिलेन)/,
    operate: /(थिच्|छोऊ|छुनु|तान्|क्लिक|स्वाइप)/,
  },
};
