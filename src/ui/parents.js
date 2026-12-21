import { app } from '../app.js';
import { t } from '../core/i18n.js';
import { ANIMALS, LIMITS, newProfile, validateProfile } from '../core/profiles.js';
import { secondsToday, lastDays, extraRoundsToday } from '../core/playtime.js';
import { startGame } from '../game.js';
import { h, mount, showPage } from './dom.js';
import { avatarHtml, animalSvg, photoFromFile } from './avatars.js';
import { languageSwitch, languageCodes, languageName, uiLanguage } from './language.js';
import { hasVoice, hasKey } from '../core/i18n.js';
import { languages } from '../data/lang/index.js';
import { skillProgress, aloneShare, routeChoices } from '../core/progress.js';
import { answerReport } from '../core/traps.js';
import { dayNumber } from '../core/learner.js';
import { isIos, isInstalled, canPrompt, promptInstall, onInstallChange } from './install.js';
import { displayMode } from '../services/screen.js';
import { showsRotateHint, AUTO_ROTATE_SEEN, AUTO_ROTATE_HINT_DISMISSED } from '../services/shell.js';
import { BACK } from './scenery.js';
import { legalLinks } from './legal.js';
import { practiceOptions } from '../core/practice.js';
import { obstacleSkills } from '../core/tips.js';
import { failedSave, keepData, exportData, importData, isBackup } from '../core/storage.js';

/**
 * Parent page (portrait): profiles, how to help in the first rounds, learning report, "play yourself", one obstacle on its own, install, technical notes.
 * A simple parental gate (a multiplication question) keeps small children out.
 */
let unlocked = false;

export function lockParents() {
  unlocked = false;
}

export function renderParents(view = { name: 'list' }) {
  showPage('parents');
  if (!unlocked) return renderGate(view);
  if (view.name === 'edit') return renderForm(view.profile);
  if (view.name === 'report') return renderReport(view.profile);
  return renderList();
}

const back = () => (location.hash = '');
const header = (title, onBack = back) =>
  h(
    'header',
    { class: 'bar' },
    h('button', { class: 'btn back', onclick: onBack, 'aria-label': t('ui.back'), title: t('ui.back'), html: BACK }),
    h('h1', {}, title),
  );

// ---------- gate ----------

/**
 * The question behind which the parent area waits, answered on our own number pad. A text field
 * would bring up the phone's keyboard, which covers the whole page; the pad does not. On a
 * computer the number keys, Backspace and Enter work too.
 */
function renderGate(view) {
  const a = 3 + Math.floor(Math.random() * 7);
  const b = 3 + Math.floor(Math.random() * 7);
  let typed = '';
  const shown = h('output', {
    class: 'gate-input',
    'aria-live': 'polite',
    'aria-label': t('ui.gate.question', { a, b }),
  });
  const msg = h('p', { class: 'error', role: 'alert' });
  const show = () => (shown.textContent = typed || '\u00a0');
  const type = (d) => {
    if (typed.length >= 3) return;
    typed += d;
    msg.textContent = '';
    show();
  };
  const erase = () => {
    typed = typed.slice(0, -1);
    show();
  };
  const submit = () => {
    if (!typed) return;
    if (Number(typed) === a * b) {
      unlocked = true;
      document.removeEventListener('keydown', onKey);
      renderParents(view);
      return;
    }
    msg.textContent = t('ui.gate.wrong');
    typed = '';
    show();
    setTimeout(() => pad.isConnected && renderGate(view), 900);
  };
  const onKey = (e) => {
    if (!pad.isConnected) return document.removeEventListener('keydown', onKey);
    if (/^[0-9]$/.test(e.key)) type(e.key);
    else if (e.key === 'Backspace') erase();
    else if (e.key === 'Enter') submit();
    else return;
    e.preventDefault();
  };
  const key = (label, onclick, extra = {}) =>
    h(
      'button',
      { type: 'button', class: `pad-key ${extra.class ?? ''}`, onclick, 'aria-label': extra.label ?? label },
      label,
    );
  const pad = h(
    'div',
    { class: 'pad' },
    // Two rows of six: 1 to 5 and Delete, 6 to 9, 0 and OK. Low enough for a phone held sideways.
    ['1', '2', '3', '4', '5'].map((d) => key(d, () => type(d))),
    key('⌫', erase, { class: 'pad-erase', label: t('ui.gate.erase') }),
    ['6', '7', '8', '9', '0'].map((d) => key(d, () => type(d))),
    key('✓', submit, { class: 'pad-ok', label: t('ui.gate.ok') }),
  );
  document.addEventListener('keydown', onKey);
  show();
  mount(
    'parents',
    header(t('ui.gate.title')),
    h(
      'main',
      { class: 'column' },
      h(
        'div',
        { class: 'card gate' },
        h('p', { class: 'gate-question' }, t('ui.gate.question', { a, b })),
        shown,
        msg,
        pad,
      ),
    ),
  );
}

