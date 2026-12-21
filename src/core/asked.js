/**
 * What the child was asked lately, so the next rounds do not ask the very same question again.
 *
 * Every task and every sheet has a key: the same key is the same question (the same numbers, the
 * same picture, on the same task type). The learner keeps the last ASKED_KEEP keys of every task
 * type in `learner.asked` ({ [group]: [key, ...] }, oldest first). Making a task, the generator
 * makes it again while it comes out as one of them; when every try does (a level with only two
 * or three questions), it takes the one asked longest ago. So a small level is dealt like a deck
 * of cards: every question once before any comes back, and never the same one twice in a row.
 *
 * A key is a short hash, so a learner with many task types stays small in the browser's storage.
 */
export const ASKED_KEEP = 6;

/** A short hash (FNV-1a, 32 bits, base 36) of a string. */
export function hashKey(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * The key of a task: a task type may say what makes two of its tasks the same question (`key`);
 * otherwise every number and every piece of the task counts.
 */
export function taskKey(type, params) {
  return hashKey(type.key ? String(type.key(params)) : JSON.stringify(params));
}

/** The keys asked lately in a group (a task type id, or `sheet:<skill>`), oldest first. */
export function askedKeys(learner, group) {
  return learner?.asked?.[group] ?? [];
}

/** Notes that a question was asked: it goes to the end of its group, the oldest falls out. */
export function noteAsked(learner, group, key) {
  if (!learner || !group || !key) return;
  learner.asked ??= {};
  const list = (learner.asked[group] ?? []).filter((k) => k !== key);
  learner.asked[group] = [...list, key].slice(-ASKED_KEEP);
}

/**
 * How fresh a key is against the keys asked lately (oldest first): Infinity when it was not
 * asked, else minus its place in the list (0 for the one asked longest ago, less for later ones).
 * Higher is better.
 */
export function freshness(recent, key) {
  const i = recent.lastIndexOf(key);
  return i < 0 ? Infinity : -i;
}
