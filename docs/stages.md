# slides&ice: Stages

The question gate ([obstacles.md](obstacles.md), 2.14) asks its question on a **stage** or on a
**practice sheet**. A stage is a small scene with no story and no characters: the game's own voice
asks, and the stage plays out what every answer does. There are eight stages, in `src/stages/`;
the sheets are in `src/sheets/`. How they look and react is in [ux-guide.md](ux-guide.md),
section 6; how an answer counts is in [learner-model.md](learner-model.md), section 7.

| Stage | Id | Skills it plays in the game |
| --- | --- | --- |
| Cookie tray | `cookies` | count, compare sets, one to one, taking away, one more and one less, sharing, completing, friends of five and ten |
| Button box | `buttons` | at a glance, amounts stay the same, five and ten as structure, the difference, estimating |
| Bus stop | `bus` | number sequence, counting back, the clock |
| Machine | `machine` | numerals, money |
| Toy room | `toyroom` | ordinal, position, first and then |
| Bead chain | `beads` | patterns, copying and moving a pattern |
| Building corner | `blocks` | symmetry, chance, solids |
| Workbench | `workbench` | shapes, ordering by size, length, weight, capacity |

The sheets play the skills no stage plays: sorting, doubling, the pattern mistake, matching sets,
numerals with sets, splitting and the magic machine.

## 1. How the game uses a stage

1. The gate (`src/scenes/GateScene.js`) asks for one main question of one skill
   (`openGateQuestions({ items })` in `src/gate/questions.js`).
2. `src/core/stages.js` decides on which stage the skill plays and makes the tasks for the
   child's level (`stageTasks`, from `src/data/stages.json`). Where no stage plays the skill or the
   stage does not speak the child's language, the sheets ask instead.
3. `src/gate/stage.js` loads the stage and plays the tasks on it (`tasks`, `onAnswer`, `signal`,
   `silentRight`, `hints`). The stage reports every answer; `stageResult` turns it into a result for
   the learner model.
4. The way back at the top left stops the stage at once; the gate stays shut.

### On a screen held upright

The picture of a stage is 1280 x 720. Held upright, it shows only the part a question uses
(`PARTS` in `src/stages/src/practice/upright.js`, one entry for each step), and the number cards stand
above it in rows of five. The cookie tray lays its plates below each other instead. A step
that is not listed shows the whole width: measure a new step at every level and add its part when it
is narrower. When the device is turned in the middle of a question, the stage lays itself out again.

### Which skill plays what

`src/data/stages.json`. For each of the game's levels: the steps of the cookie tray, asked in turn,
and how many cookies. The stage lays the cookies out itself before each question.

| Skill | Steps of the cookie tray | Cookies by level |
| --- | --- | --- |
| `count` | how many on the red plate (`count`) | 2–3, 2–5, 4–6, 6–10, 6–10 |
| `compare-sets` | the same or not (`same`), where more or fewer (`compare`) | 3–5, 3–6, 4–8 |
| `one-to-one` | as many on blue as on red (`match`) | 2–3, 3–5, 4–5 on red |
| `take-away` | a bird takes one (`take`), how many are left on the tray (`left`) | 3–5, 4–7, 5–10 |
| `one-more` | first how many, then one rolls under the cover (`add`) or a bird takes one (`take`), then how many now | 2–4, 3–6, 4–9 |
| `share` | can both plates get the same number (`share`) | 3–6, 4–8, 6–10 |
| `complete` | how many more fit on the plate of five (`fill5`); level 4 of ten (`fill10`) | 5; 10 |
| `five-friends` | how many more fit (`fill5`), how many under the cover (`hidden5`) | 5 |
| `ten-friends` | the same with ten (`fill10`, `hidden10`) | 10 |

The other seven stages share one frame, `src/stages/src/practice/kit.js` (the workbench has its own
copy of it). For each of the game's levels: the steps, and `at`, the stage's own level (0 to 2) for
those steps, which sets the numbers and how much is shown.