// ---------- list ----------

function renderList() {
  const profiles = app.profiles();
  const cards = profiles.map((p) => {
    const { playtime } = app.reportFor(p);
    const minutes = Math.round(secondsToday(playtime) / 60);
    return h(
      'div',
      { class: 'card profile' },
      h('span', { class: 'avatar small', html: avatarHtml(p.avatar) }),
      h(
        'div',
        { class: 'grow' },
        h('strong', {}, p.name),
        h('div', { class: 'muted' }, `${p.age} · ${languageName(p.lang ?? 'de')}`),
        h('div', { class: 'muted' }, t('parent.today', { m: minutes, max: p.dailyMinutes })),
      ),
      h(
        'div',
        { class: 'actions' },
        // After the daily minutes: the parent may allow one more round today.
        app.timeUpFor(p)
          ? h(
              'button',
              {
                class: 'btn primary',
                onclick: () => {
                  app.allowExtraRound(p);
                  renderParents();
                },
              },
              t('parent.playAgain'),
            )
          : null,
        extraRoundsToday(playtime) > 0 ? h('span', { class: 'muted' }, t('parent.playAgainAllowed')) : null,
        h(
          'button',
          { class: 'btn secondary', onclick: () => renderParents({ name: 'report', profile: p }) },
          t('parent.report'),
        ),
        h(
          'button',
          { class: 'btn secondary', onclick: () => renderParents({ name: 'edit', profile: p }) },
          t('parent.edit'),
        ),
      ),
    );
  });

  mount(
    'parents',
    header(t('parent.title')),
    h(
      'main',
      { class: 'column' },
      languageSwitch(() => renderParents()),
      rotateHintSection(),
      failedSave() ? h('section', { class: 'card danger' }, h('p', { class: 'warn' }, t('parent.saveFailed'))) : null,
      h('section', { class: 'card word-first' }, h('h2', {}, t('parent.wordTitle')), h('p', {}, t('parent.wordText'))),
      h(
        'section',
        {},
        h('h2', {}, t('parent.profiles')),
        cards,
        h(
          'button',
          { class: 'btn primary wide', onclick: () => renderParents({ name: 'edit', profile: null }) },
          '+ ',
          t('parent.add'),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.startTitle')),
        h('p', {}, t('parent.startText')),
        h(
          'ul',
          { class: 'notes' },
          ['together', 'lights', 'wait', 'home'].map((k) => h('li', {}, t(`parent.start.${k}`))),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.tryTitle')),
        h('p', {}, t('parent.tryText')),
        h(
          'button',
          { class: 'btn primary', onclick: () => startGame(null, { guest: true, onExit: () => renderParents() }) },
          '▶ ',
          t('parent.tryButton'),
        ),
      ),
      tipsSection(),
      practiceSection(),
      installSection(),
      backupSection(),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.aboutTitle')),
        h('p', {}, t('parent.aboutText')),
        h('p', {}, t('parent.aboutAi')),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.techTitle')),
        h(
          'ul',
          { class: 'notes' },
          ['offline', 'update', 'privacy', 'sound', 'voice', 'screen', 'lock', 'devices'].map((k) =>
            h('li', {}, t(`parent.tech.${k}`)),
          ),
        ),
        legalLinks(),
        h(
          'p',
          { class: 'muted version' },
          t('parent.version', {
            v: `${typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'} · ${displayMode()} · ${globalThis.screen?.orientation?.type ?? '-'}`,
          }),
        ),
      ),
    ),
  );
}

// ---------- what the child learns, and tips for everyday life ----------

/**
 * One fold-out entry per automat and bridge: what the child does there, the skills it trains
 * (from the catalog) and a tip for practising the same skill in everyday life. An obstacle
 * without texts in the language files yet shows its name and skills only.
 */
function tipsSection() {
  const line = (labelKey, text) => h('p', {}, h('strong', {}, t(labelKey), ': '), text);
  const entry = (id, name, skills) =>
    h(
      'details',
      { class: 'tip', 'data-tip': id },
      h('summary', {}, name),
      hasKey(`parent.tips.what.${id}`) ? h('p', {}, t(`parent.tips.what.${id}`)) : null,
      skills.length ? line('parent.skills', skills.map((s) => t(app.skills[s].nameKey)).join(', ')) : null,
      hasKey(`parent.tips.tip.${id}`) ? line('parent.tips.everyday', t(`parent.tips.tip.${id}`)) : null,
    );
  const list = obstacleSkills(app.catalog, app.skills);
  const group = (at, key) => [
    h('h3', {}, t(key)),
    ...list
      .filter((o) => o.at === at)
      .map((o) =>
        entry(
          o.kind,
          hasKey(`parent.practice.kind.${o.kind}`) ? t(`parent.practice.kind.${o.kind}`) : o.kind,
          o.skills,
        ),
      ),
  ];
  const machine = Object.keys(app.skills).filter((id) => app.skills[id].tool);
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, t('parent.tipsTitle')),
    h('p', {}, t('parent.tipsText')),
    group('node', 'parent.practice.automats'),
    group('bridge', 'parent.practice.bridges'),
    entry('machine', t('parent.practice.machine'), machine),
  );
}

