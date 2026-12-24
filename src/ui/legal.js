import { t } from '../core/i18n.js';
import { h } from './dom.js';
import { uiLanguage } from './language.js';

/**
 * The main site: it has a page about each game for parents and holds the imprint and the privacy page,
 * one copy for all games.
 */
const SITE = 'https://ahaluma.org';

/**
 * Small links to the game's page on the main site, the imprint and the privacy page, on the landing page and the
 * parent page. The game's page opens in the language of the pages. The imprint and the privacy page
 * are not part of the game: they live on the main site (German only, as German law asks for them),
 * so name and address stand in one place. All of them need the internet to open.
 */
export function legalLinks() {
  const link = (file, key) => h('a', { href: `${SITE}/${file}`, rel: 'noopener' }, t(key));
  const lang = uiLanguage();
  return h(
    'p',
    { class: 'legal' },
    link(`${lang === 'de' ? '' : `${lang}/`}slides-and-ice/`, 'ui.about'),
    ' · ',
    link('impressum.html', 'ui.imprint'),
    ' · ',
    link('datenschutz.html', 'ui.privacy'),
  );
}