| Skill | Stage | Steps | Stage level by game level |
| --- | --- | --- | --- |
| `subitize` | button box | how many did you see (`glance`) | 0, 1, 2 |
| `conserve` | button box | still the same after one row spreads out (`keep`) | 0, 1, 2 |
| `five-frame` | button box | how many in the frame of ten (`fives`) | 0, 1, 2 |
| `number-sequence` | bus stop | where does the bus stop, forwards (`path`) | 0, 1, 1 |
| `count-back` | bus stop | the same, backwards (`path`, level 2) | 2, 2, 2 |
| `numerals` | machine | press the numeral (`numeral`) | 0, 1, 2 |
| `ordinal` | toy room | the ball into the n-th wagon (`ordinal`) | 0, 1, 2 |
| `position` | toy room | on, under, beside (`where`), in front, behind (`front`, from level 2), left, right (`side`) | 0, 1, 2 |
| `pattern` | bead chain | the next bead (`next`), the gap (`gap`, from level 2), long patterns and the part that repeats (`long`, `core`, level 3) | 0, 1, 2 |
| `shapes` | workbench | which block fits the hole (`fit`), put a shape together (`compose`, from level 2) | 0, 1, 2 |
| `order-size` | workbench | a staircase of boards (`order`) | 0, 1, 2 |
| `length` | workbench | which board reaches across (`reach`), how long is it (`measure`) | 0, 1, 2 |
| `symmetry` | building corner | the half that makes the picture whole (`mirror`) | 0, 1, 2 |
| `chance` | building corner | can a marble roll there, which cup gets more (`chance`) | 0, 1, 2 |

### Practice skills

Ten skills have no automat of their own; the gate asks them on their stage: weight and capacity
(workbench), solids (building corner), money (machine), the clock (bus stop), the difference and
estimating (button box), copying and moving a pattern (bead chain), first and then (toy room).
They are `"practice": true` in `src/data/skills.json` and hang in the skill tree like the others.

### No question twice

A question is never asked twice in one visit: on the cookie tray the game makes every question
(`stageTasks`) and makes a new one from the nearest level when one was asked already; the other
stages make their tasks themselves and `kit.fresh` (`freshTask` in
`src/stages/src/practice/plan.js`) makes a task again that the visit already had. The sheets do the
same (`makeSheet` in `src/sheets/session.js`). `test/visits.test.js` checks it for every skill and level.

Across visits and rounds, the sheets and the cookie tray also put the questions of the last visits
last (`learner.asked`, `src/core/asked.js`): of the new ones of the level, one not asked lately
comes first. The other stages do not keep that yet.

### Trying it

In a real round, only at the question gate (parents: "one obstacle on its own" on the parent page,
the question gate). For the browser tests and debugging, `__gate.probe({ skill, level, scene })`
in the browser console opens the stage for that skill, or with a scene the sheets of that scene.
No address and no page of the game opens it. The browser test `cookieTray` plays a counting
question on the cookie tray; `sheetProbes` plays every sheet.

## 2. Code

```
src/gate/           the question gate's questions: a stage or the sheets over the map (questions.js, stage.js, stage.css)
src/core/stages.js  which stage plays which skill; tasks and results (data: src/data/stages.json)
src/stages/
  content/lang/     per language: grammar (for the speech engine) and number words
  content/characters.js   the voices the speech engine chooses from
  src/core/         languages, stage-point.js (reads the finger however the page is turned),
                    targets.js (where a dragged thing goes)
  src/stage/        marks.js (the tick and the cross for the whole game), speech.js, voices.js
  src/practice/     the cookie tray (cookie-stage.js), kit.js and levels.js that the other stages
                    share, plan.js
  src/<stage>/      stage.js (the scene), plan.js (its tasks), lines/<code>.js (what it says)
  fonts/            Fredoka, the stages' font
  test/             node --test: npm run test:stages
src/sheets/         the practice sheets: types/ (one per skill), scenes/ (everyday scenes),
                    sheet.js (one sheet), session.js (which sheets, none twice), lang/
```

## 3. Languages

The stages speak German, English and Nepali; every line is written in its language, not
translated word for word (Nepali puts the verb last, so its questions are checked by their
question word: कति, कुन, कहाँ, के). Each stage has one file per language in
`src/stages/src/<stage>/lines/<code>.js` and one line per language in `lines.js`; number words and
grammar are in `src/stages/content/lang/<code>/`. The stages' code never names a language: a test
fails if a script names `en` or `de` or imports one language's files directly.

Adding a language: add it to `LANGUAGES` in `src/stages/src/core/languages.js`, copy a folder in
`content/lang/` and write it in the language, add `lines/<code>.js` for every stage. The tests list
what is missing. The game's own lines are in `src/data/lang/` ([architecture.md](architecture.md), 4.4).

## 4. The stages one by one

What each stage asks and what it shows after an answer. A question is one sentence in each language.

