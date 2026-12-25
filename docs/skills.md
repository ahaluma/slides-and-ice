# slides&ice: Skill Map

> **Note:** the game uses `src/data/skills.json`; section 4 and the "Needs" follow it. Skills
> marked "(exists)" are built; the others are planned.

Built so far: `count`, `subitize`, `complete`, `numeral-set`, `pattern`,
`number-sequence`, `compare-sets`, `shapes`, `order-size`, `position`, `length`, `sort`, `split`, `chance`, `numerals`, `pattern-error`, `five-frame`, `transform`, `one-to-one`, `match-sets`, `ordinal`, `count-back`, `take-away`, `conserve`, `share`, `five-friends`, `ten-friends`, `one-more`, `double`, `symmetry`. The levels of every built skill, as
the game plays them, are in [obstacles.md](obstacles.md); where this map differs, that file and
`src/data/tasks/` hold.

This map turns the long list of early math skills (about 150 items in 16 chapters, numbered
1.1 to 16.8 below) into what the game needs: a small core for version 1, one tree of
prerequisites, and the place in the world where the skill shows up as a task.
See [concept.md](concept.md) for the world model. Skills are data (`src/data/skills.json`);
this document is the plan for that file and for the task types still to be built.

## 1. Rules for the map

- **Nothing to read, nothing to say.** The child answers by tapping and dragging. The game may
  speak (number words, Piko's question), but a skill that needs the child to speak, read or
  explain is not a task.
- **No sums.** Numbers and digits may appear. Composing, splitting and completing sets are
  shown with objects in a backpack, a basket or a tray, never as "5 + 3 = ?".
- **Tasks come from the situation.** Every skill has a place in the world (section 2)
  that shows what it needs; there are no characters, Piko says the question.
- **One skill, many situations.** A skill should appear with different objects, places and
  task types over time, so that the child learns the idea and not one screen.
- **Knowing, not guessing.** The learner model levels up only when three of the last four tasks
  were solved at the first try, without help beyond Piko's hand after a pause, on at least two
  different days. Tasks with few choices (2 or 3) need that most, because guessing is likely: each
  task knows its chance to be guessed (`guess` of its task type), and the clean tasks must be
  unlikely to come from guessing alone (at most 1 in 16; with two choices four clean of four).
  Over many tasks too: of the last twelve guessable tasks of the level, clearly more must be
  clean than guessing alone gives (`GUESS` in `src/core/learner.js`).
- **Learning the automat is not the math.** The first two tasks on a kind of obstacle teach how it
  is played; one that went wrong counts neither against the level nor for smaller numbers.
- **Levels per skill.** As in `skills.json`, most skills have three levels; `count` has five,
  `complete` and `split` four (their level 4 is friends of ten). Every skill starts at level 1,
  for every child: the age never sets a skill or a level, it only sets how big a round may get.

## 2. Places in the world

| Place | In the repo | What it asks for |
| --- | --- | --- |
| **Village (automat)** | `node` | Sets and numbers: bring, give, fill or split. The obstacle is the task ([ux-guide.md](ux-guide.md), rules 28 and 29), and each kind of task needs its own obstacle: today every village holds one automat (the automatic door for bringing an amount, the knocking automat for counting what is heard, the parcel train for ordinal, and so on; see [obstacles.md](obstacles.md)). Skills whose automat a child of six could not read by looking are asked at the question gate: one main question on a stage. The material lies on a shelf or in a basket beside it. |
| **Bridge (obstacle)** | `bridge` | Put the missing pieces back: patterns, sequences, shapes, sizes. The missing deck is the situation; the task's pieces are the deck. Piko says only "The bridge is broken." No animal, no machine. |
| **Signpost (crossing)** | `signpost` (new) | One short choice that repairs the sign: digits, comparing, positions. |
| **Route choice (map)** | the graph itself | Choosing between short and long ways. Observed, never a task. |

A signpost task must never decide which way the child walks; the child still chooses the
route on the map. The task only fixes the sign (for example, the sign has fallen over and the
child picks the right board to put it back).

## 3. Core skills for version 1

Twenty-four skills, all built, plus `route`, which is observed only. IDs are short, lower case
and kebab-case. "Source" names the items in the original list.

### Numbers and sets (village and signpost)

| ID | Skill | Source | Levels 1 / 2 / 3 | Needs | Place | In-world example |
| --- | --- | --- | --- | --- | --- | --- |
| `one-to-one` (exists) | Give each one exactly one | 2.4, 2.15 | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `sort` | village | The question gate (cookie tray: as many on blue as on red): one main question; the door opens after it. (`gate.one-to-one`) |
| `subitize` (exists) | See small sets at a glance | 2.1 | 1–3, window like a die, cups with dots in a row / 1–4, window scattered, cups like a die, one cup a neighbour / 2–5, window scattered, cups show fingers, shorter look | `sort` | village | The flash window: the machine's window shows red balls for a moment and closes; the child puts in the cup with as many. The eye on top opens the window again. (`flash-amount`) |
| `count` (exists) | Count out a set for a number | 2.3, 2.5, 2.10 | 1–3 row / 2–5 die / 4–6 die / 6–10 rows of five / 6–10 scattered, covered tube | `one-to-one` | village | The automatic door: the display shows how many balls it wants; throw them in and press the button. (`match-amount`) Also the knocking automat: count the beats of a drum behind glass while they happen (it plays once, and again only after a wrong answer), then strike the bell as often (`count-knocks`). |
| `compare-sets` (exists) | More, fewer, the same | 2.8, 2.6, 2.9 | seesaw: 1–3 of one kind / 2–5, a second kind in the pile that does not belong / two kinds, 1–3 each; jars: 1–5, 2 apart / 2–7, 1 apart, the fewer often in the longer row / three bowls 2–9 | `count` | bridge, village | The seesaw: the basket over there holds 3 apples; put 3 in your basket until it is level. Level 3 mixes two kinds in different numbers. (`balance`) The jar automat: pour the bowl with fewer balls into the small jar and the one with more into the large jar; level 3 orders three bowls into small, middle and large. (`compare-jars`) |
| `ordinal` (exists) | First, second, third | not in the list | 1st–3rd, the board shows a little train / up to 5th, engine and digit with dots / up to 5th, the engine on the right | `number-sequence` | village | The parcel train: the board says which wagon from the engine; drag the parcel in, and the train drives off. (`ordinal-wagon`) |
| `match-sets` (exists) | The same amount, shown differently | 2.7, 1.15 | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `count`, `subitize` | village | The question gate (practice sheets on matching sets): one main question; the door opens after it. (`gate.match-sets`) |
| `numerals` (exists) | Number word and digit | 1.1, 1.2, 1.4 | 3 doors, 1–3 / 4 doors, 1–5, a neighbour / 6 doors, 1–10, a neighbour, 6 and 9 | `count` | village (later also signpost) | The locker wall: Piko says "my backpack is in the four"; the child taps the locker with the 4. The doors show digits only, never dots, because the digit is the answer. Needs sound: without a voice the wall is never chosen. (`locker-numeral`) |
| `numeral-set` (exists) | Digit and amount | 1.14 | door 1–5 / 2–6 / 4–10; balance 1–3 / 3–6 / 6–9; plugs 1–4 / 1–6 / 3–10 | `count` | village | Like `count` at the automatic door, but the digit leads and the amount confirms. (`match-numeral`) The other way round on the balance automat: balls lie in the right pan; put weights with digits into the left pan until it lies level (1–3, one weight with dots / 3–6, two weights, bare digits / 6–9, two or three weights; from level 2 no weight alone fits). (`weigh-numeral`) On the plug automat each card of things (apples, balls) is plugged into the digit that says how many. (`plug-numeral`) |
| `complete` (exists) | Fill up to a given total | 2.13, 3.3 | 2–4 / 3–6 / 5–10; level 4: always 10 (friends of ten) | `count` | village | The automatic door wants 6 and 4 balls are inside already; throw in the rest. (`complete-amount`) |
| `number-sequence` (exists) | Number order, next and missing | 1.6–1.9 | dots 1–5 / digits 1–5 / digits 1–10, two gaps | `count` | bridge | The planks are numbered 1, 2, _, 4, 5; put the missing plank in. (`number-row`) |
| `count-back` (exists) | Counting backward | not in the list | from 5 with dots / from 6–8, one less than the lit floor / from 10, two gaps | `number-sequence` (level 3) | village | The lift automat: put the missing buttons into the column 10, 9, …, 1; then the cabin rides down and counts. (`count-down`) |
| `split` (exists) | Put together, and split a set in two, several ways | 2.11, 3.1, 3.2 | put together: each funnel's sign shows 1–3 / split 4–6, any split / split 5–8, the split on the board over the funnels / level 4: always 10, the split on the board (friends of ten); the pier bridge in its own way | `five-friends`, `complete` | village | The two-funnel automat: balls dropped into two funnels roll into one shared box, the left ones from the top left, the right ones from the bottom right. (`two-funnels`) |
| `five-friends` (exists) | Friends of five: the pairs that make 5 | not in the list | half a carton open, 1–4 missing / open for a moment, then shut / shut, the lid shows the eggs inside as a digit | `complete` | village | The egg automat: half an egg carton (one row of five) has some eggs; put in the basket with as many eggs as are missing. Too few leave places that blink, too many roll down. (`egg-five`) Also the two funnels with a whole of 5: split five / the split on the board / the split on the board with only the digit 5 on the display. (`funnel-five`) |
| `ten-friends` (exists) | Friends of ten: the pairs that make 10 | not in the list | a carton of two rows of five open, 1–5 missing / open for a moment, 1–9 missing / shut, the digit on the lid, 1–9 missing | `split` | village | The egg automat with a whole carton. (`egg-ten`) Also level 4 of `split` (the two funnels and the pier bridge) and of `complete` (the automatic door), each with a whole of 10. |
| `conserve` (exists) | Amounts stay the same (number conservation) | not checked against the list | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `compare-sets` | village | The question gate (button box: still the same after one row spreads out): one main question; the door opens after it. (`gate.conserve`) |
| `take-away` (exists) | Taking away: how many are left? | not checked against the list | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `count` | village | The question gate (cookie tray: a bird takes one, how many are left): one main question; the door opens after it. (`gate.take-away`) |
| `one-more` (exists) | One more, one less: the number after and before | 3.4 | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `count` | village | The question gate (cookie tray: one more under the cover, one taken away): one main question; the door opens after it. (`gate.one-more`) On a bridge: the ladder bridge, a drawbridge that meets the far path only when the far path lies one step higher (one more) or lower (one less) and the load is right: 1–3 one more, live / 2–5 one more or less, with the pin / 4–9 with the pin. (`slope-one`) |
| `double` (exists) | Doubling: a number and the same again | 3.10 | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `one-more` | village | The question gate (practice sheets on doubling): one main question; the door opens after it. (`gate.double`) |
| `share` (exists) | Share fairly | not checked against the list | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `count`, `compare-sets` | village | The question gate (cookie tray: can we share them fairly): one main question; the door opens after it. (`gate.share`) |
| `five-frame` (exists) | See 5 and 10 as structure | 3.7, 2.14 | 6–7 with dots as a row of 5 and more / 6–10, digit alone / 3–10, digit alone | `five-friends`, `match-sets` (level 3) | village | The change automat: the display wants an amount; the shelf has five-rods (five balls fixed in a row) and four single balls, never enough singles for 6 or more. In the glass ten-frame a rod fills a row, singles fill on; tap a piece to take it out; then the green button. (`change-five`) |

### Patterns, shapes and order (bridge)

| ID | Skill | Source | Levels 1 / 2 / 3 | Needs | Place | In-world example |
| --- | --- | --- | --- | --- | --- | --- |
| `pattern` (exists) | Continue and fill a repeating pattern | 4.1–4.3 | AB / AAB, ABB / ABC, AABB | `sort` | bridge | The row of planks goes red, blue, red, _; drag the matching plank. (`pattern-row`) |
| `pattern-error` (exists) | Find the wrong piece | 4.8 | the levels of its stage or sheets (`src/data/stages.json`, [stages.md](stages.md)) | `pattern` (level 3) | village | The question gate (practice sheets on the pattern mistake): one main question; the door opens after it. (`gate.pattern-error`) |
| `shapes` (exists) | Basic shapes, any size or turn | 7.1, 7.3, 7.4 | circle, square, triangle / plus rectangle, sizes, one stone too big or small / turned | `sort` | bridge | The shape bridge: the plates over the river have holes shaped like forms; pick the stone that fits. (`shapes`) |
| `sort` (exists) | Sort by one feature | 5.1, 5.2, 5.10 | colour, all round / shape, colours mixed / size, colours and shapes mixed | none (the root) | village | The sorting automat: three slots, each with a round mark of what it takes; each piece from the high shelf goes into its slot, none is left over. (`sort-pieces`) Later: numbered buttons for the compartments. |
| `transform` (exists) | Change one feature of a thing: what changes, what stays | 5.3, 5.4 | colour / form / colour, then form (two machines one behind the other); minus 1 and plus 1 have one level | none; a tool: comes only at a level of an obstacle the child has learned without it | bridge, lift | The magic machine (Zaubermaschine) beside the stone bridge: one or two stones are missing, raw stones lie there instead; the machine's face shows before and after. The minus-1 machine at the lift and the stairs and the plus-1 machine at the plank bridge with numbers make a number one less or one more. Never a task of its own: it is a tool of the obstacle, and counts besides the obstacle's skill. (`magic`, machines/magic) |
| `order-size` (exists) | Order by size, length, height | 5.5, 5.6, 10.1, 10.2 | 3–5 steps, 2 missing, dots / 5–7 steps, 3 missing, one block too many, dots / 6–9 steps from length 2, 3 missing, one too many, no dots | `sort` | bridge | The stairs bridge: build the stair from the bottom up, each block one longer than the last. (`order-size`) Stepping stones (size, number line) come later. |
| `position` (exists) | On, under, next to, between, left, right | 6.1–6.3 | 1 row of 3, 2 colours / 1 row of 4, 3 colours or forms / 2 rows of 3, colour and form, front and back | `shapes` | bridge (later also signpost) | The building-plan bridge: the crate's lid shows the plan; lay the tiles on the deck where the plan has them, never mirrored. (`position`) |
| `symmetry` (exists) | Mirror images across a line | 7.8 | 1 row, 2 a side, squares / one wedge that leans / 2 rows, two wedges | `position` | bridge | The butterfly bridge: the left wing's tiles lie on the deck; lay the mirror image into the right wing. (`symmetry`) |
| `length` (exists) | Compare a length with a gap | 10.1 | 2 boards, flush on the left / 3 boards, not flush, one only a quarter too short / 4 boards, a stone on the far bank stops a board that is too long | `order-size` | bridge | The board bridge: lay the board over the stream that reaches both banks; too short, it tips into the water. (`compare-length`) |
| `chance` (exists) | Sure, possible, impossible; more and less likely | not in the list | sure and impossible / clearly more likely / close, three machines, share not number | `compare-sets` (level 3), `match-sets` | bridge | The ball bridge: pick the ball machine with the better chance for the colour the gap needs. The choice is measured, not the luck. (`chance`) |

### Practice skills (asked at the question gate)

These have no automat of their own. They hang in the tree and open like the others, and the
**question gate** asks them on their stage (`gate.<skill>`, [obstacles.md](obstacles.md) 2.14,
[stages.md](stages.md)), so they take a place in a round's focus like any other skill
(`"practice": true` in `src/data/skills.json`).

| ID | Skill | Levels 1 / 2 / 3 | Needs | Stage (step) |
| --- | --- | --- | --- | --- |
| `weight` | Compare weights | the stage's levels 0 / 1 / 2 | `order-size` | workbench (`weigh`) |
| `capacity` | How much fits in | 0 / 1 / 2 | `length` | workbench (`pour`) |
| `solids` | Solids: ball, cube, cylinder | 0 / 1 / 2 | `shapes` | building corner (`solids`) |
| `money` | Pay with coins | 0 / 1 / 2 | `numerals`, `count` (level 3) | machine (`money`) |
| `clock` | Full hours on the clock | 0 / 1 / 2 | `numerals` (level 3) | bus stop (`clock`) |
| `difference` | How many more (how many get none) | 0 / 1 / 2 | `compare-sets`, `one-to-one` | button box (`diff`); also on a bridge: the ladder bridge, 2 more / 2 or 3 more or fewer / 1–3 more or fewer with the digit on the flag (`slope-diff`, [obstacles.md](obstacles.md) 3.10) |
| `estimate` | Guess about how many | 0 / 1 / 2 | `subitize`, `five-frame` | button box (`guess`) |
| `pattern-copy` | Copy a pattern | 0 / 1 / 2 | `pattern` | bead chain (`copy`) |
| `pattern-transfer` | Make a pattern again with other things (animals for beads) | 0 / 1 / 2 | `pattern-copy` | bead chain (`transfer`) |
| `first-then` | What comes first, what then | 0 / 1 / 2 | `ordinal` | toy room (`order`) |

The stages speak German, English and Nepali.

### Observed, not a task

| ID | Skill | Source | Where | What the game records |
| --- | --- | --- | --- | --- |
| `route` | Plan and compare routes | 6.6, 8.11, 15.6 | the map | Which route the child takes at a choice, compared with their level on the short route's skill. Already built into the generator. |

## 4. Prerequisites: one tree

Every skill hangs under one root, `sort`. An arrow means "comes before"; a thick arrow marked
"level 3" is a brake for a harder skill: the skill before must be at level 3. The magic machine
(`transform`) is not in the tree: it is a tool and comes only with an obstacle the child has
learned without it.

```mermaid
graph LR
  sort[sort] --> subitize[subitize]
  sort[sort] --> oneToOne[one-to-one]
  sort[sort] --> shapes[shapes]
  sort[sort] --> pattern[pattern]
  sort[sort] --> orderSize[order-size]
  oneToOne[one-to-one] --> count[count]
  shapes[shapes] --> position[position]
  position[position] --> symmetry[symmetry]
  orderSize[order-size] --> length[length]
  count[count] --> numerals[numerals]
  count[count] --> numeralSet[numeral-set]
  count[count] --> compareSets[compare-sets]
  count[count] --> complete[complete]
  count[count] --> numberSequence[number-sequence]
  count[count] --> matchSets[match-sets]
  count[count] --> takeAway[take-away]
  count[count] --> oneMore[one-more]
  oneMore[one-more] --> double[double]
  count[count] --> share[share]
  compareSets[compare-sets] --> share[share]
  compareSets[compare-sets] --> conserve[conserve]
  subitize[subitize] --> matchSets[match-sets]
  compareSets[compare-sets] ==>|level 3| chance[chance]
  matchSets[match-sets] --> chance[chance]
  complete[complete] --> fiveFriends[five-friends]
  numberSequence[number-sequence] --> ordinal[ordinal]
  numberSequence[number-sequence] ==>|level 3| countBack[count-back]
  fiveFriends[five-friends] --> fiveFrame[five-frame]
  matchSets[match-sets] ==>|level 3| fiveFrame[five-frame]
  fiveFriends[five-friends] --> split[split]
  complete[complete] --> split[split]
  split[split] --> tenFriends[ten-friends]
  pattern[pattern] ==>|level 3| patternError[pattern-error]
  orderSize[order-size] -.-> weight[weight]
  length[length] -.-> capacity[capacity]
  shapes[shapes] -.-> solids[solids]
  numerals[numerals] -.-> money[money]
  count[count] -.->|level 3| money[money]
  numerals[numerals] -.->|level 3| clock[clock]
  compareSets[compare-sets] -.-> difference[difference]
  oneToOne[one-to-one] -.-> difference[difference]
  subitize[subitize] -.-> estimate[estimate]
  fiveFrame[five-frame] -.-> estimate[estimate]
  pattern[pattern] -.-> patternCopy[pattern-copy]
  patternCopy[pattern-copy] -.-> patternTransfer[pattern-transfer]
  ordinal[ordinal] -.-> firstThen[first-then]
```

A dotted arrow leads to a practice skill: the question gate plays it.

**Rule for the generator** (`src/core/skills.js`, checked by `checkTree`):

- A new child has only `sort` open, at level 1. There is no start level from the parents and no
  age: what the child can do is measured in play, and tasks always start easy.
- A skill opens once the child has shown every skill before it: **level 2**, or **three clean
  tasks** of it (no help, first try; also on one day). So the next branch opens on the day the
  child shows it, while moving up a level still takes two days. A thick arrow needs level 3.
- A skill the child has played stays open.
- A round works on a few open skills at once (`focusSkills`, three): those below their top level
  with the fewest tasks so far, then those nearest the root. Villages and short routes take them;
  detours take any open skill the child has played; learned levels come back whatever the focus.

Why `numeral-set` and `number-sequence` need only `count`, not `numerals`: the locker wall, the
only obstacle for `numerals`, needs sound. On a device without a voice `numerals` is never asked,
and both skills would stay closed for ever.

Money and the clock do need `numerals`. So `numerals` names a stand-in in `skills.json`
(`"quiet": "numeral-set"`, the digit and its things, which is seen, not heard): on a device without
a voice, where `numerals` cannot be played, money opens when `numeral-set` has reached level 2 and
the clock when it has reached level 3 (`isSkillOpen` with `canPlay`, from the generator's catalog).
With a voice nothing changes: `numerals` itself must be shown.

**Bridge skills.** Shapes, pattern, order by size, position, length, number sequence, chance and
symmetry are played only on bridges, and eleven village skills wait on them. So a round does not
leave bridges to the stretch: from three tasks on, outside the first rounds, a round whose stretch
is not a bridge lays one bridge on the way at the child's level, with no way round it, while a
bridge skill is in the bridges' focus or has a learned level that is due. A learned level of a
bridge skill comes back on that bridge (core/generator.js).

**One skill, two automats.** `numeral-set` is played at the automatic door (`match-numeral`) and at
the balance automat (`weigh-numeral`). They share one level on purpose: a level
names a step of the skill, and each automat makes that step in its own way.

| Level | Door: as many balls as the digit | Balance: the weight with the right digit |
| --- | --- | --- |
| 1 | 1–5, the display as a die | 1–3, the weights show their dots |
| 2 | 2–6, the display as a die | 3–6, bare digits, shuffled, two weights for one amount |
| 3 | 4–10, rows of five, covered tube: only the digit and the counter | 6–9, two or three weights |

The door asks for bigger numbers, the balance for a second step (two or more weights). When the report
shows a child stuck on one of the two, change that automat's level table, not the level.

## 5. Deferred to a later version

These suit the age group but are not needed for the first worlds. Most fit the same places.

| Source | Topic | Why later |
| --- | --- | --- |
| 1.5, 1.10–1.13 | Two-digit numbers, number line, comparing and sorting digits | Needs `numerals` and `number-sequence` first; a number line needs its own view. |
| 2.2, 2.16, 2.17 | Seeing larger sets in parts, grouping, spread-out sets | Grow out of `subitize`, `compare-sets` and `five-frame`; can become their level 3 later. Ordering three sets (2.9) is level 3 of the jar automat. |
| 3.4–3.6, 3.8–3.10, 3.12 | "One more", neighbours, distances, equal groups, even and odd, doubles, skip counting | Good later gate and bridge tasks once `split` and `five-frame` work. One more and one less, doubles and taking away are asked at the question gate (`gate.one-more`, `gate.double`, `gate.take-away`); one more and one less, and x more and x fewer, also on the ladder bridge (`slope-one`, `slope-diff`). |
| 4.4, 4.5, 4.7, 4.9, 4.10 | Patterns with two features, growing patterns, comparing patterns, making patterns | Next steps after `pattern-error`; growing patterns fit a bridge well. |
| 5.3, 5.4, 5.8, 5.9 | Common properties, differences, different sortings, categories | Extensions of `sort`. |
| 6.4–6.13 | Copy layouts, grids, mazes, rotation, mirror images, puzzles | Need new views (grid, puzzle); a maze could become a region obstacle. |
| 7.2, 7.5–7.13 | Shape properties, composing shapes, symmetry, area, solids | Extensions of `shapes`; symmetry is the butterfly bridge (`symmetry`). |
| 8.2–8.5, 8.7–8.10 | Combining clues, elimination, conditions, if-then, contradictions, rules from examples | Fun as "which key opens the gate" tasks, but mostly 5–6 and harder without words. |
| 9.1–9.3, 9.6 | Combinations (hats and shirts) | Possible as dressing up the child's character; not core math for version 1. |
| 10.3–10.10 | Measuring with units, area, volume, weight, measuring errors | Partly needs real objects (see the list's own note); `order-size` covers the start. |
| 11.1–11.5 | Time order, before and after, duration | Fits the story (morning, evening) but is not about number. |
| 12.1–12.6 | Picture tables and simple data | Later, for 5–6 year olds; could use what the child collected in a round. |
| 13.1–13.4, 13.6 | Certain, possible, impossible; more likely | Built as the ball bridge (`chance`); 13.6 and more not yet. |
| 14.1–14.9 | Instructions, robot steps, debugging steps | A good later task type ("lead the beetle with arrows"), needs its own view. |

## 6. Left out

**Too advanced for 4 to 6:**

| Source | Topic | Reason |
| --- | --- | --- |
| 1.16, 1.17, 3.11 | Tens and ones, place value, numbers ending in 3 | Place value is school content and needs two-digit reading. |
| 9.4, 9.5 | Listing combinations in order, hidden constraints | Systematic enumeration is beyond most children under 6. |
| 8.6 | Necessary versus sufficient conditions | Too abstract to show without words. |
| 13.5 | Not over-reading small samples | Needs an understanding of chance that young children don't have yet. |

**Needs speaking, reading or explaining:**

| Source | Topic | Reason |
| --- | --- | --- |
| 1.3 | Say the number word | The child would have to speak; `numerals` covers the same idea the other way round (the game speaks, the child taps). |
| 4.6 | Describe the rule of a pattern | Choosing a rule like "always alternating" needs words; finding errors (`pattern-error`) shows the rule instead. |
| 5.7 | Form categories and justify them | The justification needs words; the sorting part is in `sort`. |
| 8.1 | Check if a statement is true | A statement has to be read or understood as a sentence. |
| 15.7, 16.7 | Justify a solution, explain what was found | Needs speech. |

**Chapters 15 and 16 are ways of thinking, not tasks.** They are not built as task types.
The game can observe some of them from what it already records (mistakes, help level, timing,
route) and later show them in the parent report, without changing levels:

| Source | Behaviour | Signal in the game |
| --- | --- | --- |
| 15.1, 16.1 | Looks before acting | Time before the first drag, compared with the child's usual time. |
| 15.5, 15.10, 16.5 | Learns from feedback | After a mistake, the next try changes one thing instead of a new random pick. |
| 14.8, 15.11 | Tries systematically | Choices are tried in order rather than repeated. |
| 16.4 | Knows versus guesses | Very fast taps with mistakes versus calm, correct choices. |
| 15.6, 16.2 | Compares ways, picks a plan | `route`: which way the child takes at a choice. |
| 15.8, 16.8 | Transfers to a new situation | A skill solved cleanly in a task type the child has not seen before. |
| 16.3, 16.6 | Watches progress, checks the result | Takes a piece out of the machine again before pressing the button. |

## 7. The data

- `src/data/skills.json`: one entry per skill, with `maxLevel`, `nameKey` and `needs` (the skills
  before it and the level each must reach, 2 or 3); `tool: true` for the magic machine.
- `src/data/lang/*.json`: a `parent.skill.<id>` name for each skill.
- Task types declare their skills and obstacles (`skills`, `obstacles`; see [architecture.md](architecture.md)).
