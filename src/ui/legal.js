import { t } from '../core/i18n.js';
import { h } from './dom.js';

/** Where the imprint and the privacy page live: on the main site, one copy for all games. */
const SITE = 'https://ahaluma.org';

/**
 * Small links to the imprint and the privacy page, on the landing page and the parent page.
 * The pages are not part of the game: they live on the main site (German only, as German law
 * asks for them), so name and address stand in one place. They need the internet to open.
 */
export function legalLinks() {
  const link = (file, key) => h('a', { href: `${SITE}/${file}`, rel: 'noopener' }, t(key));
  return h(
    'p',
    { class: 'legal' },
    link('impressum.html', 'ui.imprint'),
    ' · ',
    link('datenschutz.html', 'ui.privacy'),
  );
}