Where a question is about a place ("the plate circled"), a red ring shows it on the cookie tray, the workbench and the stages built with `practice/kit.js`. The ring blinks as long as the question is being spoken and goes when it ends. On the cookie tray, when the child waits about twice as long as usual, it comes back for three quick blinks together with the pulsing buttons.

### The cookie tray (`cookies`, `src/stages/src/practice/`)

It has **no story and no characters**, but a living stage: a tray of cookies, a red plate and a blue plate. The game's own voice asks; the stage shows what every answer does, then the cookies are counted and the result is said. Nobody says "wrong", and there is no extra correction: the consequence on the stage and the result said aloud are the correction.

**For a change** a run lays out apples, strawberries or grapes instead of cookies (`THINGS` and `thingFor` in `plan.js`, picked anew each run). The math and the steps stay the same; only the picture and the word in the lines change (`linesFor(lang, thing)` in `lines.js`; German minds the gender: "Eine kommt dazu."). Only cookies come in other geometric shapes.

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| count | `count` | How many cookies are on the red plate? / Wie viele Kekse liegen auf dem roten Teller? (the plate circled) | The child picks a number card, then counts with a tap anywhere: each tap makes the next cookie blink and its number sound. Nothing says "tap anywhere": a white tapping finger pulses in the sky until the first tap. |
| same | `same` | Are there the same number of cookies on both plates? / Sind auf beiden Tellern gleich viele Kekse? (both plates circled) | The plates stand side by side as two equal grids; a red and a blue cookie in the same place are a pair and get a dark ring; cookies without one glow. |
| compare | `more` or `fewer` | Where are there more (fewer) cookies? / Wo sind mehr (weniger) Kekse? (both plates circled) | The pairs again. Skipped when both plates hold the same. More and fewer are two skills. |
| match | `match` | Put just as many cookies on the blue plate. / Leg genauso viele Kekse auf den blauen Teller. | After the tick: too many, and the extra blue cookies glow and roll back to the tray; too few, and a dashed empty spot shows on blue for each missing cookie while the child goes on. |
| left | `left` | How many cookies are still on the tray? / Wie viele Kekse liegen noch auf dem Tablett? (the tray circled) | Counted on the tray. |
| add | `add` | How many cookies are under the cover now? / Wie viele Kekse sind jetzt unter dem Deckel? (the cover circled, after a cookie is seen rolling under it) | Two steps: first the child says how many lie on the red plate (a wrong count is counted out loud; this answer does not count), then the cover comes down and one rolls under it ("Einer kommt dazu."), then the question. The cover lifts and the cookies are counted. |
| take | `take` | How many cookies are on the red plate now? / Wie viele Kekse liegen jetzt auf dem roten Teller? (the plate circled, after the bird is seen taking one) | Two steps, as with `add`: first how many lie on the red plate, then a bird flies off with one cookie ("Ein Vogel hat einen weggenommen."), then the question; then counted. |
| fill5, fill10 | `fill5`, `fill10` | How many more cookies fit on the red plate? / Wie viele Kekse passen noch auf den roten Teller? (the red plate circled) | Two steps: first how many lie on the red plate (as with `add`, this answer does not count), then how many more fit. Fives and tens: some cookies lie on the red plate, a frame of 5 (or 10) numbered places. The stage lays as many as the child said: too few leaves numbered places free, which it then fills; too many, and the cookie that has no place left glows and rolls back. Result: "Drei und zwei sind fünf." |
| hidden5, hidden10 | `hidden5`, `hidden10` | How many are still under the cover? / Wie viele sind noch unter dem Deckel? (the cover circled) | Two steps: first how many lie on the red plate, then the question. The red plate is full (5 or 10), the cover comes down, and some cookies come out onto the blue plate. The cover lifts and the cookies under it are counted. |
| share | `share` | Do both bears get the same number when you share out all the cookies? / Bekommen beide Bären gleich viele, wenn du alle Kekse verteilst? (plain words: not "fairly" / "gerecht", and not "gleich verteilen", which also means "share soon"; "all", or a child can always say yes: two and two, one left over) | A bear sits behind each plate, so it is seen who the cookies are for. Yes: the child shares, then the stage lays them out pair by pair. No: the stage tries silently, one on red, one on blue, the laser dot on each cookie. An odd number leaves one cookie glowing on the tray. |

Each question is one sentence per language (`src/stages/src/practice/lines/<code>.js`). The words stay those of a preschool child: short sentences, no words like "partner" or "fair"; where no simple sentence exists, the stage shows it instead of saying it.

