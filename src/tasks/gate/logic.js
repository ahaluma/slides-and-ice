import { questionGuess } from '../../core/stages.js';

/**
 * The question gate (Fragetor, src/scenes/GateScene.js): a village door that asks one main question
 * about one skill, and opens when it is answered. Where the question has two steps (how many lie on
 * the plate, then how many more fit), the first is only the set-up and does not count.
 * The questions are the stations' own (a stage of src/stages/ where one plays the skill, else
 * the sheets of src/sheets/), so the gate needs nothing new to draw for a skill: it replaced the
 * automats a child of six could not read by looking (docs/obstacles.md, 2.14).
 *
 * One task type per skill (`gate.<skill>`), all played on the gate.
 *
 * params: { skill, level, questions }
 *   level:     the level the questions are asked at (the task's difficulty, one lower when eased)
 *   questions: how many: always 1, the main question
 *
 * The question has one try. When it is missed the stage shows it right, and the gate asks it once
 * more from the same angle; after that the door opens in any case (a gate is on the
 * way home and must never close it for good). The gate's one result counts in the learner model.
 */

/**
 * The stations' own skills (skills.json, `practice`: weight, capacity, solids, money, the clock, the
 * difference, estimating, copying and moving a pattern, first and then). No automat plays them, so
 * the gate asks them on their stages; that way they come on the way like any other skill.
 */
export const PRACTICE_SKILLS = [
  'weight',
  'capacity',
  'solids',
  'money',
  'clock',
  'difference',
  'estimate',
  'pattern-copy',
  'pattern-transfer',
  'first-then',
];

export const GATE_SKILLS = [
  'one-to-one',
  'take-away',
  'one-more',
  'share',
  'conserve',
  'double',
  'match-sets',
  'pattern-error',
  ...PRACTICE_SKILLS,
];

/** How many questions a gate asks: always one main question. */
export const questionsFor = () => 1;

export function gateTask(skill) {
  return {
    id: `gate.${skill}`,
    skills: [skill],
    obstacles: ['gate'],
    eases: true,
    generate({ difficulty, eased = false }) {
      const level = Math.max(1, difficulty - (eased && difficulty > 1 ? 1 : 0));
      return { skill, level, questions: questionsFor({ difficulty, eased }) };
    },
    /** Guessing the question right: its chance (one question, so not multiplied). */
    guess: (params) =>
      Array.from({ length: params.questions }, (_, i) => questionGuess(skill, params.level, i)).reduce(
        (a, b) => a * b,
        1,
      ),
  };
}

export const gateTasks = GATE_SKILLS.map(gateTask);
