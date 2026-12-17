/**
 * Lines of the practice app. German first (plan, "Ton"), Nepali written too; English still uses the German
 * lines until they are written. Number words and everything else come from the game's language files.
 */
import { languages } from '../../data/lang/index.js';
import de from './de.json';
import ne from './ne.json';

const own = { de, ne };

/** The game's language with the practice lines on top. */
export function practiceLanguage(code = 'de') {
  return { ...(languages[code] ?? languages.de), ...de, ...(own[code] ?? {}) };
}
