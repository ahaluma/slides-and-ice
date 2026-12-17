import de from './de.json';
import en from './en.json';
import ne from './ne.json';

/**
 * Keys that exist only in German so far. The other languages use the German text for them until
 * they are translated; then remove the key from this list (a test checks both ways).
 */
export const GERMAN_ONLY = [];

/** The raw language files, as written (for the translation check). */
export const files = { de, en, ne };

const withGerman = (lang) => ({ ...Object.fromEntries(GERMAN_ONLY.map((k) => [k, de[k]])), ...lang });

/** All available languages. Add a new language by adding its JSON file here (same keys as de.json). */
export const languages = { de, en: withGerman(en), ne: withGerman(ne) };
export const defaultLanguage = 'de';
export const languageCodes = Object.keys(languages);

/** The best language for a list of browser languages such as ['ne-NP', 'en-US']. */
export function matchLanguage(preferred = []) {
  for (const p of preferred) {
    const code = String(p).toLowerCase().split(/[-_]/)[0];
    if (languages[code]) return code;
  }
  return defaultLanguage;
}
