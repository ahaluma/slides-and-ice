/**
 * A station: a layer over the game that asks questions of one skill, the map waits underneath
 * (docs/stages.md). The question gate (scenes/GateScene.js) opens it with its items, the parents'
 * `#probe` with a plan of its own. Where a stage fits the skill and speaks the language, the stage
 * plays the questions (station/stage.js); else the practice sheets do (sheets/sheet.js): the picture
 * with its question above, the supply on a tray below. The question is said at the start of a block
 * of the same kind and holds for the sheets after it. Never the same question twice in one visit.
 * The way back (the arrow at the top left) is there at any time; questions already done count.
 * Every answer counts in the game's learner model, with the game's rules (`onResult`).
 */
import '../sheets/style.css';
import { runSheet, stopSheet, sheetNow, esc } from '../sheets/sheet.js';
import { withViews } from '../sheets/session.js';
import { scenesOf } from '../sheets/scenes/index.js';
import { TYPES } from '../sheets/types/index.js';
import { practiceLanguage } from '../sheets/lang/index.js';
import { flower } from '../sheets/art.js';
import { setLanguage, stopSpeech, t } from '../core/i18n.js';
import { languages } from '../data/lang/index.js';
import { createRng, randomSeed } from '../core/random.js';
import { stageFor } from '../core/stages.js';

const END_MS = 1800;

// The same way back as in the close-ups (view/doorart.js, 'door-back'): a signpost arrow that turns round.
const backIcon = () =>
  `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M84 84 V60 A20 20 0 0 0 64 40 H44" fill="none" stroke="#3f8fe6" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 22 L26 40 L50 58Z" fill="#3f8fe6" stroke="#3f8fe6" stroke-width="6" stroke-linejoin="round"/></svg>`;

let open = null;

/**
 * Opens a station over the game.
 *   learner:   the game's learner model (what the sheets ask depends on it), or null for a probe
 *   skill:     the station's skill
 *   plan:      sheets given by hand instead (a probe: [{ skill, difficulty, level, view?, scene? }])
 *   sheets:    sheets even where a stage of the stations fits the skill (core/stages.js)
 *   memory, keep(stage, memory): what a stage keeps about the child (app.stageMemory)
 *   onResult(result, view): a sheet (or an answer on a stage) is done
 *   onClose({ flowers }): the child left; `flowers` is how many sheets were done
 *
 * Where a stage fits the skill and speaks the language, the stage plays the questions instead of
 * sheets (station/stage.js); everything else stays the same.
 */
export function openStation({
  learner = null,
  skill,
  plan = null,
  items: given = null,
  end = true,
  silentRight = false,
  sheets = false,
  memory = () => ({}),
  keep = () => {},
  onResult = () => {},
  onClose = () => {},
  seed = randomSeed(),
}) {
  closeStation();
  const rng = createRng(seed);
  const lang = document.documentElement.lang || 'de';
  const stage = sheets ? null : stageFor(skill, lang);
  if (stage)
    return openStage({
      stage,
      learner,
      skill,
      plan: plan ?? given,
      end,
      silentRight,
      memory,
      keep,
      onResult,
      onClose,
      rng,
      lang,
    });
  const items = plan ?? withViews(given, learner, rng);
  globalThis.__station.plan = items;
  setLanguage(practiceLanguage(lang));
  const layer = document.createElement('div');
  layer.className = 'u-overlay';
  layer.dataset.skill = skill;
  const root = document.createElement('main');
  layer.append(root);
  document.body.append(layer);
  const results = [];
  const heard = new Set();
  // The sheets the visit asked so far: none comes twice (sheets/session.js, makeSheet).
  const seen = new Set();
  let done = false;
  const close = (finished = false) => {
    if (done) return;
    done = true;
    stopSheet();
    stopSpeech();
    layer.remove();
    open = null;
    setLanguage(languages[lang] ?? languages.de);
    onClose({ flowers: results.length, results: results.slice(), finished });
  };
  open = { close };
  const next = (i) => {
    if (done) return;
    if (i >= items.length) return end ? showEnd(root, results, () => close(true)) : close(true);
    runSheet(root, {
      learner,
      item: items[i],
      rng,
      seen,
      total: items.length,
      results,
      heard,
      back: backIcon(),
      backLabel: t('uebung.back'),
      onResult: (result, view) =>
        onResult({ ...result, taskType: result.taskType.replace(/^uebung\./, 'station.'), obstacle: 'station' }, view),
      onBack: () => close(),
      onDone: () => next(i + 1),
    });
  };
  next(0);
  return { close };
}