// ---------- practise one obstacle ----------

/** What the parent picked last, kept while the page is open. */
const practicePick = { id: null, level: 1, machine: 0 };

/**
 * One automat or bridge on its own: the parent picks the obstacle (with its task), the level
 * and, where the obstacle takes one, the magic machine. Played as a guest, like "play yourself".
 */
function practiceSection() {
  const options = practiceOptions(app.catalog, app.skills);
  if (!options.some((o) => o.id === practicePick.id)) practicePick.id = options[0].id;
  const current = () => options.find((o) => o.id === practicePick.id);
  // Built from the catalog: a new automat or bridge shows up here by itself. Until it has a name
  // in the language files, its id stands in for the name.
  const label = (o) => {
    const name = hasKey(`parent.practice.kind.${o.kind}`) ? t(`parent.practice.kind.${o.kind}`) : o.kind;
    const shared = options.filter((x) => x.kind === o.kind).length > 1;
    return shared ? `${name}: ${t(app.skills[o.skill].nameKey)}` : name;
  };
  const group = (at, key) =>
    h(
      'optgroup',
      { label: t(key) },
      options
        .filter((o) => o.at === at)
        .map((o) => h('option', { value: o.id, selected: o.id === practicePick.id }, label(o))),
    );
  const field = (labelKey, control) =>
    h('label', { class: 'field' }, h('span', { class: 'label' }, t(labelKey)), control);

  const levelSlot = h('div');
  const machineSlot = h('div');
  const renderChoices = () => {
    const o = current();
    if (!o.levels.includes(practicePick.level)) practicePick.level = o.levels[0];
    levelSlot.replaceChildren(
      field(
        'parent.practice.level',
        h(
          'select',
          { 'data-practice': 'level', onchange: (e) => (practicePick.level = Number(e.target.value)) },
          o.levels.map((l) =>
            h(
              'option',
              { value: String(l), selected: l === practicePick.level },
              t('parent.practice.levelOf', { level: l, max: o.levels.at(-1) }),
            ),
          ),
        ),
      ),
    );
    if (!o.machine.length) practicePick.machine = 0;
    machineSlot.replaceChildren(
      o.machine.length
        ? field(
            'parent.practice.machine',
            h(
              'select',
              { 'data-practice': 'machine', onchange: (e) => (practicePick.machine = Number(e.target.value)) },
              [0, ...o.machine].map((m) =>
                h(
                  'option',
                  { value: String(m), selected: m === practicePick.machine },
                  m && hasKey(`parent.practice.machine.${o.machineKind}.${m}`)
                    ? t(`parent.practice.machine.${o.machineKind}.${m}`)
                    : hasKey(`parent.practice.machine.${m}`)
                      ? t(`parent.practice.machine.${m}`)
                      : t('parent.practice.levelOf', { level: m, max: o.machine.at(-1) }),
                ),
              ),
            ),
          )
        : '', // nothing (null would show as the text "null")
    );
  };
  const kind = h(
    'select',
    { 'data-practice': 'kind', onchange: (e) => ((practicePick.id = e.target.value), renderChoices()) },
    group('node', 'parent.practice.automats'),
    group('bridge', 'parent.practice.bridges'),
  );
  renderChoices();

  const play = () => {
    const o = current();
    startGame(null, {
      guest: true,
      practice: { kind: o.kind, type: o.type, level: practicePick.level, machine: practicePick.machine },
      onExit: () => renderParents(),
    });
  };
  return h(
    'section',
    { class: 'card form practice' },
    h('h2', {}, t('parent.practiceTitle')),
    h('p', {}, t('parent.practiceText')),
    field('parent.practice.obstacle', kind),
    levelSlot,
    machineSlot,
    h('button', { class: 'btn primary', 'data-practice': 'play', onclick: play }, '▶ ', t('parent.practice.play')),
  );
}

