import { content } from './content.js';
import { generateMission } from './core/generator.js';
import { takeOverPractice } from './core/takeover.js';
import { recordView } from './sheets/views.js';
import { practiceMission } from './core/practice.js';
import { migrateLearner, recordTask, completeMission } from './core/learner.js';
import { createBackpack } from './core/backpack.js';
import { createControls, recordControl, needsGuide, needsTelling, recordTold } from './core/controls.js';
import { initialLearner, newProfile, friendOf } from './core/profiles.js';
import { addSeconds, isTimeUp, allowExtraRound, startRound, secondsToday } from './core/playtime.js';
import { dayPart } from './core/daylight.js';
import { randomSeed } from './core/random.js';
import { beginRound, endRound, playing } from './core/stamina.js';
import { canSpeak } from './core/i18n.js';
import { load, save, device, useMemoryStorage } from './core/storage.js';

/** What is stored per child, each under "<name>.<profile id>". */
const CHILD_KEYS = ['learner', 'playtime', 'backpack', 'controls', 'stages', 'playground'];

/**
 * App state: the child profiles, and for the child who is playing the learner model, the
 * backpack and the play time. The content (missions, regions, skills, tasks) is in content.js.
 * A round is never stored: leaving the game throws it away, only the learning progress stays.
 */
