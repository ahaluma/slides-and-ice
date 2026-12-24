# slides&ice: Technical Reference

The complete technical description of the game: the stack, how the page starts, how a round is
built and played, the data that is stored, the build, the offline support, and the tests. It is
the reference for anyone who changes the code.

The other documents cover the *why* and the *what*; this one covers the *how*, and links to them
instead of repeating them:

| Question | Document |
| --- | --- |
| Why is the game built this way? | [concept.md](concept.md) |
| How must it look, sound and react? | [ux-guide.md](ux-guide.md) |
| How is a child's level measured? | [learner-model.md](learner-model.md) |
| What does each obstacle do? | [obstacles.md](obstacles.md) |
| Which skills exist, and in which order? | [skills.md](skills.md) |
| What do the stages and sheets of the question gate do? | [stages.md](stages.md) |
| Where does the code live, and what is the checklist for adding something? | [architecture.md](architecture.md) |

If this document disagrees with the code, the code wins: fix the document in the same pull request.

---

## Contents

1. [Stack and requirements](#1-stack-and-requirements)
2. [Layers](#2-layers)
3. [Start-up: from page load to the first tap](#3-start-up-from-page-load-to-the-first-tap)
4. [The content: catalog, task types, data files](#4-the-content-catalog-task-types-data-files)
5. [Building a round: the generator](#5-building-a-round-the-generator)
6. [The mission format](#6-the-mission-format)
7. [Playing a round: `Round`, the graph, the director](#7-playing-a-round-round-the-graph-the-director)
8. [Scenes](#8-scenes)
9. [Help, traps and the learner model at run time](#9-help-traps-and-the-learner-model-at-run-time)
10. [The question gate's questions: stages and sheets](#10-the-question-gates-questions-stages-and-sheets)
11. [The playground](#11-the-playground)
12. [Pictures and sound](#12-pictures-and-sound)
13. [Language and speech](#13-language-and-speech)
14. [Screen, fullscreen and orientation](#14-screen-fullscreen-and-orientation)
15. [Storage: what is kept, and where](#15-storage-what-is-kept-and-where)
16. [Pages: landing page and parent page](#16-pages-landing-page-and-parent-page)
17. [Build, offline support and deployment](#17-build-offline-support-and-deployment)
18. [Tests](#18-tests)
19. [Debugging hooks](#19-debugging-hooks)
20. [Tuning constants](#20-tuning-constants)
21. [Troubleshooting](#21-troubleshooting)

---

## 1. Stack and requirements

| Part | What | Version (package.json) |
| --- | --- | --- |
| Game engine | [Phaser](https://phaser.io) | `~4.3.0` |
| Build and dev server | Vite | `^8.4.4` |
| Unit tests | Vitest | `^5.1.2` |
| Stage tests | Node's own test runner (`node --test`) | Node 22 in CI |
| Browser tests | `playwright-core` driving a local Chrome or Chromium | `^1.66.0` |
| Language | Plain JavaScript, ES modules (`"type": "module"`) | no TypeScript, no framework |

There is no server, no account, no database and no network call at run time. The build is a
folder of static files (`dist/`) served by GitHub Pages and by Cloudflare Workers (section 17.3). Everything a child does stays in the
browser's `localStorage`.

**Target devices:** phones and tablets in landscape (Android Chrome, iPhone and iPad Safari), and
desktop browsers. The game canvas is at least 1280 x 720 world pixels and expands to fill wider or
taller screens (section 14).

**Commands:**

```sh
npm install          # or npm ci
npm run dev          # Vite dev server with hot reload (no service worker in dev)
npm test             # vitest run (test/), then npm run test:stages (src/stages/test/)
npm run lint         # ESLint (mistakes) and Prettier --check (formatting); CI runs it on every PR
npm run format       # Prettier --write, then eslint --fix
npm run build        # static build in dist/
npm run preview      # serves dist/ locally
npm run test:e2e     # plays the built game in headless Chrome (needs npm run build first)
npm run simulate     # simulated children play many rounds; prints a report (section 20.1)
```

**Lint and format:** ESLint (`eslint.config.js`) looks for mistakes such as unknown or unused
names; Prettier (`.prettierrc.json`: single quotes, 120 columns) formats the JS and JSON. The docs,
CSS and HTML are left as written (`.prettierignore`), because some tests check the exact text of the
CSS and HTML. The one commit that formatted everything is listed in `.git-blame-ignore-revs`, so
`git blame` skips it (GitHub does this on its own; locally run
`git config blame.ignoreRevsFile .git-blame-ignore-revs` once).

---

## 2. Layers

The code is split by what it may depend on. Each layer only imports from the layers below it.

```
 pages (DOM)          src/main.js, src/ui/*            landing page, parent page, install
        │
 game shell           src/game.js, src/app.js          starts/stops a game, holds the child's state
        │
 engine (Phaser)      src/engine.js, src/scenes/*      the canvas, every scene
        │             src/view/*                       SVG pictures made into textures
        │
 gate questions (DOM) src/gate/*, src/stages/*,        the question gate's questions, over the canvas
        │             src/sheets/*
        │
 pure logic           src/core/*, src/tasks/*,         rules, generation, learner model;
                      src/obstacles/*, src/machines/*, no Phaser, no DOM, randomness only
                      src/playground/*, src/playthings/* through a given rng
        │
 data                 src/data/**/*.json               levels, skills, obstacles, lines
```

The rules that hold everywhere (from [architecture.md](architecture.md), section 1):

- **Logic is pure.** Everything under `src/core`, `src/tasks`, `src/obstacles`, `src/machines`
  and `src/playground` runs in Node without a browser. Randomness comes only from the `rng` that
  is passed in (`src/core/random.js`), so every round can be rebuilt from its seed.
- **Data, not code.** Levels, skills, obstacles, regions, the mission template and every spoken
  line are JSON.
- **One place per fact.** The skill order is in `skills.json` (`needs`); the age sets only the
  size of a round (`maxByAge`); every close-up is listed once (`src/scenes/closeups.js`).
- **Storage goes through `src/core/storage.js` only.**

---

## 3. Start-up: from page load to the first tap

### 3.1 The page

`index.html` is the only page. It holds three containers and the "turn your phone" picture:

| Element | Shown when |
| --- | --- |
| `#landing` | the landing page (any address other than `#eltern`) |
| `#parents` | the parent page (`#eltern`) |
| `#game` | while a game runs; Phaser puts its canvas here |
| `#rotate` | in a game on a device held upright where landscape cannot be locked |

The `<body>` carries one of two classes: `mode-page` (a page shows) or `mode-game` (the game
runs). Much of the code checks this class instead of keeping its own flag.

### 3.2 `src/main.js`

1. Sets the page language from the browser (`useUiLanguage`, `src/ui/language.js`).
2. Puts the meadow of the map behind both pages (`meadowHtml`, `src/ui/scenery.js`).
3. Routes by `location.hash` (`route()`, also on every `hashchange`):
   - `#eltern` renders the parent page.
   - anything else locks the parent page again and renders the landing page.
   Routing is skipped while `mode-game` is set.
4. Starts the screen service (`startScreen`, section 14).
5. After the `load` event, preloads the engine in the background (`preloadGame()`), so a tap
   seldom waits for Phaser.
6. In a production build, registers the service worker (section 17.2).

### 3.3 `src/game.js`: starting and stopping a game

`startGame(profile, { guest, practice, onExit })` must be called from a tap handler, because
browsers allow sound, speech and fullscreen only from a user gesture. It does, in this order and
before anything waits:

1. `unlockAudio()` (`src/core/sfx.js`) resumes the Web Audio context, and `unlockSpeech()`
   (`src/core/i18n.js`) says an empty line: an iPhone stays silent until a tap itself has spoken.
2. `useLanguage(...)`: the child's language, or the page language for a guest.
3. `enterGame()` (`src/services/screen.js`): fullscreen and landscape where possible.
4. `app.useProfile(profile, { guest, practice })` loads the child's state (section 15).
5. Switches `<body>` to `mode-game` and shows `#game`.
6. Makes the two faces (the child's profile picture and the friend's animal) into data URLs
   (`src/view/face.js`), waits for them and for `engine.js`, then calls `launch(faces)`.

If the engine cannot be loaded (offline before the first visit was cached), `app.onExit()` is
called and the child is back on the page they came from, instead of an empty screen.

`stopGame()` (called through `app.onExit`) closes the question gate's questions, clears the director, stops speech,
returns to the page language, stops every Phaser scene (`stopScenes()`), hides `#game`, switches
back to `mode-page` and leaves fullscreen. It then fires the window event `slides-and-ice:exit`.

There is exactly one `Director` for the whole game, exported from `game.js` as `director`
(section 7.3).

### 3.4 `src/engine.js`: Phaser

`engine.js` is loaded with a dynamic `import()` so that Vite puts Phaser and all scenes in their
own chunk. `launch(faces)`:

- On the first call it creates the `Phaser.Game`:
  - `width: 1280, height: 720`, `scale.mode: EXPAND`, `autoCenter: CENTER_BOTH`
  - `input.activePointers: 3`
  - `fps: { min: 1, smoothStep: false }`: on a slow device time must follow the real clock, or
    the director's step limits would fire (see the comment in the file)
  - the `HudScene` is active from the start
  - on `ready`, it turns the faces and the shared pictures into textures, adds every close-up
    scene from `CLOSE_UPS`, plus `IceCream`, `GoodNight`, `Playground`, and starts `Map`.
- On later calls (the next child, the same page visit) it replaces the face textures and starts
  `Map` and `Hud` again.
- It sets `globalThis.__slidesAndIce = { game, app, director }` for the browser tests (section 19).
- It connects the screen service: a pause (the turn picture, a hidden page) pauses both the
  director and the Phaser game; `fit()` resizes the canvas when it was measured as 0 x 0 while
  hidden.

A start-up check throws if `CLOSE_UPS` names a scene key that has no class in `SCENES`.

---

## 4. The content: catalog, task types, data files

### 4.1 `src/content.js`

The one list of everything the game is made of: the skills, the mission template, the regions,
and the catalog with every task type. `app` spreads `content` into itself, so `app.catalog`,
`app.skills`, `app.template` and `app.regions` are the same objects everywhere.

### 4.2 The catalog (`src/core/catalog.js`)

`createCatalog({ obstacles, taskTypes, playthings })` returns:

| Member | Returns |
| --- | --- |
| `obstacles`, `playthings` | the data as given |
| `taskType(id)` | the task type, or throws `Unknown task type` |
| `taskTypes()` | all task types |
| `taskTypesFor(skill, at)` | task types that train `skill` and have an obstacle standing `at` (`'node'` or `'bridge'`) |
| `obstaclesFor(type, at)` | the obstacles of the catalog a task type can be played on |
| `obstaclesForChild(type, at, { difficulty })` | those whose `fromLevel` is reached; never empty if the type has any obstacle there |
| `quiet()` | the same catalog without obstacles marked `sound: true`, for a device that cannot speak |

`checkCatalog(catalog, skills)` returns a list of problems (task type registered twice, unknown
skill, no obstacle, an obstacle with `fromAge`, an unknown `checks` value, an obstacle no task
type plays on, ...). It runs in `test/catalog.test.js`, not at run time.

A task type whose obstacle is not in `obstacles.json` is never chosen, so the math of an obstacle
that is not built yet can be written and tested first.

### 4.3 The task type interface (`src/tasks/<t>/logic.js`)

```js
{
  id: 'complete-amount',          // unique; also the name of src/data/tasks/<id>.json
  skills: ['complete'],           // the skills it trains (keys of skills.json)
  obstacles: ['door'],            // the obstacle kinds it can be played on
  fromLevel: { funnels: 2 },      // optional: an obstacle comes into play from this level
  eases: true,                    // optional: makes its own smaller numbers when `eased`
  generate({ difficulty, rng, region, eased, obstacle, digits, trap }) { return params; },
  check(params, ...) { ... },     // optional: judges an answer by the rule
  guess(params) { return 1 / 3; },// optional: the chance that random taps solve it clean
  trapOf(params, answer),         // optional: the name of a typical wrong answer, or null
  trapsOpen(params),              // optional: the traps this task makes possible
  trapsControl(params),           // optional: the traps this task is the control for
  withMachine(params, { level, rng, kind }), // optional: the task with a magic machine
  key(params),                    // optional: what makes two tasks the same question (default: all params)
}
```

- `generate` must be pure and use only `rng`. It returns plain, serialisable `params`; the
  close-up reads them.
- A type without `eases` is played at the level below when the child struggles
  (`easedFor` in `generator.js`).
- `guess` is required whenever the child picks among few choices, so guessing cannot move a
  level up (`LUCK` in `learner.js`).
- `digits` says whether the child has shown the numeral set (`hasReached(learner,
  'numeral-set', SHOWN)`); a type may show a picture beside a digit when it is false.
- The question gate registers one type per gate skill (`gate.<skill>`, `src/tasks/gate/logic.js`).

The obstacle-side model of a task lives in `src/obstacles/<kind>/logic.js` (what is right) and
`layout.js` (what stands where). Both are pure. `src/obstacles/slots.js` is the shared model for
bridges with places to fill (`createSlots`, `place`, `fitting`, `pikoPicks`, `rescuePick`).
`src/obstacles/stage.js` holds the close-up stage size: `{ width: 1280, height: 720, ground: 645 }`.

### 4.4 Data files (`src/data/`)

| File | Shape | Read by |
| --- | --- | --- |
| `skills.json` | `{ [skillId]: { maxLevel, nameKey, needs: { [skillId]: level }, tool?, practice? } }` | `core/skills.js`, `core/learner.js`, generator |
| `obstacles.json` | `{ [kind]: { at: 'node'\|'bridge', checks: 'button'\|'piece'\|'live', reward, sound?, machine? } }` | catalog |
| `playthings.json` | `{ slide: { kinds: [...] } }` | catalog, generator (which slide stands behind an obstacle) |
| `missions/piko-lost.json` | the mission template: `regions`, `difficulty` offsets (`village`, `stretch`, `easy`), `maxByAge`, `choiceFrom` | generator, stamina |
| `regions/<id>.json` | ground, path and water colours, decorations, the fruit `source` | generator, map |
| `tasks/<type>.json` | `{ levels: { "1": {...}, "2": {...} } }`: the numbers of each level | the task type's `generate` |
| `stages.json` | which skill a stage plays and what each level asks there | `core/stages.js` |
| `colors.json` | the colours that mean something, the allowed sets, the minimum contrast | `core/colors.js` |
| `lang/<code>.json` | every line of one language, plus `meta: { voice, name, digits }` | `core/i18n.js` |

`checks` says when an obstacle looks at the answer: `button` (the child says it is done),
`piece` (every piece as it is put in), `live` (all the time, like the seesaw).
`machine` names the kind of magic machine the obstacle can take (`magic`, `minus`, `plus`).

---

## 5. Building a round: the generator

`generateMission(...)` in `src/core/generator.js` turns the template, the learner model and the
catalog into a **mission**: plain data that describes one round. It is called once per round by
`app.newMission(seed)`.

```js
generateMission({ template, regions, learner, catalog, skills, seed, age, day, sound, focus })
```

| Argument | Meaning |
| --- | --- |
| `seed` | a 31-bit integer; the same seed and the same learner give the same mission |
| `age` | 4 to 6, or `undefined` for a guest; caps the size only |
| `day` | `dayNumber()` (a whole number per local day); decides which reviews are due |
| `sound` | `canSpeak()`; when false the catalog is `quiet()` |
| `focus` | how many skills a round works on (`FOCUS = 3`); the browser tests set `Infinity` |

### 5.1 The way

Every round is played on one way (`WAY` in `generator.js`). Coordinates are grid units; the map
multiplies them by `UNIT = 170` world pixels (`core/maplayout.js`).

```
                     d1 ────── d2                 (detour: only round a stretch, on one side)
                    /            \
 start ── v1 ── v2 ─── stretch ─── v4 ── fork ── v5 ── goal (ice-cream shop)
                                          │
                                      playground   (on the other side than the detour)
```

- The way holds `size` tasks, 2 (`WAY_MIN`) to 7 (`WAY_MAX`); every village holds one.
- The fork (a `junction`) stands after the second last task and before the last village; the
  playground hangs off it.
- From three tasks on, and not in the first rounds, one task that is neither the first nor the
  last may be the **stretch**: a village with `role: 'stretch'`, or a bridge (then the way between
  its two neighbours is the bridge and no village stands there). Only then two easy villages form
  the **detour** from the place before the stretch to the place after it.
- In a round whose stretch is not a bridge (from three tasks on, not in the first rounds), one task
  that is neither the first nor the last nor the stretch is a **bridge at the child's level**
  (`role: 'village'`, no way round it), while the bridges have a focus skill or a bridge-only
  skill has a due review (`bridgeReview`, which this bridge then carries). A round has at most one
  bridge. Right before or after the stretch a `crossing` (a plaza on the bank) stands between the
  bridge and the stretch: the detour leaves or joins there.
- Villages are `WAY.step` apart, a bridge is `WAY.bridge` long, the detour lies `WAY.detour` off
  the way. Each round picks the detour's side and moves the places a little.

### 5.2 Steps of `build()`

1. **Size.** `planSize` = `roundSize(template, learner, age)` within `WAY_MIN` and `WAY_MAX`. The
   first rounds (`missionsCompleted < choiceFrom`) are `WAY_MIN`: two villages, no stretch.
2. **Open and focus skills.** `openSkills` (skills whose `needs` the child has reached) and
   `focusSkills` for villages and bridges separately.
3. **Due reviews.** One due level comes back in the first or the last village; one of a skill that
   only bridges bring comes back on the bridge at the child's level; more wait on the detours.
4. **Trap plan.** At most one village per round is made for the child's most-seen active trap,
   unless the child plays hastily (`hastyNow`).
5. **Places.** The villages are made in walking order, each with its obstacle (`village`): role
   `village` on the way, `stretch` for the one stretch, `easy` for the detour's two.
6. **Ways.** Consecutive places of the way become edges; the stretch's way is a `bridge` edge when
   the stretch is a bridge. An edge `requires` the tasks of the villages at both ends; a bridge
   edge also requires its own task. The fork gets its way to the playground.
7. **Choice.** At most one record: the way over the stretch (`short`) and the detour's nodes and
   tasks. A round without a stretch has no `choices`.
8. **Size check.** `mission.size = minTasks(mission)`: the least number of tasks from start to goal.

Choosing an obstacle for a place (`record`) goes **skill → task type → obstacle kind**:
the task type is picked among those that bring a kind least shown in this round (and, on the
short way, a kind not yet on the short way); the kind comes from `obstaclesForChild`. Where that
still leaves a choice, the task type and the kind that the last `LATELY` (10) tasks on the way
played least come first (`latelyPlayed`): variety between rounds, which only breaks ties and never
changes which skill or level comes. The task is made by `solvableTask` (section 5.4) with the keys
of the questions of its task type asked lately (`learner.asked`, section 5.6) and those this round
already asks, so it is none of them where the level has another; it gets its `key` and an id `t-<placeId>` (`t-<placeId>-2` for a second
task in the same village; `t-<edgeId>` for a bridge).

### 5.3 Validation

`validateMission(m)` returns a list of problems. `generateMission` tries up to 60 times until the
list is empty, then falls back to the smallest round. It checks:

- for each choice: the short way has fewer places, is shorter, costs fewer tasks, its task is not
  below the child's level, and no detour task is above it;
- no way round the short task is as cheap as the short way;
- `minTasks(m) === m.size`;
- places are at least 1.3 units apart, paths do not cross, no place sits on a path it does not
  belong to, and no path or place lies in a bridge's river (`RIVER = { half: 1.7, width: 0.75 }`).

### 5.4 Every task can be solved (`src/core/witness.js`)

`solvableTask(kind, type, args, { machine, tries = 20 })` calls `type.generate`, then plays the
generator's own solution (the *witness*) on the obstacle's model, the same code that judges the
child. Only a task that opens the way with no mistake is returned. With a machine, the task is
first changed by `withMachine` and the machine step is played as part of the solution.
`solves(kind, type, params)` is the check; `witnessKinds()` lists the kinds that have a player.

With `recent` (keys of questions asked lately, oldest first) a task that can be solved but is one
of them is made again within the same `tries`; when every try is, the one asked longest ago is
taken. Without `recent` the first task that can be solved is taken, as before. It returns
`{ params, machine, key }`; `key` is the question's key (`taskKey`, of the task before the machine).

`test/witness.test.js` plays every level, eased or not, in every region, with and without
digits and with every trap, so a failure here is caught before it ships.

### 5.5 Practice rounds (`src/core/practice.js`)

A parent can try one obstacle on its own. `practiceOptions(catalog, skills)` lists every obstacle
and task type with its levels and machine levels; `practiceMission({ kind, type, level, machine,
seed, ... })` builds a small map with exactly that obstacle. `app.newMission` uses it when
`app.practice` is set. A practice round is played as a guest: nothing is stored.

---

### 5.6 Not the same question again (`src/core/asked.js`)

Every task and every sheet has a **key**: the same key is the same question. It is a short hash
(`hashKey`, FNV-1a) of the task type's `key(params)`, or of all its params (`taskKey`); a sheet's is
its `sheetKey`, a cookie-tray question's its own key. The learner keeps the last `ASKED_KEEP` (6)
keys of each group in `learner.asked`:

| Group | Noted | Used by |
| --- | --- | --- |
| the task type id (`match-amount`, ...) | when the task is finished (`recordTask`, the result's `key`) | `generateMission` → `solvableTask` |
| `sheet:<skill>` | when the sheet is made (`makeSheet` with `learner`) | the sheets of the question gate |
| `stage:<skill>` | when the question is chosen (`stageTasks` with `learner`) | the cookie tray |

Among the questions of the right level, one not in the list comes first, else the one asked longest
ago (`freshness`). So a level with only two or three questions is dealt like a deck of cards, and
never the same one twice in a row. The lists never change the level: the per-visit rule (`seen`,
never twice in one visit) still comes first. The other stages (bus, beads, ...) make their own
tasks and avoid repeats only within a visit (`freshTask`, [stages.md](stages.md)).
`test/asked.test.js` checks it.

## 6. The mission format

A mission is plain JSON. Nothing in it is a class or a function, so it can be logged, compared
and rebuilt from its seed.

```js
{
  templateId: 'piko-lost',
  seed: 123456789,
  day: 20806,                       // dayNumber() of the day it was built
  regionId: 'meadow',
  start: 'start', goal: 'goal',
  size: 3, minTasks: 3,
  nodes: [
    { id: 'start', type: 'start', x: 0, y: 0 },
    { id: 'v1', type: 'village', x: 2, y: 0, obstacles: [
        { id: 'o-v1', kind: 'door', taskId: 't-v1', reward: 'slide', slide: 'spiral' } ] },
    { id: 'n12', type: 'junction', x: 8.6, y: 0 },
    { id: 'goal', type: 'goal', x: 12.4, y: 0 },
    { id: 'playground', type: 'playground', x: 8.5, y: 1.4 },
    ...
  ],
  edges: [
    { id: 'e1', from: 'start', to: 'v1', type: 'path', length: 2, requires: ['t-v1'] },
    { id: 'e14', from: 'v1', to: 'v10', type: 'bridge', length: 4, requires: ['t-v1', 't-e14'],
      obstacle: { id: 'o-e14', kind: 'planks', taskId: 't-e14', reward: 'slide', slide: 'wave' } },
    ...
  ],
  tasks: {
    't-v1': {
      id: 't-v1', type: 'match-amount', obstacle: 'door', skill: 'count',
      difficulty: 2, level: 2, role: 'village',    // 'village' | 'stretch' | 'easy'
      fresh: false, eased: false, review: false,
      at: 'v1', params: { ... }, guess: 0,
      key: '1x2k9f',                               // the question's key (section 5.6)
      open: ['total'], control: [], trap: 'total', // only when the task has them
      machine: { kind, level, rules, tester },     // only with a magic machine
    },
  },
  choices: [
    { crossing: 'v1', join: 'v5',
      short:  { nodes: ['v1', 'v9', 'n12', 'v5'], taskId: 't-v9' },
      detour: { nodes: ['v1', 'v2', 'v3', 'v4', 'v5'], taskIds: ['t-v2', 't-v10', 't-v3', 't-v4'] } },
  ],
}
```

Node types: `start`, `goal`, `village`, `junction`, `playground` (`crossing` is reserved).
Edge types: `path`, `bridge`. Ids are numbered in build order, so they differ between rounds;
code never relies on a fixed id other than `start`, `goal` and `playground`.

---

## 7. Playing a round: `Round`, the graph, the director

### 7.1 `Round` (`src/core/round.js`)

The one state of a round. The map, the close-ups and the flow read and change it; none of them
keeps flags of its own. A new round is a new object.

```js
new Round(mission, { onResult, now, taskType })
```

**Phases** (`PHASES`):

```
 intro ──begin()──▶ map ──walkTo()/walkToBridge()──▶ walking ──arrive()──┬──▶ obstacle
   ▲                 ▲ ▲                                                 │       │
   │                 │ └───────────────── (no obstacle at the end) ◀─────┘       │
   │                 │                                                           │
   │                 ├──── leave() ◀─────────────────────────────────────────────┤
   │                 │                                                           │
   │                 └──── rewarded() ◀── reward ◀── solve() ◀───────────────────┘
   │                 │
   │                 ├── play() ──▶ games ── played() ──▶ map
   │                 │
   │                 └── runHome() ──▶ home ── arriveHome() ──▶ end
```

Every method checks the phase first. A call that does not fit changes nothing and returns
`false` or `null`, so a late tap or a timer that fires twice cannot leave the round half-changed.

| Method | Phase | Does |
| --- | --- | --- |
| `begin()` | intro → map | the greeting is over |
| `walkTo(node)` | map → walking | route to a place; stops in front of the first closed way; returns `{ path, then }` |
| `walkToBridge(edgeId)` | map → walking | route to the nearer bank of a bridge |
| `arrive()` | walking → obstacle or map | opens the obstacle waiting at the end (`active`) |
| `ready()` | obstacle | the question is over; the answer clock starts |
| `tapEarly()` | obstacle | a tap while the question still plays (hasty play) |
| `mistake(answer)` | obstacle | a wrong answer; names a trap through the task type's `trapOf` |
| `answered()` | obstacle | a right partial answer; stops the clock |
| `answeredOn({ mistakes, ms, traps })` | obstacle | a result from the question gate's questions, with their own clock |
| `helped(level)` | obstacle | keeps the highest help level |
| `canAvoid()` | obstacle | is there a way home without this task? |
| `solve()` | obstacle → reward | records the result, opens the way |
| `leave()` | obstacle → map | the child goes another way; records a result only if something was tried |
| `isLast()` | reward | is the way home free after this one? (the slide lands at the shop) |
| `rewarded()` | reward → map | the child stands on the far side |
| `play()` / `played()` | map ↔ games | the playground; `play()` is refused once `gamesLeft()` is 0 |
| `gameBegun()` | games | the first move of a game: counts it, at most `PLAYGROUND_GAMES` (2) in a round |
| `runHome()` / `arriveHome()` | map → home → end | the walk to the shop |

**Villages are gates.** Every way to or from a village requires its tasks. When the child walks
into an unsolved village, `door = { node, edge }` remembers the way in, and `openWays()` keeps
that one edge open so the child can always walk back out.

**Results.** `finish(solved)` builds the result that goes to the learner model and calls
`onResult` right away, so a round that is stopped early still counts:

```js
{ skill, taskType, difficulty, role, eased, review, solved, mistakes, maxHelp, seconds,
  obstacle, guess, ms?, traps?, open?, control?, trap?, fastWrong?, early?, route? }
```

`route` is `'short'` or `'detour'` on the first task tried at a choice. A task with a magic
machine also sends a second result for the skill `transform` (with `count: false`).

### 7.2 The graph (`src/core/graph.js`)

`new Graph(mission)` wraps the nodes and edges.

| Method | Returns |
| --- | --- |
| `findPath(from, to, { solved, avoidTask, lockedCost = 1000, open })` | node ids of the shortest route (Dijkstra). Locked edges cost `lockedCost` extra, so an open route is preferred; `avoidTask` makes edges that need it impassable |
| `freePath(from, to, solved)` | a path on which every edge is open and no place has an open task, or `null` |
| `walkable(path, solved, open)` | `{ walk, blockedBy }`: the path split at the first locked edge |
| `openObstacle(nodeId, solved)` | the first unsolved obstacle of a node |
| `isOpen(edge, solved)`, `edgeBetween(a, b)`, `other(edge, id)`, `pathLength(path)` | helpers |

`minTasks(mission, from, to, avoid)` in `generator.js` is a separate search over
(place, tasks needed) states that counts each task once, however many ways it locks.

### 7.3 The director (`src/core/director.js`)

Everything the game shows in a row (light up, speak, walk, slide) is a list of steps for the one
director, so two lines or two movements never run over each other.

```js
director.play([
  () => somethingThatReturnsAPromise(),
  { name: 'close-up pictures', limit: 15000, run: (signal) => makeTextures(...) },
]);
```

- A step is `(signal) => promise | void` or `{ run, limit, name }`. `signal` is an
  `AbortSignal` that aborts when the step is cut off.
- `limit` (ms): the director moves on even if the step never ends (a destroyed tween, a voice
  that never reports its end). It reports `A step took too long and was cut off: <name>`.
  Below 20 frames a second the limit runs at the pace of the frames (each drawn frame counts
  for at most 50 ms, `director.frames` is set in `engine.js`): every turn of a tween takes a
  frame, so at 3 frames a second a 0.7 s shake takes over 3 s and must not be cut off.
- A step that throws is reported to `onError` (logged as `[slides&ice] ...`) and the next one plays.
- `play(steps)` resolves `true` when all played, `false` when dropped by `clear()`.
- `clear()` drops the queue and aborts the running step (leaving a scene).
- `pause()` / `resume()` hold the next step back, and stop the running step's limit clock.

### 7.4 The map layout (`src/core/maplayout.js`)

Pure geometry for the map scene: `placeOf(node)` (grid to world pixels, `UNIT = 170`),
`wayPoints(mission, edge)` and `routePoints(mission, path)` (points every 8 px along gently bent
ways), `lengthOf`, `pointAt`, `riverOf(mission, bridge)`, `frameOf(mission)` (the world box with
margins), `viewOf(frame, width, height)` (camera zoom between `MIN_ZOOM = 0.5` and
`MAX_ZOOM = 1.15`), and `clearance`. `core/corners.js` places the four animal corners
(orchard, ice corner, dino valley, outback; mountain corner with the yak when the friend's own
animal would be scenery).

---

## 8. Scenes

All scenes are Phaser scenes in `src/scenes/`. They draw and animate; they ask the `Round` what
is allowed and play sequences through the director.

### 8.1 Scene list

| Key | Class | Role |
| --- | --- | --- |
| `Hud` | `HudScene` | always on top: the Home button (two real taps within 3 s), the "next" button, counts play time every 5 s while the page is visible |
| `Map` | `MapScene` | builds the round (`app.startRound()`, `app.newMission()`, `new Round(...)`), draws the world, handles taps, walks the figures, opens close-ups |
| `Door`, `Flash`, ... `Pier` | one per obstacle, extends `CloseUp` (bridges with gaps extend `GapScene`, machines `MachineGapScene`) | the close-up of one obstacle |
| `Gate` | `GateScene` | the question gate: opens its questions over the canvas (section 10) |
| `Playground` | `PlaygroundScene` | memory, find-the-pair and the bubbles (section 11) |
| `IceCream` | `IceCreamScene` | the shop: the polar bear's cards, the scoops, the bench |
| `GoodNight` | `GoodNightScene` | the picture when the day's play time is used up |

### 8.2 The map scene's flow

1. `create()`: `app.startRound()`, `app.newMission(seed)`, `new Round(...)` with
   `onResult: app.recordResult`. Draws the world, the horizon (its own camera, far outside the
   map at `-60000, -60000`), the figures, the sky and sun (`core/daylight.js`), then `greet()`:
   the shop blinks three times.
2. `tap(x, y)`: only in phase `map`. The nearest place within 1.25 x 96 px, or the nearest
   bridge's river within 96 px, is chosen; else an animal in its corner answers. The route walks
   through the director, then `arrived()`.
3. `arrived()`: `round.arrive()`; at an obstacle, `openCloseUp(CLOSE_UPS[kind], ...)`.
4. `openCloseUp`: makes the textures the close-up needs (shared door and slide pictures, plus
   `closeUp.pictures(task)`), launches the close-up with `{ task, obstacle, scenery, round,
   onDone, onLeave }`, and puts the map to sleep. `onDone` wakes the map, turns the marker
   green, calls `round.rewarded()` and walks on; `onLeave` wakes the map and points to the way
   round.
5. `goHomeIfFree()`: when `round.runHome()` gives a path, both run to the shop; `atHome()` calls
   `round.arriveHome()` and `app.finishRound()`, then opens `IceCream`.
6. `afterRound()`: if `app.timeUp()`, the friend says it is sleepy and `GoodNight` shows; else
   the Hud shows "next", which stops `IceCream` and restarts `Map` (a new round).

### 8.3 The close-up contract (`CloseUp.js`)

A close-up is started with `{ task, obstacle, round, onDone, onLeave, scenery }`.

```js
create() {
  this.setStage();       // first: busy, the help ladder, the guide, the slide kind
  this.drawLandscape();  // sky, hills, the corner's backdrop
  // ... draw the obstacle from this.task.params ...
  this.placeFigures();
  this.raiseCurtain();   // last: the way back, the help button, camera, fade in
}
```

A subclass gives:

| Method | When |
| --- | --- |
| `intro()` | the question, played through the director |
| `showSteps()` | help level 1 (HINT): the hand shows *where* |
| `pikoTries()` | help level 2 (TRY): the friend tries, right about half the time (`core/piko.js`) |
| `rescue()` | help level 3 (SOLVE): the emergency solution, only where there is no way round |
| `holding()` | true while a piece is held: help waits |
| `screenOf(what)` | where a part is on the screen, for the browser tests |

And reports to the round and the help ladder:

- a mistake: `this.round.mistake(answer)` and `this.help.mistake()`
- activity: `this.help.activity()`
- done: `this.result = this.round.solve()`, then the slide (`slideSteps()`) and `onDone`

Setting `this.busy = false` calls `round.ready()`: while busy, nothing but the way back answers
taps. `restMs(base)` lengthens the rest after a wrong answer by 1.6 x when the child plays
hastily. `LIFT = 64` px: how far a dragged thing rides above the fingertip. `Z` is the depth
order of every close-up. `dragInput()`, `aim()`, `light()`, `hand()` and `pointAt()` are the shared
tools for dragging and pointing.

The way back (top left, `BACK`) calls `round.leave()` and `onLeave`. The help button (`HELP_BUTTON`)
appears once the child masters the controls of that kind (`core/controls.js`) and shows the tour
of lights once more on a tap.

### 8.4 `CLOSE_UPS` (`src/scenes/closeups.js`)

The one list: `{ [obstacleKind]: { scene: 'Key', pictures: (task) => ({ key: svgText }) } }`. The
map opens a close-up from it and `engine.js` adds the scenes from it. `test/closeups.test.js`
checks that every obstacle in `obstacles.json` has an entry.

---

## 9. Help, traps and the learner model at run time

The rules are in [learner-model.md](learner-model.md). This section says where they run.

### 9.1 The help ladder (`src/core/help.js`)

`HELP = { NONE: 0, HINT: 1, TRY: 2, SOLVE: 3, AVOID: 4 }`. A `HelpLadder` per close-up climbs one
level after a mistake or after `IDLE_MS = 9000` ms without activity (the timer runs only while
the close-up is not busy and nothing is held). When the place `canFail` (there is a way round), the
ladder skips SOLVE and goes to AVOID: the friend never solves a task the child can go round.

### 9.2 What happens to a result

```
 close-up ──round.solve()/leave()──▶ Round.finish() ──onResult──▶ app.recordResult(result)
                                                                      │
                                                                      ▼
                                                     learner.recordTask(learner, skills, result)
                                                       ├── levels, recent, tries, fails, eased
                                                       ├── review (2, 5, 10 days)
                                                       ├── traps.recordTraps(...)
                                                       └── history (at most 300 entries)
                                                                      │
                                                                      ▼
                                                     app.saveLearner() → localStorage
```

At the start of a round `app.startRound()` calls `stamina.beginRound` (a round left open with a
task played counts as tired); at the shop `app.finishRound()` calls `stamina.endRound` and
`completeMission`. A practice round does neither.

### 9.3 Modules

| Module | Holds |
| --- | --- |
| `learner.js` | `createLearner`, `migrateLearner` (version 5), `recordTask`, `levelOf`, `isEased`, `dueReviews`, `dayNumber`, `completeMission`; the luck rule (`LUCK`, `GUESS`) |
| `skills.js` | the tree: `openSkills`, `isSkillOpen`, `focusSkills`, `hasReached`, `depthOf`, `checkTree`; `ROOT = 'sort'` |
| `stamina.js` | the size of a round: `roundSize`, `maxSize`, `beginRound`, `playing`, `endRound`, `hadTrouble` |
| `traps.js` | named wrong answers per skill, hasty play (`isHasty`, `hastyNow`), the parents' answer report |
| `controls.js` | which obstacle controls the child masters (`needsGuide`, `recordControl`), and which are still explained in words (`needsTelling`, `recordTold`) |
| `slides-and-ice.js` | the friend's guesses (`guessAmount`, `guessChoice`, `PIKO_RIGHT = 0.5`) |
| `progress.js` | the parent report: `skillProgress`, `aloneShare`, `routeChoices` |
| `takeover.js` | brings the old practice app's progress (`uebung.learner.<id>`) into the learner once |

---

## 10. The question gate's questions: stages and sheets

The question gate (`GateScene`) asks its questions on a DOM layer over the canvas, one skill while
the map waits underneath. Nothing else in the game opens this layer: there are no practice
stations. See
[stages.md](stages.md) for the content.

### 10.1 `openGateQuestions(...)` (`src/gate/questions.js`)

```js
openGateQuestions({ learner, skill, plan, items, silentRight, sheets, memory, keep,
                   onResult, onClose, seed })
```

- If a **stage** plays the skill in the page language (`stageFor(skill, lang)`,
  `src/core/stages.js`, data in `stages.json`), the stage plays it (`src/gate/stage.js`,
  `playStage`).
- Otherwise the **sheets** play it (`src/sheets/`): `withViews` picks a view and scene for each
  planned sheet, `runSheet` shows one sheet.
- Every answer goes to `onResult(result, view)`. The gate passes it on with
  `round.answeredOn(result)` and the learner gets it through `app.recordSheet`.
- `memory(stage)` / `keep(stage, memory)` read and write what a stage keeps per child
  (`app.stageMemory`, `app.saveStageMemory`, stored under `stages.<id>`).
- `closeGateQuestions()` closes the questions if they are open (called when the game stops).
- Answers are saved with the obstacle `station` and task types `station.<stage>.<step>`: the old
  name stays in the stored data so that saved progress keeps counting.

### 10.2 Stages (`src/stages/`)

Eight stages (cookie tray, button box, bus stop, machine, toy room, bead chain, building corner,
workbench), each a DOM scene with its own `plan.js` (pure tasks) and `lines/<code>.js` (what it
says in de, en, ne). They share `src/stages/src/practice/kit.js`, the marks (tick and cross) in
`src/stages/src/stage/marks.js`, and their own speech layer. The stages have their own tests,
run with `node --test` (`npm run test:stages`), and are excluded from Vitest in `vite.config.js`.

### 10.3 Sheets (`src/sheets/`)

| File | Role |
| --- | --- |
| `types/<skill>.js` | one sheet type per skill: makes the task with the game's task type |
| `scenes/` | everyday scenes a sheet can be drawn in |
| `session.js` | which sheets a visit shows, in blocks of 3 to 5, never the same question twice |
| `sheet.js` | one sheet on screen: picture, question, the supply on a tray |
| `views.js` | which views of a skill the child knows (`recordView`, `KNOWN_AFTER = 2`) |
| `lang/` | the sheets' own lines |

### 10.4 `__gate.probe(...)`

`__gate.probe({ skill, level, scene })` opens four questions of one skill at one level, without a
profile and without storing anything. It is a hook for the browser tests and for debugging in the
console only; no address and no page of the game opens it. Parents try the questions at the
question gate, which "one obstacle on its own" offers like every other automat. With a scene, the
sheets show that scene; without one, a stage plays the skill where one fits.

---

## 11. The playground

A dead end off the fork after the second last task (`WAY.playground`). `MapScene.openPlayground()` calls
`round.play()` and launches `Playground`; `onDone` calls `round.played()`. Nothing there is
recorded in the learner model, and nothing is said. The child plays at most `PLAYGROUND_GAMES` (2)
games in a round, all games and visits together; then the tent on the map is shut
(`MapScene.tentIsShut()`).

| Module | Holds |
| --- | --- |
| `playground/memory.js` | memory: `MEMORY_LEVELS`, `dealMemory`, the `Memory` class |
| `playground/pairs.js` | find the pair: `PAIRS_LEVELS`, `dealPairs`, `nextPairs`, `isPair` |
| `playground/bubbles.js` | the bubbles: `BUBBLES_LEVELS`, `dealBubbles`, the `Bubbles` class (`trace` the way of a shot, `shoot`, `swap`, `feed` the child's two bubbles), `RAINBOW_AFTER`, `TIDY_AFTER` |
| `scenes/bubbletable.js` | the bubbles on the screen: aiming, flying, popping; pictures in `view/bubblesart.js` |
| `playground/symbols.js` | shapes and digits on the cards, coloured from the `basic` colour set |
| `playground/friend.js` | the friend as a player: its strength per game and level moves towards the child winning `TARGET = 2/3` of games (`STEP`, `FAST_STEP` until both have won once, `START`, `afterGame`, `friendMove`, `spotDelay`); within a game it catches up when it is behind (`strengthNow`, `CATCH_UP`) |

A game is chosen in two taps: the game, then the level (`showGames`, `showLevels`). The tick at the
end of a game (`afterTick`) shows the games again while one is left, else it leads to the map. The friend
always plays at memory and find the pair, never at the bubbles.

The friend's strength is kept per child under `playground.<id>` (`app.playgroundMemory`), with
`<game>-<level>-streak` (who has won every game so far, or `over`) and `shot`: the
child has shot a bubble once, so the hand no longer shows how.

---

## 12. Pictures and sound

### 12.1 Pictures

There are no image files for the game world. Every picture is an SVG string built in code
(`src/view/<kind>art.js`, `paint.js`, `place.js`, `face.js`, `sceneryart.js`, ...) and turned into
a Phaser texture once:

The land is the one exception: `src/view/landpaint.js` paints the map's ground, the horizon and the
close-ups' hills, meadow and water straight onto a canvas when the scene opens (`paintPicture`), and
a close-up takes its pictures away again when it closes (`paintLand` in `CloseUp.js`).

```js
makeTextures(scene.textures, { 'door-back': svgText, ... }, FINE) // FINE = 2
```

`makeTextures` draws each SVG on a canvas at twice its size (sharp on big screens), skips keys
that exist, and resolves when all are ready. The shared gradients are in `DEFS` (`view/svg.js`).
Textures are made just before a scene needs them (as a director step with a 15 s limit), so the
first start stays fast.

The only image files are the Kenney Animal Pack heads (CC0) in `src/assets/kenney/`, used for
profile pictures, and the app icons in `public/icons/`. Every third-party asset is listed in
[ASSETS.md](../ASSETS.md).

Colours that carry meaning come from `src/data/colors.json`; `test/colors.test.js` checks that
every set stays apart for normal vision and three kinds of colour blindness (CIEDE2000,
`core/colors.js`).

### 12.2 Sound

`src/core/sfx.js` synthesises every sound effect with Web Audio oscillators: no audio files.
`unlockAudio()` must run in a tap handler. The scenery animals have their own short calls
(`VOICE_NAMES`).

---

## 13. Language and speech

The child never sees written text: every child-facing line is spoken. Written text appears only
on the parent page.

- **Files:** `src/data/lang/de.json`, `en.json`, `ne.json`. Each has `meta: { voice, name,
  digits }` (e.g. `{ "voice": "de-DE", "name": "Deutsch", "digits": "latin" }`) and every key of
  `de.json`. `src/data/lang/index.js` lists them; `GERMAN_ONLY` holds keys not yet translated.
  `test/languages.test.js` and `test/i18n.test.js` check that the files match.
- **Lookup:** `t(key, params)` replaces `{name}` placeholders; an entry that is an array is a set
  of variants, one picked at random (`setVariantPicker` makes it deterministic in tests).
- **Speaking:** `speak(keys, { voice, rate, pitch, onEnd, onStart, flush })` queues one line.
  Lines never overlap: each waits for the one before, plus a 120 ms gap. The same line waiting
  twice is queued once. A watchdog moves on after 30 s if a device never reports the end.
  `stopSpeech()` cancels everything. `canSpeak()` says whether the device has speech.
- **Voices:** the device has one voice per language, so characters differ by pitch and rate
  (`core/voices.js`: `narrator`, `piko`, `child`, `bear`, `machine`). Rates stay at or below normal.
- **Two languages at once:** the pages use the browser's language (`useUiLanguage`); a game uses
  the child's profile language (`useLanguage`). `stopGame` switches back.
- **Recorded audio** can replace synthesis per key later (`setLanguage(data, audioFiles)`).

Nepali lines are written natively; see the project file `nepali-lines/nepali-lines.md` for the
working list.

---

## 14. Screen, fullscreen and orientation

All of it is in `src/services/screen.js`.

| Function | Does |
| --- | --- |
| `startScreen()` | watches orientation and visibility from page load |
| `enterGame()` | from a tap: fullscreen (browser) and landscape lock where possible |
| `leaveGame()` | leaves fullscreen |
| `ensureFullscreen()` | asks again (the Hud does this on a tap) |
| `watchScreen({ pause, resume, fit })` | pauses the game while the turn picture shows or the page is hidden; refits the canvas |
| `isTurnNeeded({ upright, inGame, installed, visible })` | the pure rule for the turn picture |
| `isInstalledApp()`, `isAppFullscreen()`, `displayMode()` | how the page runs |

- **Android Chrome:** fullscreen and orientation lock work.
- **iPhone and iPad:** no fullscreen API and no lock; the `#rotate` picture asks to turn the
  device, and the game and its speech wait. Added to the home screen, the game runs without bars.
- **Installed app** (`manifest.webmanifest`, `display: fullscreen`): fullscreen from the start;
  only the landscape lock is asked for; the turn picture never shows.
- **iPhone and iPad home-screen app:** iOS ignores the manifest's orientation and can't lock it.
  So `src/boot.js` (the page's first script) puts the game into an iframe (`?frame`) that is
  always landscape-shaped and turns it by 90 degrees while the device is upright: the game shows
  sideways from the first moment, and once the device is turned, iOS turns the page and the
  frame stands straight. Inside the frame the screen is landscape, so the pages, media queries,
  Phaser and touches work unchanged; the frame counts as the installed app and never asks for
  fullscreen (that would undo the turn). Elsewhere `boot.js` loads `main.js` directly.
  Sideways (iOS auto-rotate on), the frame starts `SKY_BAND` (64 px) lower: a band of sky keeps the game away
  from the top edge, where a drag would open the notification centre. Held upright, the status
  bar strip does that. The shell then also notes `slides-and-ice.autoRotateSeen`; the parent page shows a
  card (`showsRotateHint`) asking the parents to turn on the orientation lock or Guided Access,
  until "Got it" (`slides-and-ice.autoRotateHintDismissed`; back after 7 days if it lay sideways again).
  `?shell` forces the frame in any browser, to try it.
- **Parent page in the installed app on a phone** (`#eltern`, `UPRIGHT_PAGES` and `isPhone` in `services/shell.js`; tablets, from 600 CSS pixels on the short side, keep it sideways): it
  stands upright. Android locks `portrait` there (`appOrientation`); in the iPhone frame the
  shell follows the frame's address and makes the frame upright-shaped, turned by -90 degrees
  while the device is sideways (+90 degrees when it lies the other way, `screen.orientation.angle` 270, so the page never stands on its head).

`core/tap.js` decides whether a touch was a real tap (`TAP = { maxMs: 1200, slop: 60 }`): the
buttons at the screen edge (Home, the way back) ignore a thumb resting while holding the phone.

---

## 15. Storage: what is kept, and where

Everything is in `localStorage` with the prefix `slides-and-ice.`, through `src/core/storage.js`.

Before the game was called slides&ice the prefix was `piko.`. `moveOldKeys()` runs first thing in
`boot.js` at every start and renames each `piko.` key to the new prefix (a `piko.` key that is still
there wins, as an open tab of an older build wrote it after the move). It removes the old key before
it writes the new one, so it needs no extra room, and puts the old key back if a write fails.

### 15.1 Keys

| Key | Value | Written by |
| --- | --- | --- |
| `slides-and-ice.profiles` | `[Profile]` | parent page (`app.saveProfile`) |
| `slides-and-ice.learner.<id>` | the learner model (section 9) | after every task |
| `slides-and-ice.playtime.<id>` | `{ days: { 'YYYY-MM-DD': seconds }, extra?: { day, rounds } }`, last 30 days | the Hud every 5 s; `startRound` |
| `slides-and-ice.backpack.<id>` | `{ fruit: ['apple', ...] }`, at most 12 | the map |
| `slides-and-ice.controls.<id>` | `{ [kind]: plays solved with own hands, 'told.<kind>': plays explained in words }` | after each close-up; after the explanation |
| `slides-and-ice.stages.<id>` | `{ [stage]: memory }` (pace, runs) | the stages |
| `slides-and-ice.playground.<id>` | the friend's strength per game and level, the last choice | the playground |
| `slides-and-ice.uebung.learner.<id>` | the old practice app's learner; read once, then removed | legacy |

**Profile** (`src/core/profiles.js`):

```js
{ id, name, age /* 4..6 */, avatar: { type: 'animal', id } | { type: 'photo', data: 'data:image/...' },
  friend: { animal /* one of ANIMALS */, name }, dailyMinutes /* 5..120 */, lang /* 'de'|'en'|'ne' */,
  createdAt }
```

**Learner** (`src/core/learner.js`, `LEARNER_VERSION = 5`):

```js
{ version, missionsCompleted, history: [result, ...] /* at most 300 */, kinds: { door: 3, ... },
  stamina: { size, round, log }, asked: { [group]: [key, ...] /* at most 6, oldest first */ },
  skills: { [id]: { level, attempts, successes, cleanTasks, recent, tries, fails, struggles, eased,
                    review: null | { level, step, due }, done, traps } } }
```

`migrateLearner` brings any older or damaged learner up to date: what cannot be read starts anew,
the rest stays. Add a step there (and bump `LEARNER_VERSION`) whenever the shape changes.

### 15.2 Guests

`app.useProfile(..., { guest: true })` calls `useMemoryStorage(true)`: `load`/`save`/`remove` go
to a `Map` for that visit. Profiles themselves always use `device.*`, which ignores memory mode.

### 15.3 Safety

- `save` returns `false` and remembers the key when the write fails (storage full or blocked);
  `failedSave()` lets the parent page show a note. The game goes on.
- `keepData()` asks the browser for persistent storage (`navigator.storage.persist`).
- `exportData()` returns `{ kind: 'slides-and-ice-backup', version: 1, at, data }` with every `slides-and-ice.` key
  (the file is saved as `slides-and-ice-YYYY-MM-DD.json`; older files are `piko-YYYY-MM-DD.json`);
  `importData(backup)` writes it back so the device holds exactly the copy, and restores the
  previous values if it runs out of room. `isBackup` also takes `piko-backup`, the copies from before the new name, and rejects anything
  else that is not such a copy,
  including profiles with a bad id, name or picture.

---

## 16. Pages: landing page and parent page

Both are plain DOM (`src/ui/`, helpers in `dom.js`), no Phaser.

- **Landing page** (`landing.js`): the meadow, a sign with the name, one round picture per child.
  A tap calls `startGame(profile, ...)`. A child whose time is up sees a sleeping picture.
- **Parent page** (`parents.js`, address `#eltern`): behind a multiplication question
  (`lockParents()` locks it again on every other address). It has profiles (`validateProfile`
  returns language keys for errors), the learning report (`skillProgress`, `answerReport`,
  `routeChoices`), "play yourself" (a guest round), one obstacle on its own (`practiceOptions`),
  save and load progress (`exportData`/`importData`), install
  (`install.js`: the Android prompt, the iOS hint), technical notes (`displayMode`, the build stamp
  `__BUILD__`), and "play once more" (`app.allowExtraRound`).
- **A word first and about this game**: the page opens with a short note to parents before the
  profiles (`parent.wordTitle`, `parent.wordText`) and has a card that says the game is a hobby
  project and is developed with AI tools (`parent.aboutTitle`, `parent.aboutText`, `parent.aboutAi`).
- **What the child learns** (`tipsSection`, `src/core/tips.js`): one fold-out entry per automat and
  bridge and one for the magic machine: what the child does there (`parent.tips.what.<kind>`), the
  skills its task types train (`obstacleSkills`, from the catalog) and a tip for everyday life
  (`parent.tips.tip.<kind>`). A new obstacle needs both texts in every language file
  (`test/tips.test.js`).
- **Imprint and privacy** (`legal.js`): small links on both pages to the main site,
  `https://ahaluma.org/impressum.html` and `https://ahaluma.org/datenschutz.html`. The pages are
  not in this repository and not precached: they open only with the internet.
- **Avatars** (`avatars.js`): animals drawn in code or from the Kenney pack, or a photo made
  smaller in the browser (`photoFromFile`).

---

## 17. Build, offline support and deployment

### 17.1 The build (`vite.config.js`)

- `base: './'`: the build works from any folder (GitHub Pages serves it under the repository
  name, Cloudflare at the root of its own domain).
- `define: { __BUILD__ }`: a stamp `YYYY-MM-DD HH:MM UTC · <short commit>` shown on the parent page.
- Plugin `slides-and-ice-precache-list`: after the bundle is written, lists every file of `dist/` (except
  `sw.js` and `index.html`; the page is listed as `./`) and writes the list into `dist/sw.js` in
  place of `const FILES = [];`. The build fails if that line is missing.
- `engine.js` is a dynamic import, so Phaser and the scenes are a separate chunk
  (`chunkSizeWarningLimit: 2000`).

### 17.2 The service worker (`public/sw.js`)

| Request | Strategy |
| --- | --- |
| files under `assets/` (hashed names, never change) | cache first |
| everything else (page, manifest, icons) | network first with `cache: 'no-cache'`, cache when offline |
| a navigation when offline | the cached page, ignoring the query string |

- `install`: puts every file of `FILES` into cache `slides-and-ice-v5`, then `skipWaiting()`.
- `activate`: deletes the game's other caches (`slides-and-ice-*`, and `piko-*` from before the
  new name; never another site's on the same origin), `clients.claim()`.
- `message 'tidy'`: removes hashed files that this build no longer has. `main.js` sends it only
  outside a game, so a round running on an older build keeps its files.
- **Updates** (`main.js`): the worker is registered with `updateViaCache: 'none'`; the page calls
  `reg.update()` whenever it comes back to the foreground. When a new worker takes over, the page
  reloads, but only on the landing or parent page: during a game the reload waits for `slides-and-ice:exit`
  or the next `hashchange`.
- Change `CACHE` only when the caching strategy itself changes; every build already gets a new
  worker because its `FILES` list changes.

### 17.3 CI and deployment (`.github/workflows/`)

| Workflow | When | Jobs |
| --- | --- | --- |
| `test.yml` | every pull request | `unit` (`npm ci`, `npm run lint`, `npm test`) and `e2e` (8 shards, `PARALLEL=2`) |
| `pages.yml` | every push to `main`, or by hand | `build` (`npm test`, `npm run build`, upload `dist`), `e2e` (8 shards), then, once both pass, `deploy` to GitHub Pages and `cloudflare` to Cloudflare Workers |

**Cloudflare Workers** gets the same build: the job `cloudflare` downloads the `dist/` that the
`build` job handed to GitHub Pages and runs `npx wrangler deploy` once `build` and every `e2e` shard
have passed, so neither host ever serves a build that failed its tests. `wrangler.jsonc` serves
`dist/` as static assets with no Worker script. The job needs the repository secrets
`CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit) and `CLOUDFLARE_ACCOUNT_ID`, and fails with a clear
error while either is missing; GitHub Pages still deploys then. Cloudflare's own Git connection
(Workers Builds) is off: it deployed every push to `main` without waiting for the tests, and its
preview build failed on every pull request branch. Pull requests therefore show only `unit` and the
`e2e` shards.

All jobs use Node 22 on `ubuntu-latest`. In the repository settings, Pages must use
**Source: GitHub Actions**: serving the branch directly does not work, because the unbuilt source
cannot run in a browser.

---

## 18. Tests

### 18.1 Unit tests (`test/`, Vitest)

67 files, one per area. Notable ones:

| File | Checks |
| --- | --- |
| `generator.test.js` | missions are valid, sizes, roles, reviews, the trap plan |
| `round.test.js` | plays every generated round to the end, over the short ways and the detours |
| `witness.test.js` | every task's solution opens its obstacle on every level, eased or not, every region, every trap |
| `obstacles.test.js` | for each obstacle: the question shows without sound, a wrong answer is possible and noticed, the right answer opens the way |
| `catalog.test.js` | `checkCatalog` finds no problem |
| `skills.test.js` | the tree is sound (`checkTree`) |
| `learner.test.js`, `stamina` (`stamina.test.js`), `traps.test.js` | the learner rules |
| `asked.test.js` | no question again soon, variety between rounds |
| `closeups.test.js` | every obstacle has a close-up |
| `colors.test.js` | the colour sets stay apart for every kind of vision |
| `languages.test.js`, `i18n.test.js` | every language has every key |
| `tips.test.js` | every obstacle has its skills, a description and an everyday tip for the parent page |
| `storage.test.js` | export, import, damaged data, moving the `piko.` keys and copies |
| `director.test.js` | order, limits, pause, clear |

Run one file: `npx vitest run test/round.test.js`. Rules are tested on what the game does, not on
how the code is written.

### 18.2 Stage tests (`src/stages/test/`, `node --test`)

`npm run test:stages` (`cd src/stages && node --test`): languages, no written word cards, the
player's voice, the practice stages, targets and the workbench.

### 18.3 Browser tests (`e2e/`)

Plays the built game in headless Chrome the way a child does: by tapping. It serves `dist/` with
`vite preview`, opens one tab per scenario, replaces `speechSynthesis.speak` with a fast fake
that also notices lines spoken over each other (`__overlap`), and sets `__focusAll` so any
obstacle can come.

`e2e/play.mjs` only runs the scenarios and shares them out. The scenarios live in
`e2e/scenarios/`, one file per obstacle or part of the game (`door.mjs`, `planks.mjs`,
`questions.mjs`, ...). What several of them use is in `e2e/lib/`: `page.mjs` opens the game in a tab
and has `waitFor`, `check`, `shot` and `finish`; `map.mjs` walks a round and plays whatever
close-up opens on the way (`playOnTheWay`); `closeup.mjs` finds the parts of a close-up on the
screen and opens one obstacle from the parent area (`practise`).

`e2e/scenarios/scenes.mjs` has one short check for every close-up (`sceneDoor`, `sceneFlash`, ...),
the same for all: opened from the parent area at its lowest level, it gets ready, shows no
missing picture, the way back and the Hud can be seen, and played right it opens and the round
ends at the ice-cream shop. They take seconds each and name the scene that broke; the other scenarios check each
obstacle's play in depth.

```sh
npm run build && npm run test:e2e
node e2e/play.mjs anotherWay              # only the named scenarios
npm run test:scenes                       # only the scene checks (node e2e/play.mjs scenes)
SHOTS=/tmp/shots npm run test:e2e         # also save screenshots
SHARD=2/8 PARALLEL=2 npm run test:e2e     # one of eight shares, two tabs at a time (as in CI)
SLOW=6 npm run test:e2e                   # CPU six times slower, like a weak phone
STACK=1 npm run test:e2e                  # page errors with stack lines
CHROME_PATH=/path/to/chrome npm run test:e2e
```

Chrome is taken from `CHROME_PATH`, `/usr/bin/google-chrome`, `/usr/bin/chromium`,
`/usr/bin/chromium-browser` or `/opt/pw-browsers/chromium`. A scenario fails on any page error and
on any `[slides&ice]` warning (a step that hung or broke).

---

## 19. Debugging hooks

These globals exist for the browser tests and are handy in the browser console:

| Global | Set by | Gives |
| --- | --- | --- |
| `__slidesAndIce` | `engine.js` | `{ game, app, director }`: the Phaser game, the app state, the director |
| `__slidesAndIce.game.scene.getScene('Map').round` | | the running `Round` (phase, `at`, `solved`, `active`) |
| `__slidesAndIce.app.learner` | | the learner model of the child who plays |
| `__focusAll` | set before start | rounds work on every open skill, not just the focus |
| `__gate` | `gate/questions.js` | the sheet on screen, the plan, and `probe(...)` (section 10.4) |
| `__stage` | `gate/stage.js` | the stage on screen |

Useful: the address `#eltern` (parent page), and `__gate.probe({ skill: 'count', level: 2 })` in the
console (the counting questions at level 2).
A round can be rebuilt from its seed: `Map` takes `{ seed }` in `init`.

The console shows the game's own warnings with the prefix `[slides&ice]`.

---

## 20. Tuning constants

The numbers that shape the game, each in one place:

| Constant | Value | File | Meaning |
| --- | --- | --- | --- |
| `WAY_MIN`, `WAY_MAX` | 2, 7 | `generator.js` | smallest and largest round (tasks on the way) |
| `maxByAge` | `{ 4: 5, 5: 6, 6: 7 }` | `missions/piko-lost.json` | largest round by age |
| `choiceFrom` | 2 | `missions/piko-lost.json` | rounds of two tasks before the way may grow and hold a stretch |
| `difficulty` | village 0, stretch +1, easy −1 | `missions/piko-lost.json` | level offsets by role |
| `FOCUS` | 3 | `skills.js` | skills a round works on |
| `LATELY` | 10 | `generator.js` | last tasks whose automats and task types give way to others |
| `ASKED_KEEP` | 6 | `asked.js` | questions per task type that do not come again soon |
| `SHOWN`, `CLEAN_TO_OPEN` | 2, 3 | `skills.js` | when the next branch opens |
| `MASTERY` | window 4, clean 3, days 2 | `learner.js` | moving up a level |
| `REVIEW_DAYS` | 2, 5, 10 | `learner.js` | when a learned level comes back |
| `EASE_AFTER`, `DROP_AFTER` | 2, 4 | `learner.js` | smaller numbers, then a level down |
| `EASE_AFTER_STRUGGLES` | 3 | `learner.js` | tasks in a row with trouble before smaller numbers |
| `LUCK`, `GUESS` | 1/16; look 12, clear 2 | `learner.js` | guessing cannot move a level up |
| `NEW_KIND` | 2 | `learner.js` | tasks for learning a new obstacle's controls |
| `LOOK_BACK`, `SHRINK_AFTER`, `SLOWER` | 3, 2, 2 | `stamina.js` | round size growing and shrinking |
| `HARD` | share 1/3, min 2 | `stamina.js` | a round with trouble all the way through |
| `FAST_MS` | 1500 | `traps.js` | a wrong answer faster than this says nothing |
| `TRAP_SEEN`, `TRAP_CLEAN`, `TRAP_CHECK_DAYS` | 2, 2, 5 | `traps.js` | when a trap is active, gone, checked |
| `HASTY` | early 3, fastWrong 2 | `traps.js` | hasty play |
| `IDLE_MS` | 9000 | `help.js` | pause before the help climbs |
| `PIKO_RIGHT` | 0.5 | `slides-and-ice.js` | how often the friend's try is right |
| `MASTERED` | 1 | `controls.js` | solved plays before the controls stop showing |
| `TAP` | 1200 ms, 60 px | `tap.js` | what counts as a real tap |
| `HOME.armMs` | 3000 | `HudScene.js` | two taps on Home within this leave the game |
| `BACKPACK_MAX` | 12 | `backpack.js` | fruit in the backpack |
| `MIN_SCOOPS`, `MAX_SCOOPS` | 1, 10 | `icechoice.js` | the polar bear's cards |
| `LIMITS` | age 4–6, minutes 5–120 | `profiles.js` | profile fields |
| `UNIT`, `MIN_ZOOM`, `MAX_ZOOM` | 170, 0.5, 1.15 | `maplayout.js` | map scale |

Change a rule's number in its file and in the document that explains it
([learner-model.md](learner-model.md) for most of them). Before and after, run the simulation
(section 20.1) and compare the reports.

### 20.1 Simulation (`scripts/simulate.mjs`, `scripts/sim/simulate.js`)

Simulated children play many rounds with the game's own generator, learner model and round sizes,
and a report says how the game behaves over weeks:

```sh
npm run simulate                                   # 10 children of each kind, 60 rounds, 2 a day, age 5
npm run simulate -- --rounds 120 --per-day 3 --age 6 --seeds 20
npm run simulate -- --quiet                        # a device without speech
```

A simulated child has an ability per skill (`start`, growing by `learn` with each task of the
skill); a task of difficulty `d` is clean with the chance `logistic(2.2 · (ability − d + 0.3))`,
a little more with smaller numbers. A task that is not clean is solved with a mistake or a hint,
or with the emergency solution; a failed stretch is left for the detour. The kinds (`CHILDREN`):
`weak`, `average`, `strong`, and `tired` (worse and slower after three tasks in a round). The model
is simple on purpose: it shows how the rules react, not how real children play.

The report, one column per kind of child: how many tasks come out clean (aim about 75 to 85%) or
with trouble; how often a task type asks the same question as last time or within its last six
(gate tasks are left out: their question is made at the gate); different automats per round and
rounds with the same automats as the round before; rounds with a bridge; round size over the
first, middle and last third; skills played and open; average level; skills learned to the top;
levels lost; tasks with smaller numbers; and the skills with the longest runs of tasks in trouble.
The script runs the source through Vite (`ssrLoadModule`), so nothing is built first.
`test/simulate.test.js` plays a short one.

---

## 21. Troubleshooting

| Symptom | Likely cause | Where to look |
| --- | --- | --- |
| Empty screen after coming back to the game | the canvas was measured 0 x 0 while hidden | `fit()` in `engine.js` |
| A sequence hangs, then goes on with a `[slides&ice] A step took too long` warning | a step's promise never settled (destroyed tween, a voice without `onend`) | the step named in the warning; give it a `limit` |
| Nothing is spoken on an iPhone | no line was started inside a tap | `unlockSpeech()` in the tap handler (`startGame`) |
| Two lines spoken at once | speech started outside `speak()` | always use `core/i18n.js` |
| An obstacle never appears in rounds | its skill is not open or not in focus, it needs sound on a silent device, or `fromLevel` is not reached | `skills.json`, `obstacles.json` (`sound`), the task type's `fromLevel`; try with `__focusAll = true` |
| `validateMission` keeps failing in a test | a change to the way broke a rule (crossing paths, river over a place) | the problem list it returns |
| A generated task cannot be solved | the witness for that kind is missing or the model judges by a stored answer | `core/witness.js`, `test/witness.test.js` |
| Old version keeps showing after a deploy | the worker updates on the next foreground visit and reloads only outside a game | `main.js`, `public/sw.js`; close and reopen the app |
| Progress gone on iPhone | Safari removes site data after days without a visit unless persisted or installed | `keepData()`; ask parents to add the game to the home screen and use "Save progress" |
| `sw.js: no place for the list of files` at build | the line `const FILES = [];` was changed | `public/sw.js` |
| Browser tests: `No Chrome found` | no Chrome at the usual paths | set `CHROME_PATH` |
| Browser tests: `Build first` | `dist/index.html` is missing | `npm run build` |