/** A time kept in localStorage, or 0. */
function storedTime(key) {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}

/**
 * The iPhone or iPad home-screen app lay sideways (auto-rotate is on): a hint for the parents to
 * turn on the orientation lock or Guided Access, so a swipe at the top edge doesn't open the
 * Notification Centre during play. Only here, never in the game: the child can't read yet.
 */
function rotateHintSection() {
  if (
    !showsRotateHint({
      ios: isIos(),
      mode: displayMode(),
      seen: storedTime(AUTO_ROTATE_SEEN),
      dismissed: storedTime(AUTO_ROTATE_HINT_DISMISSED),
    })
  )
    return null;
  const ok = () => {
    try {
      localStorage.setItem(AUTO_ROTATE_HINT_DISMISSED, String(Date.now()));
    } catch {
      // no storage: the hint comes back next time
    }
    renderParents();
  };
  return h(
    'section',
    { class: 'card rotate-hint' },
    h('h2', {}, t('parent.rotateHint.title')),
    h('p', {}, t('parent.rotateHint.body')),
    h('button', { class: 'btn primary', onclick: ok }, t('parent.rotateHint.ok')),
  );
}

function installSection() {
  const slot = h('div');
  const render = () => {
    slot.replaceChildren();
    if (isInstalled()) return slot.append(h('p', {}, '✓ ', t('parent.installDone')));
    if (canPrompt())
      slot.append(h('button', { class: 'btn primary', onclick: () => promptInstall() }, t('ui.install')));
    const tips = isIos()
      ? ['parent.installIos', 'parent.installAndroid']
      : ['parent.installAndroid', 'parent.installIos'];
    slot.append(
      h(
        'ul',
        { class: 'notes' },
        tips.map((k) => h('li', {}, t(k))),
      ),
    );
  };
  render();
  onInstallChange(render);
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, t('parent.installTitle')),
    h('p', {}, t('parent.installText')),
    slot,
  );
}

// ---------- form ----------

