import { app } from '../app.js';
import { t, speak } from '../core/i18n.js';
import { unlockAudio } from '../core/sfx.js';
import { startGame } from '../game.js';
import { h, mount, showPage } from './dom.js';
import { avatarHtml } from './avatars.js';
import { legalLinks } from './legal.js';
import { iceConeSvg, PLAZA, LOCK, MOON } from './scenery.js';
import { languageSwitch, useLanguage, useUiLanguage } from './language.js';
import { isIos, isInstalled, canPrompt, promptInstall, onInstallChange } from './install.js';

/**
 * Landing page (portrait). A child starts by tapping their own picture. That tap is the
 * user gesture browsers require before sound and speech may play, and before fullscreen.
 */
export function renderLanding() {
  showPage('landing');
  const profiles = app.profiles();

  // A big ice cream next to a wooden sign with the name of the game.
  const hero = h(
    'div',
    { class: 'hero' },
    h('div', { class: 'sign' }, h('h1', {}, t('ui.title'))),
    h('div', { class: 'piko', html: iceConeSvg() }),
  );
  const tagline = h('p', { class: 'tagline' }, t('ui.tagline'));

  let players;
  if (profiles.length === 0) {
    players = h('p', { class: 'empty' }, t('ui.noProfiles'));
  } else {
    players = h(
      'div',
      { class: 'players' },
      profiles.map((p) => {
        const sleeping = app.timeUpFor(p);
        return h(
          'button',
          {
            class: `player${sleeping ? ' sleeping' : ''}`,
            'aria-label': p.name,
            onclick: () => {
              if (app.timeUpFor(p)) {
                unlockAudio();
                // Said in the child's language (the line is taken when it is queued).
                useLanguage(p.lang);
                speak('friend.sleeping');
                useUiLanguage();
                return;
              }
              startGame(p, { onExit: renderLanding });
            },
          },
          h('span', { class: 'stand', html: PLAZA }),
          h('span', { class: 'avatar', html: avatarHtml(p.avatar) }),
          sleeping ? h('span', { class: 'moon', html: MOON, title: t('ui.sleeping') }) : null,
          h('span', { class: 'name' }, p.name),
        );
      }),
    );
  }

  const install = h('div', { class: 'install-slot' });
  const renderInstall = () => {
    install.replaceChildren();
    if (isInstalled()) return;
    if (canPrompt())
      install.append(h('button', { class: 'btn secondary', onclick: () => promptInstall() }, t('ui.install')));
    else if (isIos()) install.append(h('p', { class: 'hint' }, t('ui.installIos')));
  };
  renderInstall();
  onInstallChange(renderInstall);

  const parents = h(
    'button',
    { class: 'btn link', onclick: () => (location.hash = '#eltern') },
    h('span', { class: 'icon', html: LOCK }),
    t('ui.forParents'),
  );

  mount(
    'landing',
    h(
      'main',
      { class: 'column' },
      hero,
      tagline,
      h('div', { class: 'choose' }, profiles.length ? h('h2', { class: 'who' }, t('ui.whoPlays')) : null, players),
      h(
        'footer',
        { class: 'foot' },
        install,
        h('div', { class: 'row' }, parents, languageSwitch(renderLanding)),
        legalLinks(),
      ),
    ),
  );
}
