// English grammar the game needs when it puts sentences together (docs/stages.md, "Languages"). Every language brings
// its own file with the same two parts; the game's code knows no language.
//
//   one       after the number 1 the verb becomes singular: [pattern, replacement] pairs, applied in order
//             to a filled sentence ("1 are hidden" becomes "1 is hidden")
//   address   a question to the child with the child's name in front
//   sentence  what a question phrasing must not do: a question tag
//             at the end, a negative question, an interjection or verdict, words on how to operate the game
export default {
  // Words that point at a thing: a line with one of them needs a pointing mark ({@name}, src/stage/pointer.js).
  pointing: /\b(this one|that one|these ones|those ones)\b/i,
  one: [
    [/\b1 (more )?are\b/g, '1 $1is'],
    [/\b1 (more )?come\b/g, '1 $1comes'],
    [/\b1 fly\b/g, '1 flies'],
    [/\b1 go\b/g, '1 goes'],
    [/\b1 sit\b/g, '1 sits'],
    [/\b([Tt])here are 1(?!\d)/g, '$1here is 1'],
    [/\b([Tt])here were 1(?!\d)/g, '$1here was 1'],
  ],
  // A question to the child begins with the child's name: "Mia, how many ducks are there?" The sentence goes on
  // in lower case after the name, unless it begins with a name or "I".
  address: (name, text) =>
    `${name}, ${/^(Shall|We're|How|What|Which|Who|Where|When|Is|Are|Do|Does|Did|Can|Will|Look|Count|Put|Show|Give|Share|Now|Here|There|The|This|That|These|Those|One|Two|Three|Four|Five|Every|Each|Some|We|You|It|In|On|At|After|Before|Up|Listen|Go|Stand|Find|Take|Let|Lay|Pick|Hop|Help|Fill|Hang|Sort|Move|Bring|Feed|Splash|With|For|From|Our|Your|My|Somebody|Someone|Another|More|All|Only|Just|And|But|So|Then|Has|Have|Was|Were|Should|Am)\b/.test(text) ? text[0].toLowerCase() + text.slice(1) : text}`,
  sentence: {
    tag: /, (right|okay|isn't it)\?$/i,
    negative: (t) =>
      /^(Aren't|Isn't|Don't|Doesn't|Can't|Haven't|Hasn't)\b/.test(t) ||
      /\b(Are|Is|Do|Does|Can|Has|Have) [^?]*\bnot\b[^?]*\?/.test(t),
    verdict: /\b(Oh|Aha|Hm+|Yay|Wow|Great|Super|Well done|Good job|Correct|Wrong)\b/,
    operate: /\b(tap|taps|tapping|drag|click|press|touch|swipe|button)\b/i,
  },
};