function renderForm(existing) {
  const isNew = !existing;
  const p = structuredClone(existing ?? newProfile(undefined, uiLanguage()));
  p.lang ??= 'de'; // profiles from before languages existed
  p.age = Math.min(Math.max(p.age, LIMITS.age[0]), LIMITS.age[1]); // profiles from before the age range was 4 to 6
  const errors = h('div', { class: 'error', role: 'alert' });

  const range = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const select = (key, values, label = (v) => String(v)) =>
    h(
      'select',
      { onchange: (e) => (p[key] = Number(e.target.value)) },
      values.map((v) => h('option', { value: String(v), selected: v === p[key] }, label(v))),
    );
  const minuteOptions = [5, 10, 15, 20, 30, 45, 60, 90, 120];
  if (!minuteOptions.includes(p.dailyMinutes)) minuteOptions.push(p.dailyMinutes);

  const field = (labelKey, control, hintKey) =>
    h(
      'label',
      { class: 'field' },
      h('span', { class: 'label' }, t(labelKey)),
      control,
      hintKey ? h('small', { class: 'muted' }, t(hintKey)) : null,
    );

  // The child's language, with a hint when this device has no voice for it.
  const voiceHint = h('small', { class: 'warn', role: 'status' });
  const checkVoice = async () => {
    voiceHint.textContent = '';
    const code = p.lang;
    const ok = await hasVoice(languages[code].meta.voice);
    if (ok === false && p.lang === code) voiceHint.textContent = t('parent.voiceMissing', { lang: languageName(code) });
  };
  const langSelect = h(
    'select',
    { onchange: (e) => ((p.lang = e.target.value), checkVoice()) },
    languageCodes.map((c) => h('option', { value: c, selected: c === p.lang }, languageName(c))),
  );
  checkVoice();

  const name = h('input', {
    type: 'text',
    value: p.name,
    maxlength: '30',
    autocomplete: 'off',
    oninput: (e) => (p.name = e.target.value),
  });

  // Profile picture: an animal or a photo (which stays on this device).
  const avatars = h('div', { class: 'avatar-pick' });
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    hidden: true,
    onchange: async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        p.avatar = { type: 'photo', data: await photoFromFile(file) };
        renderAvatars();
      } catch {
        errors.textContent = t('parent.storageFull');
      }
    },
  });
  const renderAvatars = () => {
    const items = [
      ...ANIMALS.map((id) =>
        h('button', {
          type: 'button',
          class: `pick${p.avatar.type === 'animal' && p.avatar.id === id ? ' on' : ''}`,
          'aria-label': id,
          html: animalSvg(id),
          onclick: () => ((p.avatar = { type: 'animal', id }), renderAvatars()),
        }),
      ),
      p.avatar.type === 'photo' ? h('button', { type: 'button', class: 'pick on', html: avatarHtml(p.avatar) }) : null,
      h(
        'button',
        {
          type: 'button',
          class: 'pick photo',
          'aria-label': t('parent.avatar.photo'),
          onclick: () => fileInput.click(),
        },
        '📷',
      ),
    ];
    avatars.replaceChildren(...items.filter(Boolean));
  };
  renderAvatars();

  // The friend: an animal and its name. It walks with the child, helps and eats ice cream with it.
  p.friend = { animal: p.friend?.animal ?? 'sheep', name: p.friend?.name ?? '' };
  const friendName = h('input', {
    type: 'text',
    value: p.friend.name,
    maxlength: '30',
    autocomplete: 'off',
    oninput: (e) => (p.friend.name = e.target.value),
  });
  const friends = h('div', { class: 'avatar-pick' });
  const renderFriends = () =>
    friends.replaceChildren(
      ...ANIMALS.map((id) =>
        h('button', {
          type: 'button',
          class: `pick${p.friend.animal === id ? ' on' : ''}`,
          'aria-label': id,
          html: animalSvg(id, '#ffe0b2'),
          onclick: () => ((p.friend.animal = id), renderFriends()),
        }),
      ),
    );
  renderFriends();

  const status = h('p', { class: 'ok', role: 'status' });
  const save = (e) => {
    e.preventDefault();
    p.name = p.name.trim();
    p.friend.name = p.friend.name.trim();
    delete p.gender; // older profiles still carry one; it plays no part
    const problems = validateProfile(p);
    if (problems.length) {
      errors.replaceChildren(...problems.map((k) => h('div', {}, t(k))));
      return;
    }
    if (!app.saveProfile(p)) {
      errors.textContent = t('parent.storageFull');
      return;
    }
    renderParents();
  };

  const danger = [];
  if (!isNew) {
    danger.push(
      confirmButton('parent.resetProgress', 'parent.resetConfirm', () => {
        app.resetProgress(p.id);
        status.textContent = t('parent.done');
      }),
      confirmButton('parent.delete', 'parent.deleteConfirm', () => {
        app.deleteProfile(p.id);
        renderParents();
      }),
    );
  }

  mount(
    'parents',
    header(isNew ? t('parent.add') : p.name || t('parent.edit'), () => renderParents()),
    h(
      'main',
      { class: 'column' },
      h(
        'form',
        { class: 'card form', onsubmit: save, novalidate: true },
        field('parent.field.name', name),
        field('parent.field.age', select('age', range(LIMITS.age)), 'parent.field.ageHint'),
        h(
          'label',
          { class: 'field' },
          h('span', { class: 'label' }, t('parent.field.lang')),
          langSelect,
          h('small', { class: 'muted' }, t('parent.field.langHint')),
          voiceHint,
        ),
        h(
          'fieldset',
          { class: 'field' },
          h('legend', { class: 'label' }, t('parent.field.avatar')),
          avatars,
          fileInput,
          h('small', { class: 'muted' }, t('parent.avatar.photoHint')),
        ),
        h(
          'fieldset',
          { class: 'field' },
          h('legend', { class: 'label' }, t('parent.field.friend')),
          friends,
          h('small', { class: 'muted' }, t('parent.field.friendHint')),
        ),
        field('parent.field.friendName', friendName),
        field(
          'parent.field.minutes',
          select(
            'dailyMinutes',
            minuteOptions.sort((a, b) => a - b),
          ),
          'parent.field.minutesHint',
        ),
        errors,
        h(
          'div',
          { class: 'row' },
          h('button', { class: 'btn secondary', type: 'button', onclick: () => renderParents() }, t('parent.cancel')),
          h('button', { class: 'btn primary', type: 'submit' }, t('parent.save')),
        ),
      ),
      danger.length ? h('section', { class: 'card danger' }, danger, status) : null,
    ),
  );
  if (isNew) name.focus();
}

