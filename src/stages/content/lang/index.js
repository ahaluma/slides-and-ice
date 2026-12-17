// The language packs (docs/stages.md, "Languages"): one folder per language, one line here. The game's code never
// names a language; it asks this table for the part it needs in the language that holds.
//
// Every language brings:   grammar (how the speech engine should say some words), numbers
// The lines of each stage are in src/<stage>/lines/<code>.js.
//
// Adding a language: copy a folder, write it in that language (never word for word), add it here and to
// LANGUAGES (src/core/languages.js). The tests list what is still missing.
import enGrammar from './en/grammar.js';
import enNumbers from './en/numbers.js';
import deGrammar from './de/grammar.js';
import deNumbers from './de/numbers.js';
import neGrammar from './ne/grammar.js';
import neNumbers from './ne/numbers.js';

export const PACKS = {
  en: { grammar: enGrammar, numbers: enNumbers },
  de: { grammar: deGrammar, numbers: deNumbers },
  ne: { grammar: neGrammar, numbers: neNumbers },
};

// What every language must bring.
export const PARTS = ['grammar', 'numbers'];
