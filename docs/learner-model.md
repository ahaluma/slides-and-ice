# slides&ice: Learner Model

How the game measures what a child can do, and how that decides the next round. Everything here is
measured in play; **the age plays no part in which skill or level comes**, it only sets how big a
round may get. The reasons are in [concept.md](concept.md); the skills themselves are in
[skills.md](skills.md).

| What | Code | Stored per child as |
| --- | --- | --- |
| Levels per skill, history, reviews, easing | `src/core/learner.js` | `learner.<profile id>` |
| The skill tree, the skills a round works on | `src/core/skills.js` | (from the levels) |
| Traps: named wrong answers | `src/core/traps.js` | on each skill in the learner |
| Size of a round | `src/core/stamina.js` | `stamina` in the learner |
| Controls the child masters | `src/core/controls.js` | `controls.<profile id>` |
| What a stage keeps (pace, runs) | `src/stages/src/practice/plan.js` | `stages.<profile id>` |
| Building a round from all of it | `src/core/generator.js` | – |

All of it stays on the device (localStorage, only through `src/core/storage.js`). The parents can
save a copy as a file and load it back (parent page, "Save progress").

## 1. One task, one result

Every task the child finishes is recorded at once (`recordTask`), also in a round that is stopped
early. A result says:

- `solved`, `maxHelp` (the highest help step used: 0 none, then hand, Piko's try, emergency
  solution, detour) and `mistakes`.
- `guess`: the chance that random taps solve the task at the first try (one door of three: 1/3),
  from the task type. None where the child counts or builds.
- `seconds` (from the close-up to the end) and `ms` (from the moment the child *can* answer to the
  first answer; time while Piko helps or the pieces rest does not count).
- `traps` and `open`: the named wrong answers in this task, and the ones it made possible (section 5).
- `fastWrong` and `early`: wrong answers faster than 1.5 s, and taps while the question still played.
- `learning`: one of the first two tasks (`NEW_KIND`) on a kind of obstacle.

**A task is clean** when it was solved at the first try with no help beyond Piko's hand
(`isClean`). **A pause is thinking time:** Piko's hand after a pause shows only *where*, never
which piece or how many, so a task with the hand and no mistake is still clean. Time is never a
mistake, and a slow answer counts the same as a fast one.

The history keeps the last 300 tasks (`HISTORY_MAX`).

## 2. Levels per skill

Each skill has its own level, from 1 to its `maxLevel` (`src/data/skills.json`). The numbers of
each level are in the task type's level table (`src/data/tasks/<type>.json`).

- **Learned** (`MASTERY`): 3 of the last 4 tasks at that level were clean, on at least 2 different
  days. Then the next level comes.
- **Not by luck** (`LUCK`, `GUESS`): a task with few choices can come out clean by guessing. The
  clean tasks that move a level up must be unlikely to come from guessing alone, at most 1 in 16;
  with two choices that takes 4 clean of 4. And because a child who guesses long enough has four
  lucky tasks in a row some day, the last 12 guessable tasks of the level must show clearly more
  clean ones than guessing gives (two standard deviations). A child who knows it is not slowed.
- **Reviews** (`REVIEW_DAYS`): a learned level comes back after 2, 5 and 10 days, on the easy
  detour. When it no longer works, it is practised more often again.
- **Eased** (`EASE_AFTER`, `EASE_AFTER_STRUGGLES`): after 2 failed tasks (emergency solution or
  detour), or after 3 tasks in a row that were solved only with trouble (Piko's try, or two
  mistakes or more; `struggles`, reset by a clean task), the skill comes with smaller numbers at
  the same level (task types with `eases: true`) or at the level below.
  A clean eased task does not move the child up and does not push a clean task out of the last four.
- **Down** (`DROP_AFTER`): after 4 failed tasks the level goes down.
- **A new kind of obstacle is learned first** (`NEW_KIND`): the first two tasks a child plays on a
  kind of obstacle teach how it is played. A clean one counts as always; one that went wrong
  counts for nothing: not against the level, not for smaller numbers, not for the size of a round.
