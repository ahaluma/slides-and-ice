// Levels per skill for the practice stages after the cookie tray (docs/stages.md): the same
// rules as at the workbench, written once. Pure: no DOM, no storage.
//
// Each skill has three levels, a little harder each time. Two fitting answers in a row move it a level up; on
// the top level they make it secure. Two misses in a row move it a level down. A secure step mostly drops out
// of the next run and comes back now and then as a short repetition.
export const LEVELS = 3;
export const UP_AFTER = 2;
export const DOWN_AFTER = 2;
export const REPEAT_SECURE = 0.25;

export function makeLevels(steps, name) {
  const SKILLS = steps.map((s) => s.skill);
  const of = (state, skill) => ({ fits: 0, misses: 0, level: 0, ...state?.[skill] });
  const level = (state, skill) => of(state, skill).level;
  const secure = (state, skill) => {
    const s = of(state, skill);
    return s.level === LEVELS - 1 && s.fits >= UP_AFTER;
  };
  // The state after one answer. fits: whether it fitted; null keeps the state (doing nothing is no mistake).
  function record(state, skill, fits) {
    if (!SKILLS.includes(skill)) throw new Error(`No such skill at the ${name}: ${skill}`);
    if (fits === null || fits === undefined) return state;
    let { fits: f, misses: m, level: l } = of(state, skill);
    if (fits) {
      f += 1;
      m = 0;
      if (f >= UP_AFTER && l < LEVELS - 1) {
        l += 1;
        f = 0;
      }
    } else {
      f = 0;
      m += 1;
      if (m >= DOWN_AFTER && l > 0) {
        l -= 1;
        m = 0;
      }
    }
    return { ...state, [skill]: { fits: f, misses: m, level: l } };
  }
  // The steps of one run, in their order. A step with `after` waits until those skills are secure.
  function planRun(state, random = Math.random) {
    return steps
      .filter((s) => (s.after ?? []).every((k) => secure(state, k)))
      .filter((s) => !secure(state, s.skill) || random() < REPEAT_SECURE)
      .map((s) => s.id);
  }
  return { SKILLS, fresh: () => ({}), level, secure, record, planRun };
}

// Small helpers for the task makers.
export const any = (list, random) => list[Math.floor(random() * list.length)];
export function shuffle(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