export const app = {
  ...content,
  profile: null,
  guest: false,
  /** A parent practises one obstacle: { kind, type, level, machine } (see core/practice.js), else null. */
  practice: null,
  learner: null,
  backpack: null,
  controls: null,
  playtime: null,
  onExit: () => {},

  // ---------- profiles (always on the device) ----------

  profiles() {
    // A damaged list (a copy changed by hand) shows no child instead of an empty page.
    const list = device.load('profiles', []);
    return Array.isArray(list) ? list.filter((p) => p && typeof p === 'object' && p.id != null) : [];
  },

  saveProfile(profile) {
    const list = this.profiles();
    const i = list.findIndex((p) => p.id === profile.id);
    if (i >= 0) list[i] = profile;
    else list.push(profile);
    return device.save('profiles', list);
  },

  deleteProfile(id) {
    device.save(
      'profiles',
      this.profiles().filter((p) => p.id !== id),
    );
    for (const k of CHILD_KEYS) device.remove(`${k}.${id}`);
  },

  resetProgress(id) {
    device.remove(`learner.${id}`);
    device.remove(`backpack.${id}`);
    device.remove(`controls.${id}`);
  },

  /** Learner model and play time of a profile, for the parent report. */
  reportFor(profile) {
    const stored = device.load(`learner.${profile.id}`);
    return {
      learner: stored ? migrateLearner(stored, this.skills) : initialLearner(this.skills),
      playtime: device.load(`playtime.${profile.id}`, { days: {} }),
    };
  },

  /** The parent area allows one more round today for a child whose time is up. */
  allowExtraRound(profile) {
    device.save(`playtime.${profile.id}`, allowExtraRound(device.load(`playtime.${profile.id}`)));
  },

  timeUpFor(profile) {
    return isTimeUp(device.load(`playtime.${profile.id}`), profile.dailyMinutes);
  },

  // ---------- the child who plays ----------

  /** Selects who plays. A guest (a parent trying the game) leaves no data on the device. */
  useProfile(profile, { guest = false, practice = null } = {}) {
    this.guest = guest;
    this.practice = guest ? practice : null;
    useMemoryStorage(guest);
    this.profile = profile ?? newProfile('guest');
    const stored = load(this.key('learner'));
    this.learner = stored ? migrateLearner(stored, this.skills) : initialLearner(this.skills);
    // The practice app is gone: its progress goes into the game's learner model once.
    const practised = guest ? null : device.load(`uebung.learner.${this.profile.id}`);
    if (practised) {
      takeOverPractice(this.learner, practised);
      this.saveLearner();
      device.remove(`uebung.learner.${this.profile.id}`);
    }
    this.backpack = load(this.key('backpack')) ?? createBackpack();
    this.controls = load(this.key('controls')) ?? createControls();
    this.playtime = load(this.key('playtime'), { days: {} });
  },

  /** The friend who walks with the child: { animal, name }. A guest's friend is a sheep without a name. */
  friend() {
    return friendOf(this.guest ? null : this.profile);
  },

  key(name) {
    return `${name}.${this.profile.id}`;
  },

  saveLearner() {
    save(this.key('learner'), this.learner);
  },

  /** What the stages of the question gate keep about this child: its pace, its runs (src/stages/). A guest or a test probe keeps nothing. */
  stageMemory(stage) {
    return (this.profile && load(this.key('stages'), {})?.[stage]) ?? {};
  },

  saveStageMemory(stage, memory) {
    if (!this.profile) return;
    save(this.key('stages'), { ...(load(this.key('stages'), {}) ?? {}), [stage]: memory });
  },

  /**
   * What the playground keeps about this child: how strong the friend plays each game and level
   * (src/playground/friend.js) and the last choice. A guest keeps it for this visit only.
   */
  playgroundMemory() {
    return (this.profile && load(this.key('playground'), {})) ?? {};
  },

  savePlaygroundMemory(memory) {
    if (this.profile) save(this.key('playground'), memory);
  },

  saveBackpack() {
    save(this.key('backpack'), this.backpack);
  },

  /** A close-up of `kind` is over: one more play of its controls, kept right away (see core/controls.js). */
  recordControl(kind, result) {
    if (!this.controls) return;
    recordControl(this.controls, kind, result);
    save(this.key('controls'), this.controls);
  },

  /** Does the close-up of `kind` still show how its controls work? */
  needsGuide(kind) {
    return needsGuide(this.controls, kind);
  },

  /** Is `kind` still explained in words at the start? Only the first plays, and only where the device can speak. */
  needsTelling(kind) {
    return canSpeak() && needsTelling(this.controls, kind);
  },

  /** The explanation of `kind` was heard to its end. */
  recordTold(kind) {
    if (!this.controls) return;
    recordTold(this.controls, kind);
    save(this.key('controls'), this.controls);
  },

  addPlaySeconds(seconds) {
    this.playtime = addSeconds(this.playtime, seconds);
    save(this.key('playtime'), this.playtime);
  },

  /** A new round starts: after the daily minutes, it uses up a round a parent allowed. */
  startRound() {
    // How big rounds are is measured in play (core/stamina.js); a practice round does not count.
    if (!this.practice) {
      beginRound(this.learner, this.template, this.childAge());
      this.saveLearner();
    }
    if (this.guest) return;
    const next = startRound(this.playtime, this.profile.dailyMinutes);
    if (next === this.playtime) return;
    this.playtime = next;
    save(this.key('playtime'), this.playtime);
  },

  timeUp() {
    return !this.guest && isTimeUp(this.playtime, this.profile.dailyMinutes);
  },

  /**
   * How much of today's play time is used (0 to 1), for the sun on the map (core/daylight.js).
   * A guest and a parent practising one obstacle have no play time, so no sun: null.
   */
  dayPart() {
    if (this.guest || this.practice || !this.profile) return null;
    return dayPart(secondsToday(this.playtime), this.profile.dailyMinutes);
  },

  /** A task is finished: the learner model gets what the child did, and it is kept on the device right away. */
  recordResult(result, now = new Date()) {
    recordTask(this.learner, this.skills, result, now);
    this.saveLearner();
  },

  /** A sheet at the question gate is done: it counts like a task, and for the view it was asked from. */
  recordSheet(result, view, now = new Date()) {
    recordTask(this.learner, this.skills, result, now);
    recordView(this.learner, result.skill, view, result);
    this.saveLearner();
  },

  /** The child arrived home: the round is counted. The tasks were recorded one by one already. */
  finishRound() {
    if (!this.practice) endRound(this.learner, this.template, this.childAge());
    completeMission(this.learner);
    this.saveLearner();
  },

  /** The child's age (unknown for a guest): it sets only how big a round may get. */
  childAge() {
    return this.guest ? undefined : this.profile.age;
  },

  /** Every round is a new mission, made for this child today. */
  newMission(seed = randomSeed()) {
    if (this.practice)
      return practiceMission({
        ...this.practice,
        catalog: this.catalog,
        regions: this.regions,
        template: this.template,
        seed,
      });
    const mission = generateMission({
      template: this.template,
      regions: this.regions,
      learner: this.learner,
      catalog: this.catalog,
      skills: this.skills,
      seed,
      age: this.childAge(),
      sound: canSpeak(),
      // The play tests (e2e) work on every open skill at once, so a seed can bring any obstacle.
      ...(globalThis.__focusAll ? { focus: Infinity } : {}),
    });
    playing(this.learner, mission.size);
    return mission;
  },
};