- **A stretch task may fail:** the task on the short route of a choice is a little harder than
  the child's level; failing it costs no level.

## 3. The skill tree

Every skill hangs under one root, `sort` (`src/core/skills.js`, `needs` in `skills.json`). A new
child has only the root open, at level 1.

- A skill opens once the child has shown every skill before it: level 2, or three clean tasks of
  it (also on one day). The harder skills wait until the skill before is at level 3.
- A skill the child has played stays open, so nothing disappears again.
- A skill only heard names a stand-in that is seen (`numerals` → `numeral-set`, `"quiet"` in
  `skills.json`): on a device without a voice, the skills after it (money, the clock) open with the
  stand-in's level instead.
- A round works on only a few open skills at once (`FOCUS` = 3, `focusSkills`: the ones with the
  fewest tasks so far), so each is measured soon. The villages and the bridges each have their own
  focus, from the skills each can bring: a skill with only bridges never takes a village's place.
- The magic machine's skill, `transform`, is a tool and not part of the tree: it comes only with an
  obstacle the child has already learned without it.
- The practice skills (`"practice": true`: weight, capacity, solids, money, the clock, the
  difference, estimating, copying and moving a pattern, first and then) have no automat; they hang
  in the tree like the others, and the question gate asks them on a stage.

## 4. Building a round

The generator (`src/core/generator.js`) builds a new path network for every round from the
learner model:

1. It picks a skill the child should practise: a focus skill, a review that is due, a trap that is
   active (section 5).
2. It picks a task type that trains it (`catalog.taskTypesFor`), then an obstacle of that type that
   fits the child's level (`catalog.obstaclesForChild`, the type's `fromLevel`).
3. The task type's `generate()` makes the task from a solution, and the solution is played on the
   obstacle's own model before the child sees it (`src/core/witness.js`, rule 31 in
   [ux-guide.md](ux-guide.md)).

A **choice** splits the way only where one task stretches the child (a little harder, a skill it
has not met yet, or a bridge): the **short route** leads over the stretch, the **detour** round it
over two easy villages, preferably with skills the child knows. Every other task on the way has no
way around and is at the child's level; the first or the last village brings back one learned
level that is due (further ones wait on the detour). The way shows an automat at most once while
another open skill at the child's level can bring a new one.

**Bridges at the child's level.** A third of the skill tree is played only on bridges, so a round
does not leave them to the stretch, which the child may walk round. From three tasks on (not in the
first rounds), a round whose stretch is not a bridge lays one bridge on the way at the child's
level, with no way round, like a village, while a bridge skill is in focus or due again. A learned
level of a skill that only bridges bring comes back on that bridge; the stretch is a village then.
Next to the stretch, a small plaza on the bank is where the detour leaves or joins, so the detour
leads round the stretch only.

**Not the same again.** The learner keeps the last six questions of every task type
(`learner.asked`, `src/core/asked.js`). A new task is made so that it is none of them, and none that
this round asks already; where a level has only a few questions (the ball door at level 1 knows
three), they come like cards from a deck: each once before any comes back, never the same twice in
a row. The sheets of the question gate and the stations, and the cookie tray, do the same. This
never changes the skill or the level. And where a skill can be played on more than one automat
or task type, the ones the last ten tasks showed least come first, so the same three focus skills
look different from round to round.

### Size of a round (`src/core/stamina.js`)

The size is the number of tasks on the way home: 2 in the smallest round, 7 in the largest. Every
village is closed. Every child starts with 2, and the first two rounds are always 2. From 3 on a
round may hold a stretch with its detour.

- Each round leaves a sign. **Tired:** the second half had more trouble than the first, or took more
  than twice as long per task, or the child left before arriving home after playing a task of it.
  **Hard:** not tired, but a third of the tasks or more (at least two) had trouble, so the round
  was too much from start to end, as for a child who struggles evenly and never looks tired.
  **Good:** no task with trouble. A task has trouble when it was not solved, needed Piko's try or
  more, had two mistakes or more, or was played hastily.