### The button box (`buttons`, `src/stages/src/buttons/`)

A table with a tin of buttons, a frame of ten, two rows of buttons, a row of bears with ice creams, and a glass jar. The game's voice asks; the stage shows how many there really are. It trains seeing amounts: at a glance, in rows of five, the same after spreading out, the difference and a guess.

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| glance | `glance` | How many buttons did you see? / Wie viele Knöpfe hast du gesehen? | The lid of the tin opens for a moment and closes. The child picks a number card; the lid opens and the buttons are counted. Result: "Vier Knöpfe." |
| fives | `fives` | How many buttons are in the frame? / Wie viele Knöpfe liegen im Kasten? | A frame of two rows of five, filled from the top left, shows for a moment; a cloth slides over it. The cloth goes away and the buttons are counted. Result: "Fünf und zwei. Sieben Knöpfe." |
| keep | `keep` | Are there the same number of buttons at the top and at the bottom? / Sind oben und unten gleich viele Knöpfe? or: Are there more buttons in the long row? / Sind in der langen Reihe mehr Knöpfe? (tick or cross) | Two rows, each red button above a blue one; then one row spreads out. Asked one of two ways, so the tick is not always the answer. The buttons slide back into pairs, joined by a line. Result: "Sechs rote und sechs blaue Knöpfe. Gleich viele." |
| diff | `diff` | How many bears get no ice cream? / Wie viele Bären bekommen kein Eis? (not "how many more", which is too hard at four to six) | A row of bears; the ice creams slide in, one under each bear, until there are none left. Hint: each ice cream goes up to its bear and the bears without one glow. Then the bears without one are counted. The result says it both ways: "Ein Bär hat kein Eis. Es ist ein Bär mehr als Eis." |
| guess | `guess` | How many buttons are in the jar? / Wie viele Knöpfe sind im Glas? (no "ungefähr": a word many children of four do not know; the cards are far apart, so the nearest one is the answer) | A jar of buttons for two and a half seconds, then a cloth. Cards like 5, 10, 15, 20; the card nearest to the real number fits. The buttons are poured out in rows of five and counted in fives. Result: "Sechzehn Knöpfe. Ungefähr fünfzehn." |

### The bus stop (`bus`, `src/stages/src/bus/`)

A road with numbered stops, a yellow bus and a big clock. It trains the number path, counting on and the clock.

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| path | `path` | Where does the bus stop if it goes three stops on? / Wo hält der Bus, wenn er drei Haltestellen weiterfährt? | The child taps a stop. The bus drives stop by stop; each stop it reaches gets its count of stops over it, and the voice counts on from the stop where the bus started ("drei, vier, fünf"; backwards "fünf, vier, drei"). A wrong stop glows. Result: "Zwei und drei weiter ist fünf." |
| clock | `clock` | Set the clock to three o'clock. / Stell die Uhr auf drei Uhr. | The child taps an hour; the hour hand turns there, always forward. At the bus's hour the bus comes; at another hour the stop stays empty, then the hand turns on and the bus comes. Result: "Drei Uhr. Der Bus kommt." |

Only full hours; the minute hand stands at twelve.

### The machine (`machine`, `src/stages/src/machine/`)

A big red vending machine. It trains numerals and money. Both are conventions; the machine uses them and shows the consequence, without a character.

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| numeral | `numeral` | Press the three. / Drück die Drei. | Compartments with a button each. The button pressed opens its own compartment and its thing drops into the tray. A wrong button's thing glows; the laser dot shows the right button, its thing drops too. Result: "Das ist die Drei." |
| money | `money` | Put in three cents. / Wirf drei Cent ein. (the amount is said, so a child who cannot read the label yet knows what to pay) | A price on the label, coins on the floor. Each coin dragged to the slot (or tapped) goes in; the display adds up. With the tick the machine decides: too little and the display glows, nothing comes out, then the missing coins go in; too much and the thing comes and the rest rolls back, glowing. Result: "Neun Cent. Genau so viel steht auf dem Schild." |

### The toy room (`toyroom`, `src/stages/src/toyroom/`)

