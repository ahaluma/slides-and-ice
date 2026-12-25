# slides&ice: Automats and Bridges

Every obstacle of the game, one by one: what the child sees and does, which skill it trains,
what changes from level to level, how a mistake shows, how Piko helps, and where the code is.
It describes the game as it is built now; the numbers come from `src/data/tasks/*.json`. The
rules every obstacle follows are in [ux-guide.md](ux-guide.md); how levels move is in
[learner-model.md](learner-model.md). When an obstacle changes, change its section here too.

German names (as on the parent page) are in brackets.

---

## 1. Overview

There are two kinds of obstacles:

- **Automats** stand inside a village (a node of the map). The village's door stays shut until
  the automat is solved; then the door opens and the child and Piko slide down the slide behind it.
- **Bridges** are an edge of the map. The bridge itself is the obstacle: its deck is broken or
  missing, and the task builds the deck. When it is whole, both cross and slide on the far bank.

| Obstacle | Kind | Skill (`skills.json`) | Task type | Checks | Levels |
| --- | --- | --- | --- | --- | --- |
| [Automatic door](#21-automatic-door-automatische-tür) | automat | `count`, `numeral-set`, `complete` | `match-amount`, `match-numeral`, `complete-amount` | button | 5 / 3 / 4 |
| [Flash window](#22-flash-window-blitzfenster) | automat | `subitize` | `flash-amount` | piece | 3 |
| [Two funnels](#23-two-funnels-zwei-trichter) | automat | `split`, `five-friends` | `two-funnels`, `funnel-five` | button | 4 / 3 |
| [Sorting automat](#24-sorting-automat-sortier-automat) | automat | `sort` | `sort-pieces` | piece | 3 |
| [Balance automat](#25-balance-automat-waagen-automat) | automat | `numeral-set` | `weigh-numeral` | piece | 3 |
| [Locker wall](#26-locker-wall-schließfächer) | automat | `numerals` | `locker-numeral` | piece | 3 |
| [Change automat](#27-change-automat-wechsel-automat) | automat | `five-frame` | `change-five` | button | 3 |
| [Knocking automat](#28-knocking-automat-klopf-automat) | automat | `count` | `count-knocks` | button | 5 |
| [Parcel train](#29-parcel-train-paket-zug) | automat | `ordinal` | `ordinal-wagon` | piece | 3 |
| [Lift automat](#210-lift-automat-aufzug-automat) | automat | `count-back` | `count-down` | piece | 3 |
| [Egg automat](#211-egg-automat-eier-automat) | automat | `five-friends`, `ten-friends` | `egg-five`, `egg-ten` | piece | 3 / 3 |
| [Jar automat](#212-jar-automat-behälter-automat) | automat | `compare-sets` | `compare-jars` | piece | 3 |
| [Plug automat](#213-plug-automat-stecker-automat) | automat | `numeral-set` | `plug-numeral` | piece | 3 |
| [Question gate](#214-question-gate-fragetor) | automat | `one-to-one`, `take-away`, `one-more` (also the ladder bridge), `share`, `conserve`, `double`, `match-sets`, `pattern-error`, and the practice skills (weight, capacity, solids, money, clock, difference, estimate, pattern-copy, pattern-transfer, first-then) | `gate.<skill>` | button | 3 |
| [Plank bridge](#31-plank-bridge-plankenbrücke) | bridge | `pattern`, `number-sequence` | `pattern-row`, `number-row` | piece | 3 / 3 |
| [Seesaw bridge](#32-seesaw-bridge-wippenbrücke) | bridge | `compare-sets` | `balance` | live | 3 |
| [Ladder bridge](#310-ladder-bridge-leiterbrücke) (a drawbridge) | bridge | `one-more`, `difference` | `slope-one`, `slope-diff` | live (level 1), the pin (from level 2) | 3 / 3 |
| [Stone bridge](#33-stone-bridge-steinbrücke) | bridge | `shapes` (+ `transform`) | `shapes` | piece | 3 |
| [Building-plan bridge](#34-building-plan-bridge-bauplanbrücke) | bridge | `position` | `position` | piece | 3 |
| [Butterfly bridge](#39-butterfly-bridge-schmetterlingsbrücke) | bridge | `symmetry` | `symmetry` | piece | 3 |
| [Ball bridge](#35-ball-bridge-kugelbrücke) | bridge | `chance` | `chance` | piece | 3 |
| [Stairs bridge](#36-stairs-bridge-treppenbrücke) | bridge | `order-size` | `order-size` | piece | 3 |
| [Board bridge](#37-board-bridge-brettbrücke) | bridge | `length` | `compare-length` | piece | 3 |
| [Pier bridge](#38-pier-bridge-pfeilerbrücke) | bridge | `split` | `plank-pair` | piece | 4 |
| [Magic machine](#4-the-magic-machine-zaubermaschine) (colour and form) | tool at the stone bridge | `transform` | (on top of `shapes`) | – | 3 |
| [Minus-1 machine](#41-the-minus-1-machine-minus-1-maschine) | tool at the lift and the stairs bridge | `transform` | (on top of `count-down`, `order-size`) | – | 1 |
| [Plus-1 machine](#42-the-plus-1-machine-plus-1-maschine) | tool at the plank bridge with numbers | `transform` | (on top of `number-row`) | – | 1 |

**Checks** (`checks` in `src/data/obstacles.json`) says when the obstacle looks at the answer
(the question gate: when the questions are done):
`button` when the child presses the button (it decides when it is done), `piece` the moment a
piece goes in, `live` all the time (the seesaw).

The skill tree (`src/data/skills.json`, see [skills.md](skills.md), section 4): every skill hangs under one
root, `sort`. A skill opens once the child has shown every skill it needs: level 2 or three clean
tasks of it, or level 3 where the table says so (`src/core/skills.js`). No skill, obstacle or
level names an age; the age sets only how big a round may get.

| Skill | German | Needs |
| --- | --- | --- |
| `sort` | Sortieren | – (die Wurzel) |
| `subitize` | Auf einen Blick erkennen | `sort` |
| `one-to-one` | Jedem genau eins | `sort` |
| `shapes` | Formen | `sort` |
| `pattern` | Muster | `sort` |
| `order-size` | Nach Länge ordnen | `sort` |
| `count` | Zählen | `one-to-one` |
| `position` | Lage und Bauplan | `shapes` |
| `length` | Längen vergleichen | `order-size` |
| `numerals` | Ziffern erkennen | `count` |
| `numeral-set` | Ziffer und Menge | `count` |
| `compare-sets` | Mengen vergleichen | `count` |
| `complete` | Ergänzen | `count` |
| `number-sequence` | Zahlenreihe | `count` |
| `match-sets` | Gleiche Menge, anders gezeigt | `count`, `subitize` |
| `chance` | Wahrscheinlichkeit | `compare-sets` (Stufe 3), `match-sets` |
| `five-friends` | Fünfer-Freunde | `complete` |
| `ordinal` | Erster, Zweiter, Dritter | `number-sequence` |
| `count-back` | Rückwärts zählen | `number-sequence` (Stufe 3) |
| `take-away` | Wegnehmen | `count` |
| `one-more` | Eins mehr, eins weniger | `count` |
| `double` | Verdoppeln | `one-more` |
| `symmetry` | Symmetrie | `position` |
| `share` | Gerecht teilen | `count`, `compare-sets` |
| `conserve` | Mengen bleiben gleich | `compare-sets` |
| `five-frame` | Fünf und Zehn als Struktur | `five-friends`, `match-sets` (Stufe 3) |
| `split` | Zahlen zerlegen | `five-friends`, `complete` |
| `ten-friends` | Zehner-Freunde | `split` |
| `pattern-error` | Fehler im Muster finden | `pattern` (Stufe 3) |
| `transform` | Verwandeln (Zaubermaschine) | – (ein Werkzeug, nicht im Baum) |

### 1.1 What every obstacle has in common

- **The question is shown, not said.** A display, a sign, gaps in a deck, a crooked seesaw, a
  plan on a crate. Nobody speaks, except where the question can only be heard (the locker
  wall), and in the first three plays of the knocking automat.
- **The material lies right beside it**: on a high shelf where there is one place to put it, and on
  a board that hangs over the targets where there are several (bridges, sorter, two funnels,
  jar automat, parcel train), so no target lies on the way to another one. There is
  always more than needed, so a wrong answer is possible (not at the sorter: there every piece has
  its slot, and the wrong slot is the wrong answer).
- **A mistake shows with the body, never with "wrong":** balls fall back, a piece wobbles and
  jumps back, the seesaw tips, a board tips into the water. Each mistake is
  counted for the learner model.
- **No guessing through:** where a single tap or drop could be tried piece by piece (sorter,
  scale, lockers, flash window, change automat, knocking automat, plugs, parcel train, lift, egg automat), the pieces go grey and "rest" for 1.2 to
  1.5 s after a mistake (`REST_MS` in each `logic.js`).
- **Free tries are not mistakes:** looking again (the eye), listening again (the speaker), taking
  a piece out again, letting a piece go somewhere else, using a machine (colour and form, minus 1, plus 1).

### 1.2 Help ladder (`src/core/help.js`, `src/scenes/CloseUp.js`)

Help climbs one step after 9 seconds without a move or after a mistake:

1. **Hint:** Piko's hand shows *where* (the way from the shelf to the slot, the button), never
   which piece.
2. **Piko's try:** Piko does it himself and is right only about every second time
   (`PIKO_RIGHT = 0.5` in `core/piko.js`). He counts aloud where an amount is asked. The child
   checks his try.
3. **Emergency solution:** always right, but only when there is no other way. Usually all steps
   but the last are done, and the last piece blinks so the child finishes.
4. **Another way:** where the map has a detour, Piko offers it instead of step 3.

The result (solved, solved with help, avoided) goes into the learner model.

### 1.3 Levels and the learner model (`src/core/learner.js`, `src/core/generator.js`)

- Each skill has its own level (1 to `maxLevel`). A level is **learned** when 3 of the last 4
  tasks at that level were clean (first try, no help beyond Piko's hand after a pause), on at
  least 2 different days, and guessing alone would get there at most 1 time in 16 (`guess` of the
  task type; with two choices it takes 4 clean of 4).
- A learned level **comes back** for review after 2, 5 and 10 days.
- After 2 failed tasks (emergency solution or detour) the skill comes **eased**: smaller numbers
  at the same level (task types with `eases: true`) or the level below. After 4 the level drops.
  The first 2 tasks on a kind of obstacle teach how it is played: one that went wrong does not
  count here.
- The **short route** of a round holds a stretch task (a bit harder or a new skill); the detour
  holds more, easier tasks.
- The generator picks a skill, then a task type for it (`catalog.taskTypesFor`), then an obstacle
  of that type that fits the child's level (`catalog.obstaclesForChild`).

---

## 2. Automats

### 2.1 Automatic door (Automatische Tür)

**What happens.** A machine with a display stands in front of the village door. The display
shows how many balls the machine wants: the digit together with that many balls. The child drags
balls from a basket into the slot, one by one, and presses the button when it thinks there are
enough. A lamp of the counter lights for every ball inside (rows of five), so the child can check
what it threw in. Nothing stops at the right amount.

- **Right:** the door opens.
- **Not right:** the balls line up against the balls of the display, so what is missing or left
  over shows; then everything the child threw in falls back into the basket. One mistake.

**Skills.** Three task types are played on the door:

- `match-amount` (**count**, Zählen): throw in as many as the display shows.
- `match-numeral` (**numeral-set**, Ziffer und Menge): the same with bigger numbers sooner; the
  digit leads, the amount confirms.
- `complete-amount` (**complete**, Ergänzen): some balls are already inside; throw in the rest.

**Levels.**

| Task | Level | Amount | Display | Tube | Spare balls |
| --- | --- | --- | --- | --- | --- |
| match-amount | 1 | 1–3 | row | glass | 2 |
| | 2 | 2–5 | die | glass | 2 |
| | 3 | 4–6 | die | glass | 3 |
| | 4 | 6–10 | rows of five | glass | 3 |
| | 5 | 6–10 | scattered | covered (only the lamps show it) | 3 |
| match-numeral | 1 | 1–5 | die | glass | 2 |
| | 2 | 2–6 | die | glass | 2 |
| | 3 | 4–10 | rows of five | covered | 3 |
| complete-amount | 1 | 2–4, up to 2 inside | row | glass | 2 |
| | 2 | 3–6, up to 4 inside | die | glass | 2 |
| | 3 | 5–10, up to 7 inside | rows of five | glass | 3 |
| | 4 | always 10, 1–9 inside (friends of ten) | rows of five | glass | 3 |

Eased: only the lower half of the level's numbers (level 4 stays at 10).

**Help.** Hand shows the steps; Piko throws in balls and counts aloud (one too many or too few
about half the time); at the end the right amount rolls in, or Piko offers the other way. Before
Piko helps, the machine gives back what the child threw in.

**Code.** `src/tasks/amounts/logic.js`, `src/data/tasks/{match-amount,match-numeral,complete-amount}.json`,
`src/obstacles/door/{logic,layout}.js`, `src/scenes/DoorScene.js`, `src/view/doorart.js`.

### 2.2 Flash window (Blitzfenster)

**What happens.** The window of the machine shows some balls for a moment, then its flap closes.
Three cups stand on a shelf, each with an amount on it. The child puts the cup with as many into
the machine (tap or drag). The eye on the machine opens the window again, as often as wanted.
The window and the cups never show the amount in the same picture, so the child must really see
*how many* and cannot just look for the same picture.

- **Right:** balls and the cup's dots pair up, the door opens.
- **Not right:** the window opens, balls and dots pair up one by one, what has no partner wobbles,
  the cup goes back and the cups rest (1.5 s). One mistake.

**Skill.** `subitize` (Auf einen Blick erkennen): see a small amount at once, without counting.

**Levels.**

| Level | Amount | Window | Cups | Neighbour cup (±1) | Window open |
| --- | --- | --- | --- | --- | --- |
| 1 | 1–3 | short row | dots like a die | no, others at least 2 away | 2.5 s |
| 2 | 1–4 | scattered | dots like a die | yes | 2.0 s |
| 3 | 2–5 | scattered | fingers | yes | 1.5 s |

Harder means a harder question, not more cups. Eased: amounts one lower at most, window 0.8 s longer.

**Help.** Hand opens the window with the eye and goes along the cups; Piko opens the window, counts
aloud, and it stays open; at the end the right cup blinks, or the other way.

**Code.** `src/tasks/subitize/logic.js`, `src/data/tasks/flash-amount.json`,
`src/obstacles/flash/{logic,layout}.js`, `src/scenes/FlashScene.js`, `src/view/flashart.js`.

### 2.3 Two funnels (Zwei Trichter)

**What happens.** Two funnels on top, one shared glass box below. Balls dropped into the left
funnel fill the box from the left, those from the right from the right, so both parts *and* the
whole are seen at once (the box holds ten, in two rows of five). The child presses the button
when it is done.

The balls lie on a board that hangs over the machine; the child takes each one down into a funnel.

- **Put together** (level 1): a sign beside each funnel, on its outer side, shows how many it wants.
- **Split** (level 2): the display shows the whole. Both funnels must get some; any split counts.
- **After the board** (levels 3 and 4): the signs beside the funnels show the split to make, the
  left sign for the left funnel, the right one for the right one. Only that split opens the door,
  not its mirror.

**Not right:** what is wrong wobbles (a sign and its balls, an empty funnel, the board, or the
balls missing or left over against the display), and all balls fall back. One mistake.

**Skill.** `split` (Zahlen zerlegen): an amount is made of two parts, in many ways.

**Levels.**

| Level | Mode | Numbers | Spare |
| --- | --- | --- | --- |
| 1 | put together | each part 1–3 (whole 2–6) | 3 |
| 2 | split | whole 4–6 | 3 |
| 3 | split after the board | whole 5–8, the board shows the split | 3 |
| 4 | split ten after the board | whole always 10 (friends of ten), the board shows the split | 1 |

**Friends of five** (`funnel-five`, skill `five-friends`): the same automat, the
whole is always 5, so the child learns the pairs that make five.

| Level | Mode | Numbers | Spare |
| --- | --- | --- | --- |
| 1 | split five | whole always 5, any split | 3 |
| 2 | split five after the board | whole always 5, the board shows the split | 3 |
| 3 | split five after the board, digit only | the display shows only the digit 5; its balls appear to lay the balls against when the whole is not right, and when the door opens (eased: the balls stay) | 3 |

At four the two funnels come only with friends of five; splitting any number (`split`) waits until five.

On level 4 the box is full with ten, so the mistake is a split that is not the board's, or too few. Eased: parts up to 2, or the whole one smaller (never on level 4: the whole stays 10).

**Help.** Hand carries a ball into each funnel and taps the button; Piko drops balls in and counts
aloud (one funnel off by one about half the time); at the end a right split (the board's, where there is one) rolls in, or the other way.

**Code.** `src/tasks/split/logic.js` (`twoFunnels` and `funnelFive`),
`src/data/tasks/{two-funnels,funnel-five}.json`,
`src/obstacles/funnels/{logic,layout}.js`, `src/scenes/FunnelsScene.js`, `src/view/funnelsart.js`.

### 2.4 Sorting automat (Sortier-Automat)

**What happens.** Three slots on top of the machine, each with a round mark of what it takes (a
colour, a shape or a size). Under each slot a glass compartment shows with empty rings how many
pieces it still wants. Mixed pieces lie on a board that hangs over the machine, exactly as many as
fit into the compartments, so none is left over. The slot nearest to where a piece is let go takes it.

- **Right slot:** the piece drops into its compartment. All compartments full: the door opens.
- **Wrong slot:** the piece jumps out with a boing and wobbles back; the pieces rest (1.2 s). One mistake.

**Skill.** `sort` (Sortieren): sort by one feature while ignoring the others.

**Levels.**

| Level | Sort by | What distracts |
| --- | --- | --- |
| 1 | colour | nothing: all round, all the same size |
| 2 | shape (circle, square, triangle) | mixed colours |
| 3 | size (small, middle, big) | mixed colours and shapes |

Each compartment wants 2 pieces (1 when eased); there is no spare piece. Colours come from the
`basic` set (`src/data/colors.json`).

**Help.** Hand carries one piece to its slot; Piko puts one in (right slot about half the time);
at the end all wanted pieces but one go in and the last one blinks, or the other way.

**Code.** `src/tasks/sort/logic.js`, `src/data/tasks/sort-pieces.json`,
`src/obstacles/sorter/{logic,layout}.js`, `src/scenes/SorterScene.js`, `src/view/sorterart.js`.

### 2.5 Balance automat (Waagen-Automat)

**What happens.** A balance stands on the machine. In its right pan lie balls under a glass dome;
they stay there. Weights with a digit hang on a high shelf. The child puts weights into the empty
left pan; each is weighed as it goes in, and the balance shows the result with its body. This is
the other way round than the automatic door: here the child finds the *digit* for an amount.

- **As heavy as the balls:** the balance lies level, the pointer points at its mark, the door opens.
- **Lighter, and the pan has room for another weight** (levels 2, 3): the balls stay down. No
  mistake, the child is still at it.
- **Heavier, or lighter with the pan full:** the balance tips with a boing, the weight slides back,
  the weights rest (1.2 s). One mistake.
- Taking a weight out again is no mistake.

**Skill.** `numeral-set` (Ziffer und Menge), from level 2 on also first adding.

**Levels.**

| Level | Balls | Weights on the shelf | Weights in the pan | Dots on the weights |
| --- | --- | --- | --- | --- |
| 1 | 1–3 | 1–5, in order | 1 | yes |
| 2 | 3–6 | 1–5 mixed, without the one that fits alone | up to 2 (5 = 3 + 2) | no |
| 3 | 6–9 | 1–5 mixed | up to 3 (8 = 5 + 3 or 4 + 3 + 1) | no |

From level 2 on there is never one weight that fits alone. Eased: the lower half of the numbers.

**Help.** The dots come back on the weights; hand carries the right weight to the pan; Piko puts
one in (right about half the time); at the end every step but the last is done and the last
weight blinks, or the other way.

**Code.** `src/tasks/weigh/logic.js`, `src/data/tasks/weigh-numeral.json`,
`src/obstacles/scale/{logic,layout}.js`, `src/scenes/ScaleScene.js`, `src/view/scaleart.js`.

### 2.6 Locker wall (Schließfächer)

**What happens.** A wall of lockers in front of the door, a digit on every door, a speaker on top.
Piko says in which locker his backpack is ("Mein Rucksack ist im Fach vier!"). The child taps that
door. The speaker says the number again, as often as wanted.

- **Right:** the locker opens, the backpack hops to Piko, the door of the village opens.
- **Not right:** the locker opens and is empty, closes, the speaker says the number again, the
  doors rest (1.5 s). One mistake.

The doors show bare digits, never dots: the digit itself is the answer. Because the question is
only heard, this automat needs sound (`"sound": true` in `obstacles.json`): a round never brings
it when the device has no voice for the child's language.

**Skill.** `numerals` (Ziffern erkennen): number word to digit.

**Levels.**

| Level | Numbers | Doors | Extra difficulty |
| --- | --- | --- | --- |
| 1 | 1–3 | 3 (1, 2, 3) | – |
| 2 | 1–5 | 4 | a neighbour number is among them |
| 3 | 1–10 | 6 | a neighbour, and 6 and 9 always both there |

Eased: the number stays in the lower part of the level.

**Help.** Hand taps the speaker and goes along the doors; Piko points at a door (right about half
the time); at the end the right door blinks, or the other way.

**Code.** `src/tasks/numerals/logic.js`, `src/data/tasks/locker-numeral.json`,
`src/obstacles/lockers/{logic,layout}.js`, `src/scenes/LockersScene.js`, `src/view/lockersart.js`.

### 2.7 Change automat (Wechsel-Automat)

**What happens.** A display wants an amount. On a shelf lie **five-rods** (five balls fixed in a
row) and single balls. The machine's glass tray is a ten-frame (two rows of five): a rod fills a
whole row, singles fill the cells after it, so the tray shows the amount as "full rows and some
more". A piece in the tray can be tapped out again (no mistake); a piece that would make more
than ten bounces back (no mistake). Then the child presses the button.

There are only four singles, so for 6 or more the child has to take a rod: "five and some more".

- **Right:** the door opens.
- **Not right:** the cells the display wants light up, what is too many wobbles, missing cells
  blink, all pieces go back and rest (1.5 s). One mistake.

**Skill.** `five-frame` (Fünf und Zehn als Struktur).

**Levels.**

| Level | Amount | Display | Note |
| --- | --- | --- | --- |
| 1 | 6–7 | digit with dots (a full row of five and the rest) | – |
| 2 | 6–10 | digit alone | 10 needs both rods |
| 3 | 3–10 | digit alone | below five a rod is too much |

Two rods and four singles on every level. Eased: amount up to 2 lower, dots shown.

**Help.** Dots come back on the display; hand carries a rod to the machine and taps the button;
Piko fills the frame (right about half the time); at the end the frame fills itself and the
button blinks, or the other way.

**Code.** `src/tasks/five-frame/logic.js`, `src/data/tasks/change-five.json`,
`src/obstacles/change/{logic,layout}.js`, `src/scenes/ChangeScene.js`, `src/view/changeart.js`.

### 2.8 Knocking automat (Klopf-Automat)

**What happens.** A green automat. On its left, behind a glass window, a mallet beats a blue drum
a number of times (a low "bum"), and the lamp on top flashes with each beat; then nothing is left
to see. On its right hangs the child's pink bell (a bright "ding"): each tap is a strike and lights
a lamp of the panel under it (rows of five). The child presses the button when it has struck as
often.

- **The drum plays once and cannot be tapped.** Children took turns with the automat when both
  sides were the same bell; now the automat's side looks and sounds different and sits behind
  glass. While the drum plays, the pink bell and the button are grey and do nothing.
- **Right:** the automat's lamps light up beside the child's, all have a partner, the door opens.
- **Not right:** the automat's lamps light up one by one beside the child's; what is missing
  blinks, what is too many wobbles; the child's lamps go out and the bell rests (1.5 s). One
  mistake. Then the drum plays once more by itself (bell and button grey again), and the child may
  try again.
- Tapping the lit lamps takes the last strike back. Not a mistake.

- **The first three plays are explained in words.** Before the drum plays, the friend says "Listen
  carefully: how many times does the drum play?" (the drum lights up) and "Then tap the bell just as
  many times!" (the bell lights up). From the fourth play on, and on a device that cannot speak,
  nobody says anything (`needsTelling` in `core/controls.js`).

**Skill.** `count` (Zählen), asked in another way than at the automatic door: the beats do not
stay, so the child counts while they happen. Without sound the mallet and the flash still show
every beat.

**Levels.**

| Level | Beats | Time between beats |
| --- | --- | --- |
| 1 | 1–3 | 1.0 s, even |
| 2 | 2–5 | 0.85 s, even |
| 3 | 3–6 | 0.75 s, even |
| 4 | 4–8 | about 0.65 s, uneven |
| 5 | 5–10 | about 0.6 s, uneven |

Eased: the lower half of the numbers, at least 0.9 s between beats, even.

**Help.** The hand goes to the pink bell and the button; Piko strikes the pink bell and counts
aloud (one off about half the time); at the end the right lamps light and the button blinks, or
the other way. Help never plays the drum again: only a wrong answer does.

**Code.** `src/tasks/knocks/logic.js`, `src/data/tasks/count-knocks.json`,
`src/obstacles/knock/{logic,layout}.js`, `src/scenes/KnockScene.js`, `src/view/knockart.js`.

### 2.9 Parcel train (Paket-Zug)

**What happens.** A train of equal wagons stands on its rails in front of the door, its engine on
one side. A board on a post shows which wagon the parcel goes into, counted from the engine. The
parcel lies on a little shelf that hangs under the board, over the train; the child drags it into a wagon.

- **Right:** the parcel stays, the engine whistles and the train drives off; the door opens.
- **Not right:** the wagon shakes the parcel off, it goes back and rests (1.5 s). One mistake.

All wagons look the same: only their place tells them apart.

**Skill.** `ordinal` (Erster, Zweiter, Dritter): a number names a place in a row, counted from
where the row starts.

**Levels.**

| Level | Wagons | Board | Engine |
| --- | --- | --- | --- |
| 1 | 3 | a little picture of the train, the wagon marked | left |
| 2 | 5 | the engine, the digit and its dots (1st to 5th) | left |
| 3 | 5 | the same | right: count from the other side |

Eased: one of the first three wagons.

**Help.** The hand goes from the board to the engine and then wagon by wagon along the train; Piko
counts the wagons from the engine aloud and points at one (right about half the time); at the end
the wagons light up one by one from the engine and the right one blinks, or the other way.

**Code.** `src/tasks/ordinal/logic.js`, `src/data/tasks/ordinal-wagon.json`,
`src/obstacles/train/{logic,layout}.js`, `src/scenes/TrainScene.js`, `src/view/trainart.js`.
The train needs more room than the other automats: its door stands further right (`AT.door`).

### 2.10 Lift automat (Aufzug-Automat)

**What happens.** An orange tower: the shaft with the cabin, and beside it a column of buttons,
the highest number at the top, 1 at the bottom. Some buttons are missing (dark dashed holes). Loose
buttons lie on a shelf. The child drags a button into a hole; it is checked at once.

- **Right:** the button clicks in. All there: the cabin rides down floor by floor, each button
  lights up as it passes and the lift says its number (a countdown), and the door opens.
- **Not right:** the cabin jerks, the button wobbles back to the shelf, the buttons rest (1.5 s). One mistake.

The top button is never missing: the child needs a number to count down from.

**Skill.** `count-back` (Rückwärts zählen), and on level 2 "one less".

**Levels.**

| Level | Floors | Missing | Buttons show | On the shelf |
| --- | --- | --- | --- | --- |
| 1 | 5 to 1 | 1 | dots | 2 |
| 2 | 6–8 to 1; the cabin stands at a floor (lit) | the one right below it: one less | digits | 3 |
| 3 | 10 to 1 | 2, never side by side | digits | 4 |

Eased: one button missing, with dots.

**Help.** The hand goes down the column from the top, button by button, to the next hole; Piko
puts a button in (right about half the time; his slip is not the child's mistake); at the end the
right button blinks, or the other way.

**Minus-1 machine.** At a level the child has learned, the lift can come with the
minus-1 machine: one missing button lies there one higher and must first go through it (4.1).

**Code.** `src/tasks/count-back/logic.js`, `src/data/tasks/count-down.json`,
`src/obstacles/lift/layout.js` (the model is `obstacles/slots.js`), `src/scenes/LiftScene.js`,
`src/view/liftart.js`.

### 2.11 Egg automat (Eier-Automat)

**What happens.** An egg carton stands in the front of the machine: half a carton (one row of five
places) for friends of five, a whole one (two rows of five) for friends of ten. Some eggs are in it
already, filled row by row from the top left, so the empty places are always at the end. Three
baskets of eggs stand on a high shelf, their eggs in rows of five too. The child puts in the basket
with exactly as many eggs as are missing, in one go (tap or drag).

- **Right:** the eggs hop into the empty places one by one, the full carton closes its lid, the
  door opens.
- **Too few:** the eggs hop in, the places that stay empty blink with a yellow ring.
- **Too many:** the carton fills, the eggs left over hop onto its edge and roll down in front of
  the machine, where they wobble.
- Either way all of the basket's eggs hop back, the basket goes back and the baskets rest (1.5 s).
  One mistake.

**Skill.** `five-friends` (Fünfer-Freunde) and `ten-friends` (Zehner-Freunde, after splitting
numbers): the pairs that make five and ten. The whole never
changes, so the child learns the pairs, not a new sum each time. Friends of five are also played on the two funnels (`funnel-five`, levels 1–3, the whole is
always 5). Friends of ten also come back on
level 4 of the two funnels and the pier bridge (`split`) and of the automatic door's
`complete-amount` (`complete`), where the whole is always 10.

**Levels.** The same for five (`egg-five`) and ten (`egg-ten`).

| Level | The carton | Missing (ten) | Missing (five) | Neighbour basket (±1) |
| --- | --- | --- | --- | --- |
| 1 | open: the empty places are seen and can be counted | 1–5 | 1–4 | no, others at least 2 away where possible |
| 2 | open for 2.5 s, then the lid closes; the eye opens it again (no mistake) | 1–9 | 1–4 | yes |
| 3 | shut; the lid shows the eggs inside as a digit: find its partner | 1–9 | 1–4 | yes |

Baskets hold 1 to 4 (five) or 1 to 9 (ten) eggs, all different, exactly one right. Eased: level 1
at most 3 (ten) or 2 (five) missing; level 2 open 0.8 s longer; level 3 also opens for a moment
(with the eye) besides the digit.

**Help.** Hand shows the carton (or taps the eye) and goes along the baskets; Piko opens the
carton, a ring lights up in each empty place while he counts them aloud, and it stays open; at
the end the right basket blinks, or the other way.

**Colours.** The eggs are near white with a dark edge; an empty place is a deep dark hollow in a
light grey carton, inside the machine's dark frame. Egg and empty place differ in lightness, so
they are told apart in grey too, and nothing of it lies on the meadow.

**Code.** `src/tasks/friends/logic.js`, `src/data/tasks/egg-five.json`,
`src/data/tasks/egg-ten.json`, `src/obstacles/eggs/{logic,layout}.js`, `src/scenes/EggsScene.js`,
`src/view/eggsart.js`, `test/eggs.test.js`.

### 2.12 Jar automat (Behälter-Automat)

**What happens.** Glass jars stand in the machine, from small to large: a small and a large one,
or with three bowls also a middle one. Each has a lamp over it. Bowls of red balls stand on a
board that hangs over it. The child drags each bowl onto a jar: the bowl with fewer balls into the small jar,
the one with more into the large jar. The jars have no marks to count; small and large say "fewer"
and "more" by themselves.

- **Right:** the balls hop into the jar one by one and stay, the empty bowl goes back (pale) and
  the jar's lamp goes on. When every jar is full the door opens.
- **Not right:** the balls hop in, the jar shakes and they jump back into their bowl; the bowl goes
  back and the bowls rest (1.5 s). One mistake. Too many for a small jar pile up over its rim.
- Which jar is filled first does not matter. The rule (`check`): a bowl belongs into the jar that
  has as many smaller jars as the bowl has bowls with fewer balls beside it.

**Skill.** `compare-sets` (Mengen vergleichen): which has more, which has fewer. The seesaw bridge
trains the same skill the other way round: make two amounts the same.

**Levels.**

| Level | Bowls and jars | Balls | Laid out |
| --- | --- | --- | --- |
| 1 | 2: small and large | 1–5, at least 2 apart | as on a die |
| 2 | 2: small and large | 2–7, only 1 apart | in a row; in about 7 of 10 tasks the fewer balls lie wide apart and the more packed close, so the longer row is not the larger amount |
| 3 | 3: small, middle, large | 2–9, all different | scattered |

The bowls stand in random order on the shelf. No `eases`: a struggling child gets the level below.

**Help.** At the first step Piko says "In den großen Behälter kommen mehr Kugeln." (`jars.more`,
the only line, and only as help), and his hand goes along the bowls and the jars. Then Piko counts
the balls of every bowl aloud, a yellow ring on each ball. At the end, where there is no other way,
the balls of the bowls line up in rows one under the other, ball beside ball (one to one), so the
row with balls left over is seen; they go back and the bowl for the first empty jar blinks while
the hand points at its jar.

**Colours.** The balls are red with a dark rim; the inside of a jar and of a bowl is near white,
and every jar stands in a dark recess of the violet machine, so nothing of it lies on the meadow.

**Code.** `src/tasks/compare-jars/logic.js`, `src/data/tasks/compare-jars.json`,
`src/obstacles/jars/{logic,layout}.js`, `src/scenes/JarsScene.js`, `src/view/jarsart.js`,
`test/jars.test.js`.

### 2.13 Plug automat (Stecker-Automat)

**What happens.** A blue automat with two columns of cards. The three cards on the left show things
(apples, red balls), each with a cable and a yellow plug; the cards on the right show digits, each
with a socket. The child drags each plug to the digit that says how many: 3 balls into the 3. The
digits are written in the digits of the child's language (Nepali: ३).

- **Right:** the plug stays, the cable hangs across, a lamp on top lights. All three: the door opens.
- **Not right:** a spark, the plug jumps back, the plugs rest (1.5 s). One mistake.
- A socket that already has a plug sends a second one back (no mistake).

**Skill.** `numeral-set` (Ziffer und Menge): an amount and the digit that says it.

**Levels** (`src/data/tasks/plug-numeral.json`).

| Level | Amounts | Things on the left | Digits on the right |
| --- | --- | --- | --- |
| 1 | 1–4 | apples in a row | one for each card |
| 2 | 1–6 | balls scattered; two neighbour numbers | one for each card |
| 3 | 3–10 | balls in a ten-frame; neighbours | one digit more that fits no cable |

Eased: smaller numbers, no extra digit.

**Help.** The hand takes the next plug and goes down the digits; Piko points at a digit for it
(right about half the time); at the end the plug and its digit blink, or the other way.

**Code.** `src/tasks/plug-numeral/logic.js`, `src/data/tasks/plug-numeral.json`,
`src/obstacles/plugs/{logic,layout}.js`, `src/scenes/PlugsScene.js`, `src/view/plugsart.js`.

### 2.14 Question gate (Fragetor)

**What happens.** A round yellow board with a big question mark stands before the shut door of the
village. After a moment its question opens over the close-up: one main question about one skill.
Where the question has two steps (how many lie on the plate, then how many more fit), the first is
only the set-up and does not count. The questions are played on a stage
([stages.md](stages.md)) where one plays the skill (the cookie tray, the button box), else on the
practice sheets. So the gate needs nothing new to draw for a skill. It also asks the practice
skills, which have no automat (weight, capacity, solids, money, the clock, the difference,
estimating, copying and moving a pattern, first and then), so these come on the way too.

- **The question has one try.** A missed question is shown right by the stage itself.
- **A missed question comes again** once, from the same angle. The miss is one mistake.
- **Then the door opens in any case.** A miss in the second pass counts as solved with help (the
  stage showed the answer), so a gate on the way home never shuts it for good.
- The way back at the top left of the questions leaves the gate shut, as at every obstacle.

**Why a gate.** These skills had automats of their own once, but a child of six could not read
them by looking: their rules had to be explained first. A short question on a stage needs no
explaining.

**Skills.** One task type per skill (`gate.<skill>`, `src/tasks/gate/logic.js`, `GATE_SKILLS`):

| Skill | Asked on | Main question (the first step) |
| --- | --- | --- |
| `one-to-one` | cookie tray | as many on blue as on red (`match`) |
| `take-away` | cookie tray | a bird takes one (`take`), how many are left on the tray (`left`) |
| `one-more` | cookie tray | one rolls under the cover (`add`), a bird takes one (`take`) |
| `share` | cookie tray | do both bears get the same number (`share`) |
| `conserve` | button box | still the same after one row spreads out (`keep`) |
| `double` | sheets | a butterfly whose wings look the same: how many dots has it, or make the right wing like the left one |
| `match-sets` | sheets | the views of the matching sheets |
| `pattern-error` | sheets | one long string of beads: tap the wrong bead, then choose the right one for the gap |

**Levels.** The skill's level is the level of the stage (`src/data/stages.json`) or of the sheets.
Always one main question, asked one level lower when eased. `guess` is the chance of that question (`questionGuess` in `src/core/stages.js`), so the
learner model's guess guard sees how easily it is guessed.

**Help.** None of the ladder. A first answer that does not fit gets a hint and one more try (`again` in
the stages): a picture where there is one (the things to count blink one after another, the free places
light up, the cover turns see-through, the buttons light up pair by pair, the chosen block or cup or order
is tried out and comes back, the animal that breaks the pattern goes away). Only where no picture can show it
without giving the answer away is the question said again (the clock, the scale, the cups, sharing). Right after the
hint the question is solved with help: one mistake, and it does not come again. Wrong after the hint too:
the stage shows the answer and says it, and the question comes once more. A right answer is not said:
only the short tick shows, and the door that opens at the end tells the child the answers were right
(`silentRight` in `openGateQuestions`).

**What counts.** The gate gives one result to the learner model, as every obstacle does. Each answer
on the gate's questions brings into it what the automats measure themselves: the time to the first answer
(from the moment the child could answer, `answerMs` of the stages, `firstMs` of the sheets), a first
answer that did not fit faster than `FAST_MS` as fast wrong, and the traps a sheet named
(`answeredOn` in `src/core/round.js`).

**Pointing.** The board lights up at the start only while the child still learns the gate (rule 26),
like the parts of an automat. There is no help button: the questions lie over the close-up at once,
and the stage gives its own hint.

**Languages.** The stages speak German, English and Nepali (`src/stages/src/*/lines/ne.js`); the
sheets do too (`src/sheets/lang/en.json`, `ne.json`), and a test checks that each language has every
line the German file has.

**Code.** `src/tasks/gate/logic.js`, `src/scenes/GateScene.js`, `openGateQuestions({ items })`
in `src/gate/questions.js`, `test/obstacles.test.js`, the browser scenario `gateQuestions`.

## 3. Bridges

All bridges with a gap in the deck share one base: `src/scenes/GapScene.js` (pictures, dragging,
help) and `src/obstacles/slots.js` (the model: open places, free pieces, `place`, Piko's pick, the
rescue). A bridge only adds its look and its `check(params, place, piece)`. The plank, seesaw and
ball bridges have their own scenes. A piece let go anywhere else than a place goes back without
a mistake.

### 3.1 Plank bridge (Plankenbrücke)

**What happens.** Planks with signs lie over the river in a row, and some are missing. The planks
to choose from hang on a board over the bridge. The child drags one into a gap: the right one
stays (and a new one of its kind appears on the board), a wrong one wobbles and falls back (one
mistake). When the bridge is whole, both walk across.

**Skills.** Two task types share the bridge:

- `pattern-row` (**pattern**, Muster): the planks follow a pattern of coloured shapes (red circle,
  blue square, yellow triangle, turquoise diamond). The gaps are at the end of the row. Wrong
  choices are preferably tokens that are *in* the pattern, so the order matters.
- `number-row` (**number-sequence**, Zahlenreihe): the planks are numbered in order (1, 2, _, 4, 5).
  A gap is never at the very start and never next to another gap. Wrong choices are close numbers.

**Levels.**

| Task | Level | Row | Missing | Choices |
| --- | --- | --- | --- | --- |
| pattern-row | 1 | AB, 6 planks | 1 | 2 |
| | 2 | AB, AAB or ABB, 7 planks | 2 | 3 |
| | 3 | ABC or AABB, 8 planks | 2 | 3 |
| number-row | 1 | 1–5, with dots | 1 | 2 |
| | 2 | 1–5, digit and its dots | 1 | 3 |
| | 3 | 8 numbers starting at 1–3, digit and its dots | 2 | 3 |

**Help.** Hand shows the way from the board to the gap (never which plank); Piko lays a plank
(right about half the time); at the end the right plank goes in, or the other way.

**Plus-1 machine.** With numbers (not with patterns), at a level the child has learned, the
bridge can come with the plus-1 machine: the plank of one gap hangs there one less and
must first go through it (4.2).

**Code.** `src/tasks/pattern-row/logic.js`, `src/tasks/number-row/logic.js`,
`src/data/tasks/{pattern-row,number-row}.json`, `src/obstacles/planks/{logic,layout}.js`,
`src/scenes/PlanksScene.js`, `src/view/planksart.js`.

### 3.2 Seesaw bridge (Wippenbrücke)

**What happens.** A board lies over a rock in the river. The basket on its far end holds fruit
(apples on the meadow, berries in the forest) that stay there, so that end is down. The child
drags fruit from the pile into the near basket and may take it out again. The board tilts with
every piece: it shows "fewer", "more" and "the same" without a word (`checks: live`). When it has
stood level for a moment with the same on both sides, it is a bridge.

- **Fewer:** the far side stays down. No mistake, the child is still at it.
- **More:** the board tips the other way. One mistake (counted once until the basket changes).
- **As many, but the wrong kinds** (level 3): one mistake.
- **A kind that is not on the far side:** it rolls back. One mistake.

**Skill.** `compare-sets` (Mengen vergleichen): make two amounts the same.

**Levels.**

| Level | Far basket | Pile |
| --- | --- | --- |
| 1 | 1–3 of one kind | only that kind (2 more than needed) |
| 2 | 2–5 of one kind | plus a second kind that does not belong |
| 3 | two kinds, 1–3 each, in different numbers | both kinds; each kind must match |

**Help.** Hand shows the steps and points at the far basket; Piko fills the basket and counts
aloud (one kind off by one about half the time); at the end the right fruit goes in, or the other way.

**Code.** `src/tasks/balance/logic.js`, `src/data/tasks/balance.json`,
`src/obstacles/seesaw/{logic,layout}.js`, `src/scenes/SeesawScene.js`, `src/view/seesawart.js`.

### 3.3 Stone bridge (Steinbrücke)

**What happens.** Stone plates lie over the river, each with a hole in a form (circle, square,
triangle, rectangle; big or small). Stones wait on a board over the bridge. Only a stone of the
same form and size clicks in; any other wobbles back (one mistake). The colours of the stones say
nothing about their form, so the child looks at the form.

**Skill.** `shapes` (Formen). With the magic machine also `transform` (section 4).

**Levels.**

| Level | Forms | Holes | Sizes | Extra stone | Turned stones |
| --- | --- | --- | --- | --- | --- |
| 1 | circle, square, triangle | 3 | big only | – | no |
| 2 | + rectangle | 4 | big and small | 1 (a form that is there, in the other size) | no |
| 3 | + rectangle | 4 | big and small | 1 | yes, 25–45° |

A turned stone turns straight as it goes in.

**Help.** As every gap bridge (see 3.1).

**Code.** `src/tasks/shapes/logic.js`, `src/data/tasks/shapes.json`,
`src/obstacles/stones/{logic,layout}.js`, `src/scenes/StonesScene.js`, `src/view/stonesart.js`.

### 3.4 Building-plan bridge (Bauplanbrücke)

**What happens.** The deck is a grid of empty fields. On the near bank stands a crate whose lid,
on a post, shows the plan: the same grid with tiles in it, never mirrored. The tiles wait on a
board over the bridge. A tile goes into a field only when the plan shows that tile there; any
other slides back (one mistake).

**Skill.** `position` (Lage und Bauplan): left, right, next to, between; on level 3 also front
and back.

**Levels.**

| Level | Grid | Tiles differ by | Kinds | Extra tile |
| --- | --- | --- | --- | --- |
| 1 | 1 × 3 | colour | 2 | – |
| 2 | 1 × 4 | colour or form | 3 | 1 |
| 3 | 2 × 3 (front and back row) | colour and form (2 × 2) | 4 | 1 |

**Help.** As every gap bridge.

**Code.** `src/tasks/position/logic.js`, `src/data/tasks/position.json`,
`src/obstacles/plan/{logic,layout}.js`, `src/scenes/PlanScene.js`, `src/view/planart.js`.

### 3.5 Ball bridge (Kugelbrücke)

**What happens.** Over the river lies a row of empty places, each with a dashed ring in the colour
of the ball that belongs there. Every ball and every place sits on its own white plate with a dark
edge, so a blue ball does not vanish on the blue water. Ball machines with glass globes stand on a board above; the child
sees how many balls of each colour are in each. A tap turns a machine's crank and a **random**
ball rolls out: the wanted colour rolls into the next place, any other into a tray. A ball of a
colour that a place further on still wants does not go into the tray: it wobbles at the spout and
rolls back into its globe, so no colour the bridge needs is ever lost and the bridge can always be
finished, however the child chooses. Every ball taken changes what is left, so the child chooses
again before each turn.

**What is measured is the choice, not the luck.** Choosing a machine with a smaller chance for the
wanted colour is a mistake, even when the colour comes. A wrong colour from the better machine is
only bad luck. After three wrong balls in a row from the better machine, it surely gives the colour.

**Skill.** `chance` (Wahrscheinlichkeit).

**Levels.**

| Level | Places | Colours wanted | Machines |
| --- | --- | --- | --- |
| 1 | 1–2 | 1 | 2: one has only the wanted colour (6), the other none (sure / impossible) |
| 2 | 3–4 | 2 | 2: 5 : 1 and 1 : 5 (more likely / less likely) |
| 3 | 5–6 | 3 | 3, each 4–10 random balls; close ratios (the best is 8–40 points ahead), so share counts, not number |

**Help.** Hand shows the globes and the place (never which machine); Piko turns a machine (the
better one about half the time); at the end the better machine gives the colour, or the other way.

**Code.** `src/tasks/chance/logic.js`, `src/data/tasks/chance.json`,
`src/obstacles/balls/{logic,layout}.js`, `src/scenes/BallsScene.js`, `src/view/ballsart.js`.

### 3.6 Stairs bridge (Treppenbrücke)

**What happens.** A high bridge stands over the river, whole. Only the stair up to it from the
near bank is broken: some steps are missing, also in the middle. Each step is one unit higher
than the one before. Blocks lie on a rack over the bridge; picked up, a block stands up. It fits
a gap only when it is exactly as long as that step; otherwise it tips over and goes back (one
mistake). Then both climb the stair, cross, go down and slide.

**Skill.** `order-size` (Nach Länge ordnen): a series ordered by length.

**Levels.**

| Level | Steps | First step | Missing | Extra block | Dots on blocks |
| --- | --- | --- | --- | --- | --- |
| 1 | 3–5 | 1 | 2 | – | yes |
| 2 | 5–7 | 1 | 3 | 1 | yes |
| 3 | 6–9 | 2 (up to 10 units) | 3 | 1 | no |

The extra block is as long as a step that is already there, so it fits nowhere. A missing step
is an opaque light plate with a dark dashed edge (`src/view/place.js`), so it does not take on the
green of the meadow or the blue of the river.

**Minus-1 machine.** At a level the child has learned, the stairs can come with the
minus-1 machine: the block of one missing step lies there one unit longer and must first go
through it (4.1).

**Help.** As every gap bridge.

**Code.** `src/tasks/order-size/logic.js`, `src/data/tasks/order-size.json`,
`src/obstacles/stairs/layout.js` (the model is `slots.js`), `src/scenes/StairsScene.js`,
`src/view/stairsart.js`.

### 3.7 Board bridge (Brettbrücke)

**What happens.** A small stream, no bridge. Boards of different lengths lie on the near bank,
each in its own row. The child lays one over the stream. Long enough, it lies on both banks
(at least one unit on each) and both walk over it. Too short, one end tips into the water and it
goes back (one mistake). Exactly one board fits.

**Skill.** `length` (Längen vergleichen): compare a length with a gap.

**Levels.** (lengths relative to the stream; the stream is 16–23 units wide)

| Level | Boards | Lying | What makes it hard |
| --- | --- | --- | --- |
| 1 | 2 | flush on the left | the short board is about half as long as the stream; the long one 1.3–1.45× |
| 2 | 3 | not flush | one short board is only a quarter too short |
| 3 | 4 | not flush | a stone lies on the far bank, 3–4 units from the water: a board that is too long hits it, the stone shakes and the board goes back. Two too short (one only a little), one too long, one fits |

**Help.** As every gap bridge, with one place: the stream.

**Code.** `src/tasks/length/logic.js`, `src/data/tasks/length.json`,
`src/obstacles/board/layout.js` (the model is `slots.js`), `src/scenes/BoardScene.js`,
`src/view/boardart.js`.

### 3.8 Pier bridge (Pfeilerbrücke)

**What happens.** A stone pier stands in the river and splits it in two parts. Low stone edges on
both banks and the broad cap stone of the pier are where plank ends lie. The planks to choose from
lie on a board that hangs over the river, each as long as it would be on the bridge, with one dot
for each unit of length. The child lays one plank from the near bank to the pier and one from the
pier to the far bank; the two meet on the pier. A plank as long as its part stays. One too short
lies down, its far end tips into the water, and it goes back; one too long sticks out over the pier
(or the far bank), wobbles and goes back. Each is one mistake. When both parts have their plank,
both walk across.

**Skill.** `split` (Zahlen zerlegen): the whole width is made of two parts. From level 2 a white
line with a tick at each bank marks the whole width, and a sign under the board shows how long it
is; one part has to be found as what is left of the whole.

**Levels.**

| Level | Whole | Planks | What shows the parts | Plank signs |
| --- | --- | --- | --- | --- |
| 1 | 3–5 | 3 | both parts show one dashed square (with a dot ring) for each unit | dots |
| 2 | 4–6 | 4 | the near part shows its units; the sign shows the whole as dots | dots |
| 3 | 5–8 | 4 | no part shows its units; the sign shows the whole as a digit and dots | digit on a tag, and dots |
| 4 | 10 | 4 | as level 3: the whole is always 10, so the two planks are friends of ten | digit on a tag, and dots |

Wrong planks are one unit longer or shorter than a part (never longer than the whole plus one).
The places are opaque light plates with a dark dashed edge (`src/view/place.js`), as at the stairs.
The unit is up to 90 pixels, smaller for a wide whole, so the river is at most 520 wide.

**Help.** As every gap bridge, with two places: the near part first, then the far part.

**Code.** `src/tasks/plank-pair/logic.js`, `src/data/tasks/plank-pair.json`,
`src/obstacles/pier/layout.js` (the model is `slots.js`), `src/scenes/PierScene.js`,
`src/view/pierart.js`, `test/pier.test.js`.

---


### 3.9 Butterfly bridge (Schmetterlingsbrücke)

**What happens.** A butterfly sits in the middle of the deck over the river: its body stands on
the mirror line, its wings are light violet shapes behind the fields. The fields of the left wing
hold tiles; the fields of the right wing are empty. The tiles wait on a board over the bridge. The
child lays the mirror image: the tile next to the body on the left belongs next to the body on the
right, the outer one outside, and a wedge (a tile that leans to one side) leans the other way.

- **Right:** the tile stays; when every field is filled, both cross and slide.
- **Not right:** the tile wobbles and goes back to the board; one mistake. The most common one is
  the copy: the tiles laid in the same order as on the left, or a wedge not turned.

**Skill.** `symmetry` (Symmetrie): a mirror image across a line. Needs `position` (left and
right). Unlike the building-plan bridge, where the plan is never mirrored, here the mirror is the
task.

**Levels.**

| Level | Rows | Each side | Tiles | Board |
| --- | --- | --- | --- | --- |
| 1 | 1 | 2 fields | squares, 2 colours, the two left tiles differ | exactly the tiles needed |
| 2 | 1 | 2 fields | one wedge | one tile too many: the wedge not turned |
| 3 | 2 | 2 fields each row | two wedges, 3 colours | one tile too many: a wedge not turned |

In every row the left tiles differ, so the copy is never the mirror image. Colours come from the
`basic` set. Empty fields are drawn as every empty place (`view/place.js`).

**Help.** As at every bridge with empty places (`GapScene`): the hand shows the way from the board
to the next field, Piko lays a tile (right about every second time), at the end the right tile goes
in by itself, or Piko offers another way.

**Code.** `src/tasks/symmetry/logic.js`, `src/data/tasks/symmetry.json`,
`src/obstacles/wings/{logic,layout}.js`, `src/scenes/WingsScene.js`, `src/view/wingsart.js`,
`test/wings.test.js`.

### 3.10 Ladder bridge (Leiterbrücke)

**What happens.** A drawbridge. The child's path ends at a hinge on the edge of the near bank.
The board's long arm reaches over the river with a basket of apples (berries in the forest) at
its end that stay there; its short arm lies behind the hinge over a pit, with the basket the child
fills from the fruit stand. On the far bank the path goes on, but higher or lower than the near
path: one grey stone for each apple more, or an empty place (a light plate with a dashed edge,
as everywhere) for each stone missing, one for each apple fewer. A white dashed line at the height of the near path marks "as many". Every apple of
difference moves the far end one step, so only the right load brings it exactly to the far path.
With dots each stone carries a dot, so the difference is an amount too; without, a sign on the far
path shows the digit. The child may take apples out again.

- **Level 1, live** (`checks: live`): the board tilts with every apple and is judged when it has
  stood still. Not at the far path yet (also "as many" when one more is asked) is no mistake; past
  it is one, counted once until the basket changes.
- **From level 2, the pin:** a red pin through the rock holds the board level while the child
  fills, so adding apple by apple until it clicks does not work. Tapping the pin pulls it: the
  board swings. Not at the far path, short or past, is one mistake; the board swings back
  level, the pin goes in again and the apples stay.
- **"Fewer":** the child fills from empty, so the far end only rises. As many as on the far side
  is already past the far path: as many is not one less.
- **Held:** the far end meets the far path and the board stays sloped. Child and Piko walk over
  the plank walk across the pit, up or down the board, and on along the far path to the slide.

**Skills.** Two task types on the same bridge:

- `slope-one` (**one-more**, Eins mehr, eins weniger), which the question gate also asks.
- `slope-diff` (**difference**, Unterschied: x more, x fewer), so far asked only at the gate.

**Levels.**

| Task | Level | Far basket | Far path | Board | Stones |
| --- | --- | --- | --- | --- | --- |
| slope-one | 1 | 1–3 | one more | live | dots |
| | 2 | 2–5 | one more or one less | pin | dots |
| | 3 | 4–9 | one more or one less | pin | dots |
| slope-diff | 1 | 1–3 | two more | pin | dots |
| | 2 | 2–6 | two or three, more or fewer | pin | dots |
| | 3 | 3–8 | one to three, more or fewer | pin | the digit on a sign |

At least one apple always goes in (never "two fewer than two"). The pile holds the answer and two
more, at least one more than the far basket. The board turns at most four steps up or down; a
bigger difference stops there. Eased: the lower half of the numbers, and only the
nearest flag of the level (one more, or two for `slope-diff`).

**Help.** The hand points at the far basket, climbs the stones from the dashed line to the far
path, and taps the pin (never how many apples); Piko gives back the apples, fills the basket counting aloud (one off
about half the time) and pulls the pin; at the end the right apples go in by themselves, or the
other way. A helper's try that does not hold is not the child's mistake.

**Code.** `src/tasks/slope/logic.js`, `src/data/tasks/{slope-one,slope-diff}.json`,
`src/obstacles/slope/{logic,layout}.js`, `src/scenes/SlopeScene.js`; the pictures are the seesaw's
(`src/view/seesawart.js`); the banks, the stones, the pit and the pin are drawn in the scene.

## 4. The magic machine (Zaubermaschine)

The magic machine is no obstacle of its own. It is a **tool** that an obstacle can take on
(`"machine": "<kind>"` in `obstacles.json`): the colour and form machine (`magic`) at the stone
bridge, the minus-1 machine (`minus`) at the lift and the stairs bridge (4.1), and the plus-1
machine (`plus`) at the plank bridge with numbers (4.2).

**What happens.** Every hole of the stone bridge also shows a colour now, and one or two stones are
missing. Instead raw stones lie there that differ from the missing ones only in what the machine
changes. The machine stands on the near bank: a stone dropped into it comes out at its mouth with
its colour or form changed, as the picture on its face shows. A little test stone on its roof
may go through as often as the child likes and hops back. One more stone never fits, not even
after the machine, so a mistake is still possible.

- Using the machine is **never a mistake**.
- A changed stone that goes back to the board (did not fit, let go elsewhere, or another stone went
  in) goes back **as it was**. So no stone is ever lost and the bridge can always be finished.

**Skill.** `transform` (Verwandeln): think ahead what a rule does to a thing.

**Levels** (`src/data/tasks/magic.json`).

| Level | The machine changes | Raw stones |
| --- | --- | --- |
| 1 | colour | 2 |
| 2 | form | 1 |
| 3 | colour and form (two machines one behind the other) | 1 |

On level 3 only size is left to tell stones apart, so small stones are half as big as big ones.

**When it comes.** Only at a level of `shapes` the child has already learned without the machine,
only when the child may meet it (skill `transform`), and not again on a day when the machine
failed twice (`machineFor` in `generator.js`). A level that needs an older child is played one
lower (`magicLevel`).

**Help.** Piko's hand and Piko's try go through the machine where needed (`rightPiece`,
`pikoPicksMagic`); the rescue always finds a way, whatever the child did before.

**Code.** `src/machines/magic/{logic,layout}.js`, `src/data/tasks/magic.json`,
`shapes.withMachine` in `src/tasks/shapes/logic.js`, `src/scenes/MachineGapScene.js`,
`src/scenes/StonesScene.js`, `src/scenes/magicrig.js`, `src/view/magicart.js`,
`test/magic.test.js`. How to add it to another obstacle: [architecture.md](architecture.md) 4.2a.

### 4.1 The minus-1 machine (Minus-1-Maschine)

**What happens.** The same machine body; a piece dropped into it comes out **one less**: a lift
button with 5 dots comes out with 4, a block of the stairs 3 units long comes out 2 long. Its
face shows two examples, one below the other (3 dots -> 2 dots, 5 dots -> 4 dots), so it reads "one
less" and not "it makes a 2"; its tool is a disc from which one dot flies away.

- **Lift:** one missing button is not on the shelf; the button one higher lies there instead (on
  level 2 that is the lit number itself). The shelf hangs higher and the machine stands under it.
- **Stairs:** the block of one missing step is not on the rack; a block one unit longer lies there
  instead. A block the machine made stands in front of its mouth.
- A piece goes through **once**: put in again, it comes out as it went in (the machine shakes
  without stars). So a long block can never be shortened into a step another block is needed
  for, and the obstacle can always be finished. Where three steps are missing side by side, the
  block that could take a step lies twice.
- A 1 stays a 1.

**When it comes.** Like the magic machine (only at a level of the obstacle the child has learned,
skill `transform`), always one machine (level 1).

**Code.** `count-down.withMachine` (`src/tasks/count-back/logic.js`), `order-size.withMachine`
(`src/tasks/order-size/logic.js`), `src/scenes/LiftScene.js`, `src/scenes/StairsScene.js`,
`MAGIC_AT` in `src/obstacles/{lift,stairs}/layout.js`, `test/minus.test.js`.

### 4.2 The plus-1 machine (Plus-1-Maschine)

The counterpart of the minus-1 machine, at the **plank bridge with numbers** (`number-row`; not
with patterns). A plank dropped into it comes out **one more**. The plank of one gap is not on the
board; the plank one less hangs there instead (the number the child sees before the gap). The
picture shows 3 dots -> 4 dots and 5 dots -> 6 dots; on the tool one more dot flies onto the disc.

- A plank laid from the machine gets a new plank of its old kind on the board, as always.
- A plank goes through once; one that goes back to the board goes back as it was. 10 stays 10.
- One level, only at a level of the number row the child has learned (skill `transform` besides).

**Code.** `numberRow.withMachine` (`src/tasks/number-row/logic.js`), `src/scenes/PlanksScene.js`,
`MAGIC_AT` in `src/obstacles/planks/layout.js`, `test/plus.test.js`.

---

## 5. How an obstacle is built

Every task can be solved, by design (`src/core/witness.js`): the generator builds the task from a
solution, and before the child sees it that solution is played on the obstacle's own model, the
same code that judges the child. It must open the way with no mistake; otherwise the generator
tries again, and as a last resort makes the eased first level. Every check judges by the task's
rule (does the plank fit, is the pattern whole, are both sides as heavy), never by comparing with
the one answer the generator had in mind, so every right answer counts. A piece a later step
needs is never used up: a wrong piece goes back, a ball of a still wanted colour rolls back into
its machine, a piece from a machine goes back as it was. `test/witness.test.js` fails for an
obstacle without a solution player, for a bridge with places, plugs or jars where some order of
fitting pieces gets stuck (a piece that fits two places taking the place of another), and for a
choice that does not open on every card the rule calls right.

A practice sheet (`src/sheets/`) has its witness too (`sheetSolvable`): a right card that no other
card looks like, or a solution the sheet's own check accepts with no more things than the pile
and no plate fuller than it holds. `makeSheet` makes the sheet again until it has one, and as a
last resort the eased first level, noted like any other safe way out.

A machine is its own step after that (`solvableTask`). The obstacle's task is made and checked
without knowing of machines. Only then, when a machine is active, it takes the finished task and
its solution, makes its rule from the solution (the colour or form a hole wants, one less, one
more) and puts its input pieces into the material instead of pieces of the solution
(`withMachine`). The task is checked again, now through the machine. The check does not care
whether a machine stands there: it judges a piece as it is when it goes in. If no solvable task
with the machine comes about, the task comes without it, and the case is noted.

Every obstacle has the same layers. Logic is pure (no Phaser, randomness only through the given
`rng`) and unit tested.

| Layer | Where | What it does |
| --- | --- | --- |
| Levels | `src/data/tasks/<type>.json` | the numbers of every level |
| Task type | `src/tasks/<t>/logic.js` | `generate({ difficulty, rng, eased, age, region })` makes plain params; `check(...)` says what is right |
| Obstacle model | `src/obstacles/<kind>/logic.js` | the state (what is inside, mistakes, open), the actions (`putIn`, `press`, `place`, ...), Piko's try and the rescue |
| Layout | `src/obstacles/<kind>/layout.js` | where everything stands in the close-up, in stage pixels |
| Pictures | `src/view/<kind>art.js` | SVG drawn in code, made into textures by `view/svg.js` |
| Close-up | `src/scenes/<Kind>Scene.js` | extends `CloseUp` (or `GapScene`): shows and moves things, calls the model, gives `intro`, `showSteps`, `pikoTries`, `rescue` |
| Registration | `src/data/obstacles.json`, `src/content.js`, `src/scenes/closeups.js`, `src/game.js` | where it stands (`at`), when it checks, its scene |
| Tests | `test/obstacles.test.js`, `test/<task>.test.js`, `e2e/scenarios/<k>.mjs`, `e2e/scenarios/scenes.mjs` | a player for every obstacle: the question without sound, a wrong answer is possible and noticed, the right answer opens the way |

Parents can play every obstacle on its own, at any level and with or without the magic machine:
parent page, "Hindernis" (`src/ui/parents.js`, practise one obstacle).
