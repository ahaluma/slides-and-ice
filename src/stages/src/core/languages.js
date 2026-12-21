// The languages of the stages (docs/stages.md, "Languages"). English is the language the stages are written
// in; every other language has the same keys, written in that language.
//
// Which language holds right now is a value that stays until it is set again: the game sets it when a stage
// opens (the child's language). So the many small helpers that put words together need no extra argument:
// only what is spoken asks for the language.
// Pure: no DOM, no storage.
//
//   bcp    the language tag for the speech engine
export const LANGUAGES = {
  en: { bcp: 'en-GB' },
  de: { bcp: 'de-DE' },
  ne: { bcp: 'ne-NP' },
};
export const CODES = Object.keys(LANGUAGES);
export const SOURCE = 'en';
export const TRANSLATED = CODES.filter((c) => c !== SOURCE);

const now = { code: SOURCE };

export function setLanguage(code = SOURCE) {
  if (!LANGUAGES[code]) throw new Error(`There is no such language: ${code}`);
  now.code = code;
}

export const language = () => now.code;
export const bcp = (code = now.code) => LANGUAGES[code].bcp;

// Runs fn in a language and sets the one before back afterwards (tests, tools).
export function inLanguage(code, fn) {
  const before = now.code;
  setLanguage(code);
  let result;
  try {
    result = fn();
  } catch (e) {
    now.code = before;
    throw e;
  }
  if (result && typeof result.then === 'function')
    return result.finally(() => {
      now.code = before;
    });
  now.code = before;
  return result;
}

// A stored language code, or null if it is none of ours.
export const cleanLanguage = (code) => (LANGUAGES[code] ? code : null);