A table, boxes, baskets, a toy train and clothes to put on. The game's voice asks; the ball lands where the child puts it, and the world shows whether that is the place asked for. It trains where things are, left and right, the order in a row and what comes first.

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| where | `where` | Put the ball under the table. / Leg den Ball unter den Tisch. | The ball goes where the child put it. If that is not the place asked for, it glows and wobbles, the laser dot shows the right place, and the ball goes there. Result: "Der Ball liegt unter dem Tisch." |
| front | `front` | Put the ball behind the red box. / Leg den Ball hinter die rote Kiste. | As above; a ball behind a box is half hidden by it, a ball in front of it covers its lower edge. Result: "Der Ball liegt hinter der roten Kiste." |
| side | `side` | Put the ball in the left basket. / Leg den Ball in den linken Korb. | Baskets in a row, seen from the child: the child's own left and right. As above. Result: "Der Ball liegt im linken Korb." |
| ordinal | `ordinal` | Put the ball in the third wagon. / Leg den Ball in den dritten Wagen. | A toy train. The ball goes into the wagon chosen; the wagons are counted from the engine ("Erster, zweiter, dritter."); a wrong wagon's ball glows and moves on. Result: "Der Ball ist im dritten Wagen." |
| order | `order` | What do you put on first? / Was ziehst du zuerst an? (then: What do you put on next? / Was ziehst du dann an?) | Getting dressed, which every child knows. Level 0: a bare foot, a sock and a shoe; level 1: a bear, a sweater and a jacket; level 2: also a T-shirt. The child chooses the cards in order and they go into numbered slots; then the clothes go on in that order. A piece that belongs under something already worn does not go on: it stops there and falls to the floor. Then again in the right order. Result: "Erst die Socke, dann der Schuh." |

No line states a rule that is not always true: the results say only where this ball is and in which order these clothes went on.

### The bead chain (`beads`, `src/stages/src/beads/`)

A wire with big beads on a light table. The game's voice asks; the chain shows what really comes. It trains patterns. Patterns are judged by prediction: the stage carries the chain on itself.

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| sort | `sort` | Which box does the bead go in? / In welche Kiste gehört die Perle? | Beads come one by one; the child drags each to a box or taps the box. A bead in the wrong box jumps out, glows and goes to its own box. Result: "Jede Perle liegt in ihrer Kiste." |
| copy | `copy` | Make the same chain at the bottom. / Mach unten die gleiche Kette. | A chain on top, an empty wire below; each bead tapped goes on the next place. Then a bead that differs glows, falls off and the right one comes. |
| next | `next` | Which bead comes next? / Welche Perle kommt als Nächste? | The chain with an empty place at its end. A wrong bead glows and falls off, the right one comes; then the chain goes on to the end of its part. The result reads the chain out ("Rot, blau, rot, blau."). |
| gap | `gap` | Which bead is missing in the gap? / Welche Perle fehlt in der Lücke? | An empty place in the chain; as with next. |
| long | `long` | as next | Longer parts: ABC, AABB, ABCD. |
| transfer | `transfer` | Which animal comes next? / Welches Tier kommt als Nächstes? | A chain of beads on top; under each bead a place for an animal, joined to it by a dotted line. The first whole part of the pattern is given (each colour has its animal), then the child taps the animal for the lit place. A wrong animal goes away and its place waits again. Result: "Jetzt haben die Tiere das gleiche Muster wie die Perlen." |
| core | `core` | Which part comes again and again? / Welches Stück kommt immer wieder? | Three cards: the part, one bead too short, one too long. The chosen card is laid again and again under the chain; where it does not match, the beads glow. The result reads the chain in parts ("Rot, blau. Rot, blau. Rot, blau."). |

### The building corner (`blocks`, `src/stages/src/blocks/`)

A light table with a ramp, a tower, a mosaic with a mirror line and a marble run. It trains solids, symmetry and chance.

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| solids | `solids` | What rolls down the ramp? / Was rollt die Rampe runter? Level 1: What stays on top of the tower? / Was bleibt oben auf dem Turm liegen? | The chosen block is put on top of the ramp or the tower: a ball or a roll rolls away, a cube or a pyramid stays. A wrong choice glows; then the right block is tried. Result: "Die Kugel rollt runter." / "Der Würfel bleibt liegen." (only this block, here) |
| mirror | `mirror` | Which half makes the picture whole? / Welche Hälfte macht das Bild ganz? | Half a mosaic left of a dashed mirror line; cards with halves to choose. The chosen half is laid on the right; where it does not meet the left half in the mirror, its cells glow. Then the right half. Result: "Jetzt passen beide Hälften zusammen." |
| chance | `chance` | Can a marble roll into the blue cup? / Kann eine Kugel in den blauen Becher rollen? (tick or cross). Level 2: Which cup do more marbles roll into? / In welchen Becher rollen mehr Kugeln? | A marble run splits into channels ending in cups; a bar may shut one way. Marbles roll one after another. Results say only what happened: "Der Weg ist zu. Keine Kugel kommt in den blauen Becher." / "In den blauen Becher sind mehr Kugeln gerollt." |

