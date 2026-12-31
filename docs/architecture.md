# slides&ice: Architecture

Where the code lives, how a round comes together, and checklists for adding to the game. The
rules every addition follows are in [ux-guide.md](ux-guide.md); the reasons in [concept.md](concept.md);
the full technical reference (start-up, data formats, storage, build, debugging) in [technical.md](technical.md).

## 1. Principles

- **Logic is pure:** `src/core`, `src/tasks/*/logic.js` and `src/obstacles/*/{logic,layout}.js`
  have no Phaser and no randomness except the `rng` they are given. They are unit tested.
- **Data, not code:** levels, missions, regions, skills, obstacles and lines are JSON.
- **One place per fact:** the order of skills is the skill tree (`needs` in `skills.json`,
  `checkTree`); the age sets only the size of a round (`maxByAge` in the mission template) and
  nowhere else (`checkCatalog` rejects an obstacle with `fromAge`); every close-up is listed once
  (`src/scenes/closeups.js`).
- **Offline and private:** no network calls at run time; child data stays in localStorage, through
  `src/core/storage.js` only (it notices failed writes and makes the parents' copy).
- **Free assets only** (CC0 or drawn in code), each listed in [ASSETS.md](../ASSETS.md). Code and docs in English.
- **Every task can be solved, by design** (`src/core/witness.js`, rule 31): the generator builds a
  task from a solution and plays it on the obstacle's own model first ([obstacles.md](obstacles.md), section 5).

## 2. Structure

```
index.html           the one page: landing page, parent page and the game
src/
  main.js            starts the pages, the service worker
  app.js             profiles and what is stored per child
  game.js            starts and stops the game for a profile; loads engine.js when needed
  engine.js          Phaser and every scene, in its own file so the pages show without waiting for it
  content.js         lists every task type
  core/              logic without pictures, unit tested
    catalog.js         building blocks by id: obstacles, task types, playthings; checkCatalog()
    generator.js       builds a round on the way from the signpost to the shop, from the template, learner model and catalog
    graph.js           path network: nodes, edges, locks, routes
    round.js           the one state of a round: phase, place, what is solved
    maplayout.js       where everything is on the map: places, ways, rivers, frame, camera
    learner.js         levels per skill: moving up, coming back, struggling
    skills.js          the skill tree: which skills are open, which few a round works on
    stamina.js         how big a round is
    traps.js           named wrong answers, hasty play
    witness.js         plays every task's solution before the child sees it
    help.js, piko.js   the help ladder; Piko's guess, right about half the time
    controls.js        lights and arrow while a child learns an obstacle
    stages.js          which stage plays which skill at the question gate
    takeover.js        takes the former practice app's progress into the learner model once
    practice.js        a parent's practice round: one obstacle, chosen by hand
    tips.js            the skills each obstacle trains, for the parent page's everyday tips
    director.js        plays steps strictly one after another
    i18n.js            language files and speech; voices.js picks the device voice
    amounts.js, colors.js, drop.js, tap.js, icechoice.js, backpack.js, profiles.js,
    playtime.js, progress.js, random.js, storage.js, sfx.js,
    daylight.js        the sun on the map: how much of the day's play time is used
  data/              content as data
    missions/          the mission template (regions, difficulty offsets, upper size by age)
    regions/           meadow and forest: look and fruit
    tasks/             level tables per task type
    lang/              de, en, ne: every line, written natively
    obstacles.json, playthings.json, skills.json, stages.json, colors.json
  tasks/<t>/         the math of a task type (logic.js); gate/ makes the question gate's tasks
  obstacles/<k>/     an obstacle without pictures: logic.js (what is right), layout.js (what stands where)
  machines/magic/    the colour and form machine, the minus-1 and the plus-1 machine
  playthings/slide/  the eighteen slides as shapes (pictures: view/slideart.js, view/natureslides.js)
  playground/        the games of the playground (memory, find the pair, the bubbles, the friend as player), pure
  scenes/            Phaser scenes: Map, Hud, IceCream, GoodNight, Gate, Playground and one close-up per obstacle
    CloseUp.js         base of every close-up: stage, figures, slide, help ladder, way back
    GapScene.js        base of the bridges with gaps (MachineGapScene.js adds a machine)
    closeups.js        the one list: obstacle kind -> scene key and the pictures it needs
  view/              pictures: <kind>art.js (SVG made into textures by svg.js), paint.js (the map),
                     landpaint.js (sky, hills, meadow, water), natureart.js (trees, clouds), placesart.js (villages),
                     place.js (empty places), face.js, tapbutton.js
  gate/              the question gate's questions: a stage or the sheets over the map
  stages/            the eight stages ([stages.md](stages.md)), with their own node --test tests
  sheets/            the practice sheets
  services/screen.js fullscreen, how the page runs, canvas size
  ui/                landing page, parent page, install, avatars (plain DOM, no Phaser)
  assets/kenney/     the CC0 animal heads for profile pictures
public/              manifest, service worker, icons
test/                vitest unit tests
e2e/play.mjs         runs the browser tests (Playwright with a local Chrome)
  scenarios/         the scenarios, one file per obstacle or part of the game; scenes.mjs
                     has one quick check for every close-up
  lib/               what they share: page.mjs, map.mjs (a round), closeup.mjs (one obstacle)
```

## 3. How the game is built

**From skill to automat.** The generator picks a skill the child should practise, then a task
type that trains it (`catalog.taskTypesFor`), then an obstacle of that type that fits the child's
level (`catalog.obstaclesForChild`, using the type's `fromLevel`). The task type's
`generate()` makes plain params; the close-up plays them.

**A task type** (`src/tasks/<t>/logic.js`):
`{ id, skills, obstacles, fromLevel?, eases?, guess?, generate({ difficulty, rng, region, eased, obstacle }), check? }`.
`eases: true` means it makes its own smaller numbers when `eased`; any other type is played at the
level below (`easedFor` in `generator.js`). `guess(params)` is the chance that random taps solve
the task at the first try (one door of three: 1/3); give it whenever the child picks among few
choices, so that guessing cannot move a level up (`learner.js`, `LUCK`). A task the child counts
or builds needs none.

Traps (`core/traps.js`, [learner-model.md](learner-model.md), section 5): a task type that knows typical wrong answers gives
`trapOf(params, answer)` (the name of a wrong answer, or null; `'off-by-one'` for a counting slip),
`trapsOpen(params)` (the traps a task makes possible; only where the trap's amount is at least 2
from the answer, so a one-off answer stays the slip), optionally `trapsControl(params)` (the same
task without the trap, for a trap in `NEEDS_CONTROL`) and takes `trap` in `generate` to make a task
where that trap is possible and clearly wrong. Its close-up passes the answer:
`round.mistake(answer)`, in the shape `trapOf` reads. Built so far: `complete-amount`, `take-away`,
`compare-jars`.

**A close-up** extends `CloseUp` (or `GapScene`): `create()` calls `setStage()` first and
`raiseCurtain()` last, and the scene gives `intro()`, `showSteps()`, `pikoTries()`, `rescue()`,
`holding()` (while a piece is held, the help waits) and `screenOf(what)` (where a part is on the
screen, for the browser tests). It reports a mistake with `round.mistake()` and `help.mistake()`,
activity with `help.activity()`, and the solution with `this.result = round.solve()`, then slides.

---

## 4. Checklists

### 4.1 New task type for an existing obstacle

- [ ] `src/tasks/<t>/logic.js` with `generate` (pure, only the given `rng`) and its check.
- [ ] `src/data/tasks/<t>.json`: levels 1 and up; level 1 easy enough for a first meeting.
- [ ] Listed in `src/content.js`.
- [ ] Colours that mean something come from one set of `src/data/colors.json` ([ux-guide.md](ux-guide.md), colours); `test/colors.test.js` stays green.
- [ ] Its skill exists in `src/data/skills.json` (or add one, 4.3).
- [ ] The check judges by the rule, never by comparing with a stored answer: every right answer
      counts, however many there are.
- [ ] `generate` builds the task from a solution; `test/witness.test.js` (the solution opens the
      obstacle on every level, eased or not, in every region, with digits or not and with every
      trap the type can make) stays green.
- [ ] Unit tests for `generate` and the check; `test/catalog.test.js` stays green.
- [ ] If parts of the params are only looks (where things stand, colours) and not the question,
      give `key(params)` with only what makes the question, so the next rounds ask another
      (`core/asked.js`).

### 4.2 New obstacle (automat or bridge)

- [ ] The four questions answered with the sound off: what does the child want, what is in the
      way, why does exactly this math remove it, how does the child see it worked?
- [ ] `src/data/obstacles.json`: `at`, `checks`, `reward`; `fromAge` only if it comes later than
      its skills; `sound: true` if its question is only heard.
- [ ] `src/obstacles/<k>/logic.js` and `layout.js`, pure and unit tested.
- [ ] A player in `test/obstacles.test.js` (question without sound, a wrong answer is possible and
      noticed, the right answer opens the way).
- [ ] A solution player in `src/core/witness.js`: it plays the task's solution on the model, and
      the generator shows no task it cannot solve. Its model judges by the rule, and no move uses
      up a piece a later step needs (a wrong piece always goes back). A bridge with places, the
      plugs and the jars are checked in `test/witness.test.js` for every order of right moves, and
      a choice for opening on every card the rule calls right; add a new one of these kinds there.
- [ ] Empty places drawn with `src/view/place.js`, and its question screenshot looked at over
      meadow and water before the PR ([ux-guide.md](ux-guide.md), colours).
- [ ] `src/view/<k>art.js` (textures) and `src/scenes/<K>Scene.js` (extends `CloseUp` or `GapScene`).
- [ ] One line in `src/obstacles/work.js`: the part of the stage the child plays in, which is all a
      screen held upright shows (`test/view.test.js` asks for it). Look at the highest level at 390 x 844.
- [ ] One line in `src/scenes/closeups.js` and the class in `SCENES` in `src/game.js`.
- [ ] Its scene in `CLOSE_UPS` and its player in `playOnTheWay` (`e2e/lib/map.mjs`), which also
      gives it a scene check (`e2e/scenarios/scenes.mjs`). An obstacle with things to move also gives
      `tapSpots(thing)`, so that a tap is enough, and joins `MOVES` in `e2e/scenarios/taps.mjs`.
- [ ] A browser scenario in `e2e/scenarios/<k>.mjs` that plays it wrong, then right, listed in
      `scenarios` in `e2e/play.mjs` with its time in `SECONDS`.
- [ ] A section in [obstacles.md](obstacles.md): what happens, skill, levels, help, code.
- [ ] For the parent page: its name `parent.practice.kind.<k>`, what the child does there
      `parent.tips.what.<k>` and a tip for everyday life `parent.tips.tip.<k>`, in every language
      file (`test/tips.test.js`).

### 4.2a The magic machine at another obstacle

- [ ] A colour the machine makes is from the task's colour set and differs from every stone's
      colour ([ux-guide.md](ux-guide.md), colours).
- [ ] The obstacle's pieces have features the machine can change (`color`, `shape`, ...), and its
      task type's `check` reads the piece as it is now (the machine changes pieces in place).
- [ ] The task type gets `withMachine(params, { level, rng, kind })`: take one or two pieces away, put
      raw pieces that differ only in what the rules change; give
      `params.machine = { kind, level, rules, tester }`. Unit test: without the machine the obstacle
      cannot be finished, with it it can, nothing can be lost, and random play followed by the
      help always ends (`test/magic.test.js`, `test/minus.test.js`). A rule that counts (`add`,
      `partner`) changes a piece once only (`feed`); make sure a raw piece cannot take another
      place's piece (see `order-size.withMachine`).
- [ ] `"machine": "<kind>"` on the obstacle in `src/data/obstacles.json`; a new kind also gets an
      entry in `kinds` of `src/data/tasks/magic.json` (levels, `fromAge`, its rule) and a name
      `parent.practice.machine.<kind>.<level>` in every language file.
- [ ] The close-up leaves room for `magicLayout({ x })`. A bridge with empty places extends
      `MachineGapScene` (as `StonesScene` and `StairsScene` do) and gives `magicAt`,
      `machinePieces`, `testerKey`, `testerScale`, `outSeat`; another close-up plays pieces
      through `machineRun` (`scenes/magicrig.js`) as `LiftScene` does.
- [ ] Machines to come, already understood by `transform`: a partner rule (`{ partner: 5 }`,
      friends of five or ten) and `{ add: 10 }` (10 + X).

### 4.3 New skill

- [ ] `src/data/skills.json`: `maxLevel`, `nameKey`, `needs` (where it hangs in the tree: the skills
      before it, each with level 2, or 3 for a harder skill). No age. `test/skills.test.js` checks the tree.
- [ ] `parent.skill.<id>` in every language file.
- [ ] A row in [skills.md](skills.md).

### 4.4 New language

- [ ] `src/data/lang/<code>.json` with every key of `de.json`, written natively, one sentence per
      spoken line; listed in `src/data/lang/index.js`.
- [ ] A voice for it on the target devices (`meta.voice`).

## 5. Tests

Rules are tested on what the game does, not on how the code is written.

- `npm test`: the unit tests (`test/`, vitest) and the stages' tests (`src/stages/test/`, node --test).
- Every obstacle gets the same three checks (`test/obstacles.test.js`): the question shows without
  sound, a wrong answer is possible and noticed at once, the right answer opens the way.
- `test/round.test.js` plays every generated round to the end, over the short ways and the detours;
  `test/witness.test.js` plays every task's solution on every level.
- `npm run test:e2e` (after `npm run build`): the browser tests (`e2e/play.mjs` runs
  the scenarios in `e2e/scenarios/`) start the game
  from a child's picture, play every obstacle wrong and then right, go home and start again, turn
  a phone upright and back mid-game, play every close-up on an upright phone, and try the game from the parent area. Chrome is taken from
  `CHROME_PATH` or the usual install paths.
