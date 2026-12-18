// The cookie tray's lines, one file per language (docs/stages.md, "Languages"): written in each language, never word for
// word. Every language has the same keys; a test checks it. Each file makes its lines for one thing on the tray
// (THINGS in plan.js: cookies, apples, strawberries or grapes); LINES holds the cookie lines.
import de from './lines/de.js';
import en from './lines/en.js';
import ne from './lines/ne.js';

const MAKE = { de, en, ne };
export const linesFor = (lang, thing = 'cookie') => MAKE[lang]?.(thing);
export const LINES = Object.fromEntries(Object.entries(MAKE).map(([code, make]) => [code, make('cookie')]));
