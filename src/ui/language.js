import { setLanguage, t } from '../core/i18n.js';
import { languages, languageCodes, matchLanguage } from '../data/lang/index.js';
import { device } from '../core/storage.js';
import { h } from './dom.js';

/**
 * Two languages can differ:
 * - the language of the pages (landing and parent area), one per device, and
 * - the language a child plays in, one per profile (Piko speaks it in the game).
 */
export function uiLanguage() {
  const saved = device.load('uiLang');
  if (saved && languages[saved]) return saved;
  return matchLanguage(globalThis.navigator?.languages ?? [globalThis.navigator?.language]);
}

/** Switches texts and speech to a language (a code such as 'ne'). */
export function useLanguage(code) {
  const c = languages[code] ? code : uiLanguage();
  setLanguage(languages[c]);
  if (globalThis.document) document.documentElement.lang = c;
}

/** Back to the language of the pages. */
export function useUiLanguage() {
  useLanguage(uiLanguage());
}

export function languageName(code) {
  return languages[code]?.meta?.name ?? code;
}

/** A small language switch for the pages. */
export function languageSwitch(onChange) {
  const current = uiLanguage();
  return h(
    'label',
    { class: 'lang-switch' },
    h('span', { class: 'muted' }, t('ui.language'), ' '),
    h(
      'select',
      {
        'aria-label': t('ui.language'),
        onchange: (e) => {
          device.save('uiLang', e.target.value);
          useUiLanguage();
          onChange();
        },
      },
      languageCodes.map((c) => h('option', { value: c, selected: c === current }, languageName(c))),
    ),
  );
}

export { languageCodes };