// ---------- save progress ----------

/**
 * Progress lives only in this browser (core/storage.js). Here a parent saves a copy as a file and
 * loads it back, on this device or another one. Opening this page also asks the browser to keep
 * the data (a parent is there to answer if the browser asks), and says whether it will.
 */
function backupSection() {
  const kept = h('p', { class: 'muted' });
  keepData().then((yes) => (kept.textContent = t(yes ? 'parent.backupKept' : 'parent.backupMayGo')));
  const status = h('p', { class: 'warn', role: 'status' });
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    let backup;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      backup = null;
    }
    if (!isBackup(backup)) {
      status.textContent = t('parent.backupBad');
      return;
    }
    if (!importData(backup)) {
      status.textContent = t('parent.backupFailed');
      return;
    }
    location.reload(); // every page reads the profiles and progress anew
  });
  const save = () => {
    const blob = new Blob([JSON.stringify(exportData())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: `slides-and-ice-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return h(
    'section',
    { class: 'card' },
    h('h2', {}, t('parent.backupTitle')),
    h('p', {}, t('parent.backupText')),
    kept,
    h(
      'div',
      { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary', onclick: save }, t('parent.backupSave')),
      confirmButton('parent.backupLoad', 'parent.backupConfirm', () => fileInput.click()),
    ),
    fileInput,
    status,
  );
}

/** A button that needs a second tap within 4 seconds. */
function confirmButton(labelKey, confirmKey, action) {
  let armed = false;
  const btn = h(
    'button',
    {
      type: 'button',
      class: 'btn danger',
      onclick: () => {
        if (!armed) {
          armed = true;
          btn.textContent = t(confirmKey);
          setTimeout(() => {
            armed = false;
            btn.textContent = t(labelKey);
          }, 4000);
          return;
        }
        action();
      },
    },
    t(labelKey),
  );
  return btn;
}

// ---------- report ----------

function renderReport(p) {
  const { learner, playtime } = app.reportFor(p);
  const today = Math.round(secondsToday(playtime) / 60);
  const days = lastDays(playtime, 7);
  const maxMin = Math.max(p.dailyMinutes, ...days.map((d) => d.minutes), 1);
  const weekday = (d) => new Date(`${d}T12:00`).toLocaleDateString(uiLanguage(), { weekday: 'short' });

  const skills = Object.entries(app.skills).map(([id, s]) => {
    const st = learner.skills[id] ?? { level: 1, attempts: 0, successes: 0 };
    return h(
      'div',
      { class: 'skill' },
      h(
        'div',
        { class: 'row between' },
        h('strong', {}, t(s.nameKey)),
        h('span', { class: 'muted' }, t('parent.level', { level: st.level, max: s.maxLevel })),
      ),
      h('div', { class: 'meter' }, h('span', { style: `width:${(st.level / s.maxLevel) * 100}%` })),
      progressChart(skillProgress(learner.history, id), s.maxLevel),
    );
  });

  const recent = learner.history.slice(-8).reverse();
  const routes = routeChoices(learner.history);
  const routesLine =
    routes.short + routes.detour
      ? h('p', { class: 'muted' }, t('parent.routes', { n: routes.short + routes.detour, ...routes }))
      : null;
  // How the child answers (core/traps.js): typical mistakes, hasty play this week, faster now.
  const how = answerReport(learner, Object.keys(app.skills), dayNumber());
  const trapText = (tr) => (hasKey(`parent.trap.${tr.id}`) ? t(`parent.trap.${tr.id}`) : null);
  const trapLines = how.traps.map((tr) => ({ tr, text: trapText(tr) })).filter((x) => x.text);
  const howSection =
    trapLines.length || how.hasty || how.faster.length
      ? h(
          'section',
          { class: 'card' },
          h('h2', {}, t('parent.traps')),
          trapLines.length
            ? h(
                'ul',
                { class: 'traps' },
                trapLines.map(({ tr, text }) =>
                  h(
                    'li',
                    { class: tr.state === 'active' ? '' : 'muted' },
                    `${t(app.skills[tr.skill].nameKey)}: ${tr.state === 'active' ? text : t('parent.trapGone', { trap: text })}`,
                  ),
                ),
              )
            : null,
          how.hasty ? h('p', { class: 'warn' }, t('parent.hasty')) : null,
          how.faster.length
            ? h(
                'p',
                { class: 'good' },
                t('parent.faster', { list: how.faster.map((id) => t(app.skills[id].nameKey)).join(', ') }),
              )
            : null,
        )
      : null;
  const struggling = Object.keys(app.skills).filter((id) =>
    learner.history
      .filter((r) => r.skill === id)
      .slice(-3)
      .some((r) => r.maxHelp >= 2 || !r.solved),
  );

  // A hint when this device has no voice for the child's language.
  const voiceHint = h('p', { class: 'warn card', role: 'status', hidden: true });
  const code = p.lang ?? 'de';
  hasVoice(languages[code].meta.voice).then((ok) => {
    if (ok === false) {
      voiceHint.textContent = t('parent.voiceMissing', { lang: languageName(code) });
      voiceHint.hidden = false;
    }
  });

  const result = (r) =>
    !r.solved
      ? t('parent.result.left', { h: r.maxHelp })
      : r.maxHelp > 0
        ? t('parent.result.help', { h: r.maxHelp })
        : t('parent.result.alone');

  mount(
    'parents',
    header(`${t('parent.report')}: ${p.name}`, () => renderParents()),
    h(
      'main',
      { class: 'column' },
      h(
        'section',
        { class: 'card report-head' },
        h('span', { class: 'avatar small', html: avatarHtml(p.avatar) }),
        h(
          'div',
          {},
          h('div', {}, t('parent.missions', { n: learner.missionsCompleted })),
          h('div', {}, t('parent.today', { m: today, max: p.dailyMinutes })),
        ),
      ),
      voiceHint,
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.skills')),
        skills,
        progressLegend(),
        h(
          'p',
          { class: struggling.length ? 'warn' : 'muted' },
          struggling.length
            ? t('parent.helpNeeded', { list: struggling.map((id) => t(app.skills[id].nameKey)).join(', ') })
            : t('parent.helpNone'),
        ),
        routesLine,
      ),
      howSection,
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.week')),
        h(
          'div',
          { class: 'week' },
          days.map((d) =>
            h(
              'div',
              { class: 'day' },
              h(
                'div',
                { class: 'bar-wrap' },
                h('span', {
                  class: d.minutes > p.dailyMinutes ? 'over' : '',
                  style: `height:${(d.minutes / maxMin) * 100}%`,
                }),
              ),
              h('small', {}, String(d.minutes)),
              h('small', { class: 'muted' }, weekday(d.day)),
            ),
          ),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.recent')),
        recent.length
          ? h(
              'ul',
              { class: 'history' },
              recent.map((r) =>
                h(
                  'li',
                  {},
                  h('span', {}, t(app.skills[r.skill]?.nameKey ?? r.skill)),
                  h('span', { class: r.solved && !r.maxHelp ? 'good' : 'muted' }, result(r)),
                ),
              ),
            )
          : h('p', { class: 'muted' }, t('parent.noHistory')),
      ),
    ),
  );
}

// ---------- progress chart ----------

const OUTCOME_COLOR = { alone: '#43b05c', hint: '#ffd84d', help: '#ff9b4a', left: '#b8ab98' };

/**
 * The last tasks of one skill as a small chart: one dot per task, left to right, as high as
 * the level it was played at, coloured by how it went (see progressLegend).
 */
function progressChart(points, maxLevel) {
  if (!points.length) return null;
  const W = 300;
  const H = 64;
  const pad = 10;
  const step = points.length > 1 ? (W - pad * 2) / (points.length - 1) : 0;
  const x = (i) => (points.length > 1 ? pad + i * step : W / 2);
  const y = (level) => H - pad - ((level - 1) / Math.max(1, maxLevel - 1)) * (H - pad * 2);
  const grid = Array.from(
    { length: maxLevel },
    (_, i) => `<line x1="0" x2="${W}" y1="${y(i + 1)}" y2="${y(i + 1)}" stroke="#f1e4c4" stroke-width="1"/>`,
  ).join('');
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.level).toFixed(1)}`).join(' ');
  const dots = points
    .map(
      (p, i) =>
        `<circle cx="${x(i).toFixed(1)}" cy="${y(p.level).toFixed(1)}" r="5" fill="${OUTCOME_COLOR[p.outcome]}" stroke="#fff" stroke-width="1.5"/>`,
    )
    .join('');
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${t('parent.progress.levels')}">${grid}<polyline points="${line}" fill="none" stroke="#d9c49a" stroke-width="2"/>${dots}</svg>`;
  const share = aloneShare(points);
  return h(
    'div',
    { class: 'progress' },
    h('div', { class: 'chart', html: svg }),
    h(
      'small',
      { class: 'muted' },
      t('parent.progress.alone', { a: Math.round(share * points.length), n: points.length }),
    ),
  );
}

function progressLegend() {
  return h(
    'div',
    { class: 'legend' },
    Object.entries(OUTCOME_COLOR).map(([k, c]) =>
      h('span', {}, h('i', { style: `background:${c}` }), t(`parent.legend.${k}`)),
    ),
    h('small', { class: 'muted' }, t('parent.progress.levels')),
  );
}