- Time is measured against the child's own usual time on that kind of obstacle (a ball bridge takes
  several times as long as a locker wall); a kind played less than twice before is left out.
- The size looks at the last three rounds at this size: it **grows** by one after a good round when
  none of them was tired or hard, and **shrinks** by one when two of them were tired or hard, never
  below 2.
- The age sets only the upper limit (`maxByAge` in `src/data/missions/piko-lost.json`: 4 years
  five tasks, 5 years six, 6 years seven). How the way is built at each size is in
  [concept.md](concept.md), section 5.

## 5. Traps: learning from the wrong answer (`src/core/traps.js`)

Most wrong answers of children aged 4 to 6 are not random: the child gives the total instead of the
missing part, trusts the longer row. A task type that knows such a wrong answer names it
(`trapOf(params, answer)`) and says which ones a task makes possible (`trapsOpen(params)`). Built for
the automatic door (`complete-amount`, and the slip for `match-amount` and `match-numeral`) and the
jar automat (`compare-jars`). The question gate names no traps: its stage shows the right answer itself.

- **One slip is not a trap:** a trap is *active* only after it showed in 2 different tasks
  (`TRAP_SEEN`), not in the first tasks on an automat.
- **Off by one is never a trap** (`SLIP`): it is the common counting slip. It is saved for the
  parents' page, never chosen as a focus. A trap is only possible in a task when its amount is at
  least 2 from the answer.
- **A fast wrong answer does not count** (`FAST_MS` = 1.5 s): a quick tap or a guess says nothing
  about the idea behind it.
- **Some traps need a control** (`NEEDS_CONTROL`): with two jars every wrong pour puts the wider
  row into the large jar, so `longer-row` is active only when the same task without the wide row
  was right.
- **At most one trap task per round**, at the child's level or easier, and none after hasty play.
  It does not change the rules for levels; it only chooses which task comes at that level.
- **A trap ends:** after 2 clean tasks with it open it is *gone* (`TRAP_CLEAN`), and checked once
  more after 5 days (`TRAP_CHECK_DAYS`). After 4 tasks in a row in which it could not happen
  (`TRAP_CLOSED`) an active trap waits again.

**Hasty play** (`HASTY`, `hastyNow`): 3 or more taps while the question still plays, or 2 or more
fast wrong answers, mark a task as hasty. Hasty tasks count as trouble for the round size, and
after hasty play no trap task comes. The game never labels a child; it reacts only to the last few
tasks.

## 6. Controls the child masters (`src/core/controls.js`)

While a child learns how an obstacle is played, its parts light up at the start and an arrow
stays where the next thing goes. After one play of that kind solved with the child's own hands (at
most Piko's hand showed the steps, `MASTERED`), the lights and the arrow stay away. Help after a
pause or a mistake brings the arrow back.

## 7. The question gate and the stages

An answer at the question gate counts like any other task, for the skill it asks
(`stageResult` in `src/core/stages.js`):

- A first answer that fits is clean. Right after the hint it is solved with help (one mistake,
  help level 1); wrong after the hint too, it is not solved.
- `guess` is the chance of that question (`questionGuess`, `STEP_GUESS`): one in two for yes or no,
  about one in three for a choice among a few things, less for a number or an order.
- The gate's answers count once, as the gate's result (`round.solve`), not each on its own.

A stage also keeps what it measures about the child for itself (its pace, its runs) as
`stages.<profile id>`, which goes into the parents' backup with everything else.

## 8. For the parents

The parent page shows per child the level of every skill and how the child answers
(`answerReport` in `src/core/traps.js`): the traps per skill, whether play was often hasty this
week, and the skills the child is clearly faster at. Never a score, never per task.

Progress from the former practice app (`uebung.learner.<profile id>`) is taken into the learner
model once when the child plays (`takeOverPractice` in `src/core/takeover.js`) and then removed.
