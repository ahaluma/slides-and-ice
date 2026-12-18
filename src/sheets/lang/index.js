/**
 * Lines of the practice sheets, written in every language of the game (German first, then English
 * and Nepali). A language without its own file would fall back to German. Number words and
 * everything else come from the game's language files.
 */
import { languages } from '../../data/lang/index.js';
import de from './de.json';
import en from './en.json';
import ne from './ne.json';

export const own = { de, en, ne };

/** The game's language with the practice lines on top. */
export function practiceLanguage(code = 'de') {
  return { ...(languages[code] ?? languages.de), ...de, ...(own[code] ?? {}) };
}
