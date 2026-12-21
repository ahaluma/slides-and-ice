/**
 * Child profiles. Everything stays on this device (localStorage), nothing goes to a server.
 *
 * Profile: { id, name, age, avatar, friend, dailyMinutes, lang, createdAt }
 * age:     4 to 6; it sets only how big a round may get (see stamina.js), never a skill or a level
 * lang:    the language the child plays in (a code from src/data/lang, such as 'de', 'en', 'ne')
 * avatar:  { type: 'animal', id } or { type: 'photo', data: 'data:image/jpeg;base64,...' }
 * friend:  { animal, name }: the friend who walks with the child, helps and eats ice cream with
 *          it. The parents choose the animal (one of ANIMALS) and give it a name.
 */
import { createLearner } from './learner.js';
import { languageCodes, defaultLanguage } from '../data/lang/index.js';

// The first six are drawn in code; the others are pictures from Kenney's Animal Pack (CC0).
// The dino is drawn in code too, last of them, and so are the six animals after the pictures.
export const ANIMALS = [
  'sheep',
  'monkey',
  'fox',
  'rabbit',
  'hedgehog',
  'bear',
  'dino',
  'panda',
  'pig',
  'penguin',
  'elephant',
  'giraffe',
  'hippo',
  'parrot',
  'snake',
  'kangaroo',
  'unicorn',
  'cat',
  'dog',
  'lion',
  'koala',
];
/** The friend of a guest, and of a profile that has none yet. */
export const DEFAULT_FRIEND = { animal: 'sheep', name: '' };
export const LIMITS = { age: [4, 6], dailyMinutes: [5, 120] };

export function newProfile(id = randomId(), lang = defaultLanguage) {
  return {
    id,
    name: '',
    age: 4,
    avatar: { type: 'animal', id: 'fox' },
    friend: { animal: 'sheep', name: '' },
    dailyMinutes: 20,
    lang,
    createdAt: Date.now(),
  };
}

/** Returns a list of problems (language keys); empty when the profile is valid. */
export function validateProfile(p) {
  const errors = [];
  if (!p.name || !p.name.trim()) errors.push('parent.error.name');
  if (p.name && p.name.length > 30) errors.push('parent.error.name');
  const inRange = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;
  if (!inRange(p.age, LIMITS.age)) errors.push('parent.error.age');
  if (!inRange(p.dailyMinutes, LIMITS.dailyMinutes)) errors.push('parent.error.minutes');
  if (!p.friend || !ANIMALS.includes(p.friend.animal)) errors.push('parent.error.friendAnimal');
  if (!p.friend?.name?.trim() || p.friend.name.length > 30) errors.push('parent.error.friendName');
  if (p.lang != null && !languageCodes.includes(p.lang)) errors.push('parent.error.lang');
  return errors;
}

/** The friend of a profile; a guest (no profile) or an old profile gets the default. */
export function friendOf(profile) {
  const f = profile?.friend;
  return f && ANIMALS.includes(f.animal) ? { animal: f.animal, name: (f.name ?? '').trim() } : { ...DEFAULT_FRIEND };
}

/** A new child starts at level 1 everywhere: what it can do is measured in play. */
export function initialLearner(skills) {
  return createLearner(skills);
}

function randomId() {
  return Math.random().toString(36).slice(2, 10);
}