/** The station with a stage: the stage fills the layer, the way back stays at the top left. */
function openStage({ stage, learner, skill, plan, end, silentRight, memory, keep, onResult, onClose, rng, lang }) {
  const items = plan;
  globalThis.__station.plan = items;
  stopSpeech();
  const layer = document.createElement('div');
  layer.className = 'u-overlay';
  layer.dataset.skill = skill;
  layer.dataset.stage = stage;
  const root = document.createElement('main');
  root.className = 'u-stage';
  root.innerHTML = `<div class="u-stage-root"></div><button class="u-home" aria-label="${esc(t('uebung.back'))}">${backIcon()}</button>`;
  layer.append(root);
  document.body.append(layer);
  const abort = new AbortController();
  let results = [];
  // Questions answered right after a hint (second try): solved with help, not clean.
  let helped = 0;
  let done = false;
  const close = (finished = false) => {
    if (done) return;
    done = true;
    abort.abort();
    stopSpeech();
    layer.remove();
    open = null;
    onClose({ flowers: results.length, results: results.slice(), helped, finished });
  };
  open = { close };
  root.querySelector('.u-home').addEventListener('click', () => close());
  import('./stage.js')
    .then(({ playStage }) =>
      playStage({
        stage,
        skill,
        items,
        learner,
        root: root.querySelector('.u-stage-root'),
        lang,
        memory: learner ? memory(stage) : {},
        keep: (m) => learner && keep(stage, m),
        onResult: (result, view) => {
          results = [...results, result.mistakes === 0];
          if (result.solved && result.mistakes > 0) helped += 1;
          onResult(result, view);
        },
        signal: abort.signal,
        random: () => rng.next(),
        silentRight,
        // After a first miss a hint and one more try.
        hints: true,
      }),
    )
    .then(({ stopped }) => {
      if (done) return;
      // Two misses end a visit on a stage (the rule of the stations): it is still a visit to the end.
      if (!end) return close(true);
      if (stopped) return;
      root.className = 'u-page';
      showEnd(root, results, () => close(true));
    })
    .catch((e) => {
      console.error(e);
      close();
    });
  return { close };
}

/** Closes the station on screen, if one is open (the child left the game). */
export function closeStation() {
  open?.close();
}

/** The flowers of the visit grow once more, then go to the vase; both walk back by themselves. */
function showEnd(root, results, close) {
  stopSheet();
  root.className = 'u-page u-end';
  root.innerHTML = `
    <div class="u-meadow">${results.map((r) => `<span class="${r ? 'is-flower' : 'is-bud'}">${flower(r)}</span>`).join('')}</div>
    <button class="u-home u-back-end" aria-label="${esc(t('uebung.back'))}">${backIcon()}</button>`;
  root.querySelector('.u-back-end').addEventListener('click', close);
  setTimeout(close, END_MS);
}

/** A station with one skill at one level, for parents and the browser test (`#probe/<skill>/<level>[/<scene>]`). */
export function probeStation({ skill, level, scene = null, onClose }) {
  // Without a scene a skill with a stage opens the stage (core/stages.js), at that level.
  if (!scene && stageFor(skill, document.documentElement.lang || 'de')) {
    const plan = Array.from({ length: 4 }, () => ({
      skill,
      difficulty: level,
      level,
      eased: false,
      review: false,
      trap: null,
    }));
    return openStation({ skill, plan, onClose });
  }
  if (!TYPES[skill]) return null;
  const scenes = scenesOf(skill).filter((s) => !scene || s.id === scene);
  const max = TYPES[skill].maxLevel;
  const at = Math.min(level, max);
  const plan = Array.from({ length: 4 }, (_, i) => {
    const s = scenes[i % scenes.length];
    return { skill, difficulty: at, level: at, eased: false, review: false, trap: null, view: s.view, scene: s.id };
  });
  return openStation({ skill, plan, sheets: true, onClose });
}

/** For the browser tests: the sheet on screen. */
globalThis.__station = {
  get sheet() {
    return sheetNow().step;
  },
  get moreSteps() {
    return sheetNow().moreSteps;
  },
  plan: [],
  types: Object.values(TYPES).map((x) => ({
    skill: x.skill,
    maxLevel: x.maxLevel,
    scenes: scenesOf(x.skill).map((s) => s.id),
  })),
};
