/**
 * The practice app had its own learner model per child (`uebung.learner.<id>`). Its progress goes
 * into the game's model once: the views the child knows, and every skill where the practice app
 * had got further. Returns the game's learner (changed).
 */
export function takeOverPractice(learner, practice) {
  if (!practice?.skills) return learner;
  learner.views ??= {};
  for (const [skill, views] of Object.entries(practice.views ?? {})) {
    learner.views[skill] ??= {};
    for (const [view, v] of Object.entries(views)) {
      const to = (learner.views[skill][view] ??= { tasks: 0, clean: 0 });
      to.tasks += v.tasks ?? 0;
      to.clean += v.clean ?? 0;
    }
  }
  for (const [skill, st] of Object.entries(practice.skills)) {
    const own = learner.skills[skill];
    if (!own || !st) continue;
    if (st.level > own.level || (st.level === own.level && st.done && !own.done))
      learner.skills[skill] = structuredClone(st);
    else own.cleanTasks = Math.max(own.cleanTasks ?? 0, st.cleanTasks ?? 0);
  }
  return learner;
}
