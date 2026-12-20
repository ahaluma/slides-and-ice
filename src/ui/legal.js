import { t } from '../core/i18n.js';
import { h } from './dom.js';

/**
 * Small links to the imprint and the privacy page, on the landing page and the parent page.
 * The pages are plain HTML in public/ (German only, as German law asks for them); their
 * contact details are placeholders until the real ones are filled in.
 */
export function legalLinks() {
  return h('p', { class: 'legal' }, h('a', { href: './impressum.html' }, t('ui.imprint')), ' · ', h('a', { href: './datenschutz.html' }, t('ui.privacy')));
}