Chance is the one place where chance is shown. The order of the marbles is mixed, but the count always matches the ways (four marbles through the two ways to blue, two through the one way to red), so the result said is always true.

### The workbench (`workbench`, `src/stages/src/workbench/`)

**no story and no characters**, but a living stage. A light bench in front of a dark wall, boards, blocks and a lid with a hole. The game's own voice asks; the stage plays every answer out, then compares or counts, and the result is said. Nobody says "wrong".

| Step | Skill | Question (English / German) | What the stage shows |
| --- | --- | --- | --- |
| reach | `reach` | Which board reaches across the gap? / Welches Brett reicht über die Lücke? (the gap circled) | Two blocks with a gap, a toy car on the left one, two or three boards on the bench. The child taps a board or drags it to the gap. A board that is too short is laid over the gap, glows and tips into it; the right board is shown with the laser dot and laid over it. The car drives across. Result: "The blue board is long enough." |
| measure | `measure` | How many blocks long is the board? / Wie viele Klötze lang ist das Brett? (the board circled) | Number cards. The stage lays as many blocks from the rack along the board as the child said: too few, and the bare end of the board glows before the rest are laid; too many, and the blocks past its end glow and go back. Then the blocks on the board are counted. Result: "The board is four blocks long." |
| order | `order` | Build a staircase with the boards. / Bau eine Treppe aus den Brettern. (the shelf circled) | A shelf of three or four dashed rows numbered from the bottom, a ball on the top row, the boards lying beside it. The child drags each board to a row (or taps it, then the row; a board on a taken row swaps) and taps the tick once every row has a board. The ball rolls from the top board's left end to its right end and drops to the row below; where the board below does not stick out further, that board glows and the ball falls to the bench. Then the stage lays the staircase, longest at the bottom, and the ball rolls down step by step. Result: "The longest board at the bottom, the shortest at the top." |
| fit | `fit` | Which block fits in the hole? / Welcher Stein passt in das Loch? (the hole circled) | A lid with a hole and three blocks. The child taps a block or drags it to the hole. A wrong block lies on the rim, wobbles, glows and slides back; the right one is shown with the laser dot and sinks in. Result: "The triangle fits." The name of the shape is heard here, the hole decides. |
| weigh | `weigh` | Which is heavier? / Was ist schwerer? (both pans circled; the child taps a pan); on the top level: How many blocks must go on the empty side so that both weigh the same? / Wie viele Klötze müssen auf die leere Seite, damit beide gleich schwer sind? (the right pan circled, number cards) | A scale on a post, two pans, two blocks under the pans holding it level. After the answer the blocks slide away and the heavier side goes down; a pan chosen wrong glows meanwhile. Result: "The stone is heavier." With blocks: the stage lays as many blocks from a rack of ten (5x2) on the right pan as the child said; the scale tips, both pans are counted, blocks are added or taken back until it is level. Result: "Three and three. The scale is level." |
| pour | `pour` | Which cup holds more water? With three cups: holds the most? / In welchen Becher passt mehr (am meisten) Wasser? | Two or three cups full of water, each with a coloured rim; the child taps one. Hint: the question again (pouring would give the answer away). Then a glass comes beside each cup, all glasses alike, and every cup is poured into its own: the highest water was the most. On the top level the tallest cup holds less than a short wide one. |
| compose | `compose` | Which block fills the hole? / Welcher Stein macht das Loch voll? Top level: Which two blocks fill the hole? / Welche zwei Steine machen das Loch voll? (the hole circled; the child taps a block or drags it to the hole) | A lid with a hole made of two parts, dashed where they meet. A block that is too small goes in, and the room left beside it glows; a block that is too big does not go in and wobbles. Then the laser dot shows the right block(s), which go in. Result: "Now the hole is full." (no sentence like "two rectangles make a square": it does not always hold) |

**One scene as long as it carries the next question.** After the gap, the board lying over it is measured when its length is one of the child's measuring level: only the other boards and the car go, and the rack comes. When it is not, the bench is cleared and a new board comes. The staircase, the lid with its hole, the scale and the cups are always a new scene.

Each question is one sentence per language (`src/stages/src/workbench/lines/<code>.js`). Only the question, the number words while counting and the result are spoken.
