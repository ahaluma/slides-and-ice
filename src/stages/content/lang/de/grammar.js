// German grammar the game needs when it puts sentences together (docs/stages.md, "Languages"); the same two parts as
// content/lang/en/grammar.js.
//
//   one       after or before the number 1 the verb becomes singular ("1 ist versteckt", "Da fliegt 1 weg")
//   ear       only for the speech engine, never the caption: words some device voices say wrongly are
//             written the way they should sound
//   address   a question to the child with the child's name in front
//   sentence  no "oder?" at the end, no "Ist das nicht …?", no sounds the speech engine spells or that
//             judge, no words on how to operate the game
const SINGULAR = { landen: 'landet', kommen: 'kommt', kamen: 'kam', fliegen: 'fliegt', gehen: 'geht', sitzen: 'sitzt' };

export default {
  // Words that point at a thing: a line with one of them needs a pointing mark ({@name}, src/stage/pointer.js).
  pointing: /\b(das hier|der hier|die hier|den hier|dieses hier|dieser hier|die da|der da|das da)\b/i,
  one: [
    [/(?<![\p{L}\d])1 sind\b/gu, '1 ist'],
    [/\bsind 1 (?!\p{L}+e?n\b)/gu, 'ist 1 '],
    [/(?<![\p{L}\d])1 waren\b/gu, '1 war'],
    [/(?<![\p{L}\d])1 kommen\b/gu, '1 kommt'],
    [/(?<![\p{L}\d])1 fliegen\b/gu, '1 fliegt'],
    [/(?<![\p{L}\d])1 gehen\b/gu, '1 geht'],
    [/(?<![\p{L}\d])1 landen\b/gu, '1 landet'],
    [/(?<![\p{L}\d])1 sitzen\b/gu, '1 sitzt'],
    [/(?<![\p{L}\d])1 haben\b/gu, '1 hat'],
    [/(?<![\p{L}\d])1 kamen\b/gu, '1 kam'],
    // The verb before the number: "Da fliegen 1 weg" becomes "Da fliegt 1 weg".
    [
      /\b(landen|kommen|kamen|fliegen|gehen|sitzen)( noch| schon)? 1(?!\d)/gu,
      (_, v, noch = '') => `${SINGULAR[v]}${noch} 1`,
    ],
    [/\bsind( noch)? 1 (dazugekommen|weggeflogen|weggeschwommen)\b/gu, 'ist$1 1 $2'],
    // "Es waren 1, und 2 kamen dazu" wird "Es war 1, und 2 kamen dazu".
    [/\b([Ww])aren 1(?!\d)/gu, '$1ar 1'],
    // "Hier sind 1 Ei und eins dazu" wird "Hier ist 1 Ei und eins dazu".
    [/\b([Hh])ier sind 1(?!\d)/gu, '$1ier ist 1'],
    // "Jetzt sind es 1" wird "Jetzt ist es 1".
    [/\bsind es 1(?!\d)/gu, 'ist es 1'],
  ],
  // No respellings for now.
  ear: [],
  // Eine Frage an das Kind beginnt mit seinem Namen: "Mia, wie viele Enten sind auf dem Teich?" Nach dem Namen
  // geht der Satz klein weiter, außer er beginnt mit einem Hauptwort oder einem Namen.
  address: (name, text) =>
    `${name}, ${/^(Erst|Zuerst|Verteil|Verteilt|Hast|Habt|Siehst|Seht|Weißt|Wisst|Bist|Seid|Kannst|Könnt|Willst|Wollt|Magst|Wie|Wo|Was|Wer|Wen|Wem|Wann|Wohin|Woher|Welche[rsnm]?|Ist|Sind|Hat|Haben|Kann|Können|Stimmt|Reicht|Reichen|Liegen|Liegt|Gibt|Schau|Zähl|Zählen|Leg|Zeig|Gib|Teil|Hör|Stell|Such|Nimm|Hol|Bring|Hilf|Häng|Füll|Sortier|Räum|Geh|Hüpf|Jetzt|Hier|Da|Dort|Das|Der|Die|Den|Dem|Diese[rsnm]?|Jede[rsnm]?|Ein|Eine|Einer|Eines|Einen|Zwei|Drei|Vier|Fünf|Für|In|Im|Auf|An|Am|Nach|Vor|Bei|Mit|Von|Bis|Wir|Du|Es|Noch|Nur|Und|Aber|Dann|Genau|Alle|Manche|Gleich|Vorhin|Unsere?|Deine?|Meine?|Jemand|Soll|Sollen|War|Waren|Geschätzt|Hab|Habe|Zu|Von|Insgesamt|Ohne|Vergleiche|Findest|Auf|Bevor|Denk|Gleich|Einer|Dann|Legst|Schiebst|Tippst|Gehst|Machst|Holst|Gibst|Teilst|Verteilst|Kriegst|Zeigst|Sagst|Glaubst|Meinst)\b/.test(text) ? text[0].toLowerCase() + text.slice(1) : text}`,
  sentence: {
    tag: /, (oder|ne|gell|nicht wahr)\?$/i,
    negative: (t) =>
      /(^|[.:!] )(Ist|Sind|Hat|Haben|Kann|Können|Gibt|Stimmt|Reicht|Reichen)\b[^?]*\bnicht\b[^?]*\?/.test(t),
    verdict: /\b(Oh|Oha|Aha|Ah|Hm+|Mhm|Juhu|Hurra|Wow|Super|Toll|Prima|Klasse|Gut gemacht|Richtig|Falsch|Ups|Hoppla)\b/,
    operate: /\b(tipp\w*|antipp\w*|drück\w*|klick\w*|wisch\w*|zieh\w*|Knopf|Taste|berühr\w*)\b/i,
  },
};
