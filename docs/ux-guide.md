# slides&ice: UI and UX Guide

How the game looks, sounds and reacts, for every place in it, also everything built later: the
automats and bridges, the question gate, the stages and the sheets, the map and the pages. The
reasons behind it are in [concept.md](concept.md). Section 7 holds the numbered rules; code and
tests refer to them by number, so the numbers stay fixed.

## 1. Show the question, allow the mistake, confirm the right answer

A child must understand the question without reading and find out by themselves whether the
answer is right. So every obstacle follows one more pattern (rule 30):

1. **Show everything the child needs, visually, several times where there is room:** the setup
   of the scene, a display, a sign, lights on the parts that matter, an arrow at where things go.
   Showing the same thing twice is good (the wanted amount as a digit *and* as balls).
2. **Speech only when the picture is not enough.** A spoken line is added only when the question
   cannot be shown clearly with pictures (the locker wall: Piko says the number). Language is the
   last means, not the first (section 4).
3. **Mistakes are allowed.** Nothing stops the child before they answer; a wrong answer costs
   only a try. Where a single tap could be tried piece by piece, the pieces rest for a moment
   after a mistake, so trying everything does not win.
4. **A right answer is confirmed by the world:** the door opens, the bridge holds, a short sound.
5. **A not-yet-right answer gets direct feedback:** the piece falls back, the seesaw hangs
   crooked, what has no partner wobbles. Never "wrong", never a punishment, never a silent wait.

**Showing the question is not help.** At the start nobody shows *how* to solve it or the answer
(no hand that drags, no counting along, no right piece that glows). But *what* is asked may and
should be shown from the start. While a child is still learning how an obstacle is played, its
parts light up one after another and an arrow stays where the next thing goes; after one play
of that kind solved with the child's own hands, the lights and the arrow stay away, because
waiting for them every time only bores the child (`MASTERED` in `src/core/controls.js`). Help (section 5) begins where the scene shows the action or the answer.

**Check with the sound off.** Can I tell what is asked? After each try, can I tell whether it is
right yet? If not, add a picture first, and a spoken line only if no picture can do it.

**Digits come with their amount** on an obstacle's beginner levels, drawn as the very items; the
obstacle's level table decides when the amount goes (`src/data/tasks/`, rule 27).


## 2. Graphics

- Bright and friendly in the close-ups, clear and simple on the map.
- Everything is drawn in code (SVG made into textures), except a few CC0 pictures (Kenney animal
  heads for profile pictures). Every third-party asset and its licence is listed in `ASSETS.md`.
- Nothing is loaded from the internet at run time, so the game stays fully playable offline.
- **Colours that mean something** (a colour to sort, a pattern, a ball colour) come only from
  the game's colour sets, measured to stay apart for every eye, also with colour blindness
  (below, `test/colors.test.js`). An empty place is an opaque plate with a dark
  edge, so it never takes on the green of the meadow or the blue of the river.


### Colours: the greatest contrast

Wherever a colour means something (a pattern of colours, a colour to sort, a colour a hole or the
magic machine asks for, a ball colour, a tile of a plan), with the magic machine or without:

- **Only the game's colours.** Every such colour comes from `src/data/colors.json`; a task's data
  names its set (`"colors": "basic"`) and never lists colour values of its own.
- **Only allowed sets together.** The colours seen together in one task always belong to one
  set under `sets`. Any part of a set may be used, nothing from outside it.
- **The allowed set now:** `basic` = red `#c62828`, dark blue `#1f3a9e`, yellow `#ffeb3b`,
  turquoise `#26c6da`. They differ in hue *and* in lightness, so they also stay apart in grey.
- **Measured, not guessed.** A set is allowed only if every two of its colours are at least
  `minContrast` apart (CIEDE2000): 40 for normal eyes, 30 for each kind of colour blindness
  (protan, deutan, tritan, simulated after Machado 2009). `test/colors.test.js` checks every set
  and every generated task. A new colour or set must pass this test, otherwise it is not added.
- **Never together:** red with green, blue with violet, red with orange or pink, yellow with
  orange: colour-blind eyes see them alike. No green at all, it hides on the meadow.
- **Never a colour on the background.** A coloured piece and the empty place that shows a
  colour sit on their own white plate with a dark edge (as the balls of the ball bridge and
  their places do), so the colour is seen against white, never against the water, the meadow
  or the sky. An empty place shows its colour big and solid enough to be named at a glance,
  not as a thin or see-through line.
- **Every empty place** (where a plank, a step, a stone goes) is drawn with `drawPlace` /
  `PLATE` and `dashedPath` from `src/view/place.js`: an opaque light plate with a dark dashed
  edge. Never a see-through white fill or a white line on the meadow or the water: it takes on
  the background's colour. `test/colors.test.js` measures the plate and edge against meadow,
  water and sky, and fails on a see-through white place in any close-up.
- **A mark on a piece** (the holes of a card) uses `ink(colour)`: dark on a light colour,
  white on a dark one.
- Colours of pictured things (fruit, the region's flowers) are not meant here; there the thing
  itself is the difference.


### The painted land: light, depth and calm

The land (sky, hills, meadow, water, trees, villages) is painted like a picture book, and the
things of a task stay flat and strong in colour, so they are what the eye finds first.

- **One light.** It comes from the upper left: crowns, hedges and roofs are light there and dark
  at the lower right, and shadows fall to the right. A new picture follows it.
  The child and the friend stand in the same light: their faces (`src/ui/avatars.js`) and their
  bodies (`src/view/figureart.js`). A photo as a face stays as it is.
- **Depth by haze.** The farther back a layer lies, the paler, bluer and plainer it is: blue
  mountains, the far hill with a line of woods, the middle hills, the meadow in front. The sky is
  deep blue above and nearly white where it meets the hills.
- **Painted once.** The land is painted onto a canvas when a scene opens (`src/view/landpaint.js`)
  and is then one still picture; trees, clouds and the sun are SVG (`src/view/natureart.js`), the
  villages and the tent too (`src/view/placesart.js`). Nothing in the land moves.
- **Calm behind a task.** In a close-up the land has no flowers, no single stones and nothing else
  a child could count: only grass, haze and woods whose crowns run together. Flowers and blossom
  trees grow only on the map, flowers in a few small drifts of one colour.
- **The colours of the backgrounds are measured:** meadow, bank, water and sky keep the colours in
  `BACKGROUNDS` (`src/view/place.js`), against which `test/colors.test.js` checks the empty places.

*(Tests: `land.test.js`, `colors.test.js`.)*


### Scenery: the animal corners, the layers and the rainbow

Scenery makes the world beautiful and never competes with a task. A child of 4 to 6 looks first
at what moves, has a face or is bright, and finds the way by landmarks, not by left and right.

- **Four animal corners on the map** (`src/core/corners.js`). Outside the way, each corner is
  one quiet area with its own ground, one landmark and one animal family: the orchard (apple
  tree, hens) beside the start, the ice corner (igloo, penguin and chick) beside the shop, the
  dino valley (a long-neck plant eater and its baby) and the outback (eucalyptus, a kangaroo
  with its joey). Which corner is at the top changes between rounds, as the side of the detour does. Only a
  few trees and flowers are sprinkled between them.
- **The way runs along the long side of the screen:** from left to right in landscape, from the start at
  the top to the shop at the bottom when held upright. Two corners lie beside the start and two
  beside the shop.
- **The friend's own animal is never scenery.** For a child whose friend is a dino, a
  penguin or a kangaroo, the mountain corner (snowy peaks, rhododendron, a yak) takes that place.
- **A rainbow rises on the far horizon.** Along the top of the map the meadow ends in a line of
  hills with paler hills behind them, and behind those the rainbow's bow stands in the sky,
  wide and pale, its feet never seen. The horizon stays in its place while the map moves under
  it, as far things do; a tap there means the map beneath. At the ice-cream shop the same
  rainbow is seen far away behind the hills. It is pastel, does not move and cannot be tapped.
- **A tapped animal hops once and makes its sound,** then rests a moment. No points, nothing to
  collect, no word. A corner keeps away from every way and place, and a tap on a place always
  means the place.
- **A close-up shows its corner far away, in layers** (`BACKDROP`, `drawLandscape`): sky, a far
  layer, the middle hills, the obstacle's ground, then the task. The farther back, the paler
  and plainer. The corner's landmark and animals stand on the far hill as pale shapes of one
  colour, without faces, at the left edge or beyond the stage, never behind the pieces. They do
  not move and cannot be tapped: in a close-up a tap is always an answer. The villages in the
  middle of the way and the bridges keep the plain meadow.
- **Nothing countable beside a counting task:** the apple tree far away has no apples.
- **No task colours in the scenery:** only soft, muted tones (`src/view/sceneryart.js`).
- **Nothing scary:** round shapes, soft eyes, no teeth, no animal that chases.

*(Tests: `corners.test.js`; the play test `animalCorners`.)*

### The sun: the day's play time

Children of 4 to 6 cannot read a clock, and stopping is hard when it comes as a surprise. So the
map shows the day's play time as a sun (`src/core/daylight.js`):

- **It goes through the sky of the horizon, from left to right.** At the start of the day's play
  it rises behind the far hills on the left, in the middle of the play time it stands highest,
  and when the minutes are used up it sinks behind the hills on the right, left of the Home
  button. It passes in front of the rainbow.
- **In the last quarter the evening comes:** the sun turns orange and the whole map and the horizon take on a
  soft, warm light (the map is multiplied with a warm colour, so every colour keeps its place
  apart from the others). The round that ends then ends with the friend's sleepy line and the
  good-night picture, as before.
- **It is no timer:** only on the map, never in a close-up or on a stage; it moves too slowly
  to watch, has no face, cannot be tapped, and stands in the horizon's sky, behind the hills, so
  it never hides a place.
- **No sun without play time:** a guest and a parent practising one obstacle see none. After
  "play once more" the sun stays low on the right, in the evening light.

*(Tests: `daylight.test.js`.)*


## 3. Controls

- **Only two gestures:** tap and drag. No swiping, no long press, no multi-finger gestures.
- **Tap to move:** the child taps a place and the figure walks there by itself.
- **Walking by itself:** through an opened door, over a mended bridge, after the slide, and the
  last stretch home need no tap.
- **After a pause on the map the friend shows the way:** it runs a little ahead, hops and comes
  back, and the next place lights up softly (after 8 seconds, in the first two rounds after 4). At
  a fork it shows one way after the other, so the choice stays the child's (`waysOn` in
  `src/core/round.js`). A tap ends it at once. *(Tests: `round.test.js`; the play test
  `friendShowsTheWay`.)*
- **Every tap on the map is answered.** One that leads nowhere makes a figure hop, a tree sway or a
  small ring appear on the meadow. No points, nothing to collect.
- **Large targets** with generous hit areas; a ball let go anywhere on the machine goes in.
- **Error tolerant:** a piece let go somewhere else goes back without a mistake.
- **No menus for the child,** only a Home button; the edge buttons answer only real taps
  (`src/core/tap.js`).
- **Protected parent area,** reached through a multiplication question only adults can answer.
- **Landscape and portrait:** the game follows the device and never asks to turn it. Held upright,
  a close-up shows only the part the child plays in, so things stay big enough for a finger; when
  the way is open the picture widens to the whole stage. Look at every new scene in both.


### Interaction in a close-up

- **A tap is enough; dragging is never needed.** A small finger taps better than it drags. With one
  open place, a tapped thing flies there by itself (and a tapped thing in a pan or basket comes out
  again). With several, the thing lights up and a ring marks **every** open place, right or wrong;
  a tap on one sends the thing there, a tap beside them puts it down, and that is no mistake. The
  ring is never filled, so it does not change a colour that means something. What happens at the
  place is the same as after a drag (`tapSpots`, `tapped` in `CloseUp`). *(Tests: `node e2e/play.mjs
  taps` plays every obstacle with things to move by taps alone.)*
- Only tap and drag. With one target, targets are big; a ball let go anywhere on the machine goes in.
- **With more than one target, no target lies on the way to another one, and none blocks the way.**
  The things to take hang on a board over the row of targets, as the planks over a bridge, and the
  child takes each one down to its target. Only a target itself catches (its mouth, its glass, its
  card, with a little room around it), never a whole machine or a whole column over it; a thing let
  go between targets goes back, and that is no mistake. Every such obstacle has a test with
  `crossedWays` (`core/drop.js`), which walks the straight way from every thing to every target
  through the real catch function.
- While a thing is in the hand, the target that would take it glows (`aimOf` in the scene,
  `aim` in `CloseUp`), as the plates of the cookie tray do.
- The pieces lie close to where they go; nothing to carry, no walking inside a close-up.
- The buttons at the edge (Home, the way back) answer only real taps (`core/tap.js`,
  `view/tapbutton.js`).


## 4. Language and text

- The child never sees written text. The game draws only digits (and Piko's sleeping "z z z").
- Only a few lines are spoken: a hello, Piko's help ("Let me try!",
  "Let's go another way!"), and a line where a picture cannot say it (the locker number, "Two
  balls are already in. Count them too!", what to do at the knocking automat in its first three
  plays). The other automats and bridges themselves are silent.
- All lines live in language files: German, English and Nepali, chosen per child; more
  languages can be added without code changes (`src/data/lang/`).
- Written text is only for the parent pages.
- **Every line is said in one way:** one sentence that is clear, unambiguous and complete. There
  is no word limit; of two equally good sentences take the shorter one. No variants
  (`test/languages.test.js`).
- Every key exists in German, English and Nepali, each **written in its language, not translated
  word for word**: the same meaning and placeholders, phrased the way a child of that language is
  spoken to, with the words its preschools use for the maths (`mehr`, `weniger`, `gleich viele`).
- No sound words ("Hmm", "Psst"); lines never overlap (the director plays them one by one).

## 5. Help levels

No help is given at the start of a task: only the question is shown (rule 30). Help comes one
step at a time after 9 seconds without a move or after a mistake (`src/core/help.js`):

1. **Hint, without words (Piko knows where):** Piko's hand shows the next step: from the shelf to
   the slot, along the gaps, to the button. Always right, never which piece or how many.
2. **Piko's try (Piko guesses the math):** "Let me try!" Piko does it himself, counting aloud
   where an amount is asked, and is right only about half the time (`src/core/piko.js`). A wrong
   piece of his is not the child's mistake. The child sees whether it fits and checks it.
3. **Emergency solution (not Piko's):** only where no other way is left: all steps but the last
   are done, and the last piece or the button blinks so the child finishes. Always right, not
   part of Piko's 50 %.
4. **Avoid:** where there is another way, Piko offers it instead of step 3. The hard task comes
   back later in an easier form.

**Failing is allowed where there is another way.** As long as a place has a way around it, there
is help but never the answer. Only where no other way is left does the emergency solution come,
so the child always gets home. Help also brings back what the child had outgrown: the arrow of the
controls, and the dots beside a digit (rule 27).

In a close-up the four steps are `showSteps()`, `pikoTries()`, `rescue()` and `otherWay()`. The
question gate has no ladder: it has a hint and a second try (section 6).

## 6. The stages and the sheets

The question gate plays a stage ([stages.md](stages.md)) or a practice sheet. They follow the
same rules as the close-ups, and these besides:

- **No story and no characters on a stage:** the game's own voice asks, the stage shows what every
  answer does. Only three things are spoken: the question, the number words while counting, and
  the result of an answer that did not fit. Everything else is shown.
- **A question sounds like a question by its words:** it starts with a question word ("Wie viele
  …?", "Wo …?") or a verb ("Sind auf beiden Tellern gleich viele Kekse?"). No fragments such as
  "Gleich viele?", no tricks with the pitch. A how-many question names the place it is about ("auf
  dem roten Teller"), so it is clear without looking.
- **A question sounds like a child would say it:** everyday words and one thought at a time ("Wie viele Bären
  bekommen kein Eis?", not "Wie viele Bären sind es mehr als Eis?"). No word with a second meaning ("Glocke" for
  a lid, "gleich verteilen"), and no question where "yes" means that something is wrong.
- **A red circle marks the place a question is about**; a red laser dot points at single things.
- **The answer buttons carry no words:** a tick, a cross, number cards with the digit and its dots,
  or a tap on a thing in the scene. No answer is ever a card with a word on it
  (`src/stages/test/no-word-cards.test.mjs`).
- **One mark for done, go on and yes** in the whole game: a green circle with a white tick; "no" is
  a white circle with a red cross. Both come from `src/stages/src/stage/marks.js` (`okFace`,
  `okSvg`, `tick`); `test/marks.test.js` checks that no stage keeps a tick of its own. The way back
  (the signpost arrow, top left) and Home (the house, top right, two taps) are the same everywhere.
- **A right answer at the gate gets only the short tick,** its result is not said: the door that
  opens tells the child. A first answer that does not fit gets a hint, a picture where there is one
  (the things to count blink one after another, the free places light up, the cover turns
  see-through), and one more try. Only where no picture can show it is the question said again.
  Wrong after the hint too: the stage shows the right answer and says it.
- **No general rules in spoken sentences.** A result says only what lies on the table now ("Jetzt
  ist das Loch voll."), never a rule that is not always true ("Zwei Rechtecke sind ein Quadrat.").
- **Numbers small and said in the child's words:** "eine Haltestelle", "ein Uhr", never "eins
  Haltestellen".
- **The child's own pace:** a stage measures how long the child takes between two counting taps
  and before an answer (a running mean, kept per child). With no tap it counts on by itself after
  about one and a half times the child's pace; after about twice the usual answer time the answer
  buttons pulse softly, without a word. There is never a time limit.
- **Moving a thing:** tap it and then its place, or drag it. A single destination pulls from a
  generous distance (`MAGNET`); with several, each pulls only from close by (`NEAR`), none lies on
  the way to another (`src/stages/src/core/targets.js`), and the one that would take the dragged
  thing glows. Things to drag lie at least a hand's width apart, and a touch a little beyond their
  edge counts.
- **Big and high:** the table starts at 250 of 720 px; beads, blocks and buttons are 70 to 130 px.
- **Dragging follows the finger in every position of the device:** sideways, upright (the
  stage is laid out for the narrow screen) and turned in the middle of a question. The finger is read only
  through `src/stages/src/core/stage-point.js`. Check every stage in a browser in both
  positions, with a drag.
- Captions show what is said when the device cannot speak.

## 7. Rules for every place

Every place on the map (a village and its automat, a bridge) follows these rules, also everything
built later. Where a test checks a rule, it is named; the other rules are checked by playing.
The numbers stay fixed, because code and other documents refer to them.

**Setup**

1. **The place explains itself; no helper explains.** An automat or a bridge shows by itself what
   it needs. A scene shows exactly one obstacle, and the task is played on that obstacle. The
   child does the task alone, so a wrong answer is possible. *(Test: `obstacles.test.js`, for
   every obstacle: the question shows without sound, a wrong answer is possible and noticed.)*
2. **Every task trains a skill** from `skills.json`, with levels and its place in the one skill
   tree; no skill, obstacle or level names an age. *(Tests: `catalog.test.js`, `skills.test.js`.)*
3. **What the child needs lies visibly nearby,** in the same scene: in a basket, on a shelf, on a
   board over the bridge.

**Feedback**

4. **The result is visible and needs no judgement.** What is wanted is shown (a display, a sign,
   a plan, the far basket), and after a try the child can compare: balls line up against the
   display, a lamp lights for each ball inside, a cable hangs across.
5. **No "wrong" said aloud, no points, no stars.** A mistake is counted for the learner model,
   but the child only meets the situation: what has no partner wobbles, the piece goes back.
6. **After solving, nobody praises and the way opens.** The obstacle opens with a sound and a
   small movement; Piko hops. Nobody says thank you, also not at the ice-cream shop.

**Language**

7. **Few, spoken-only sentences in very simple language; no text to read.** The game draws only
   digits as text, apart from Piko's sleeping "z z z".
8. **Every line is said in one way:** one sentence, clear, unambiguous and complete. No variants.
   Of two equally good sentences the shorter one is taken. *(Test: `languages.test.js`.)*
9. **No sound words** such as "Mmh", "Hmm" or "Psst" that a voice spells out letter by letter.
   *(Test: `i18n.test.js`.)*
10. **Lines come one after another and never overlap.** *(Test: `speech.test.js`.)*
11. **Every line exists in German, English and Nepali,** with correct number words.
    *(Test: `languages.test.js`.)*
12. **Each language is written on its own, not translated word for word:** same meaning and
    placeholders, but phrased the way a child of that language is spoken to. *(Checked by a
    native speaker; the test checks the placeholders.)*

**Help**

13. **Help levels** as in section 5: no help at the start; then the hand, then Piko's try (right
    about half the time), then the detour where there is one, and only where no other way is left
    the emergency solution. A failed stretch task costs no level. The hand alone does not make a
    task unclean: it shows where, not the math. *(Tests: `help.test.js`,
    `piko.test.js`, `learner.test.js`.)*
14. **Nobody counts along; the child counts.** Putting balls in, filling a basket, striking a bell
    say no number. Only Piko's try (help level 2) counts aloud.

**Route and generator**

15. **The hard route has fewer places and fewer tasks than the easy detour.** The short route has
    one task that stretches the child (two in the largest round); every way round it costs more
    tasks, each easier, and no way leads past a closed village. *(Test:
    `generator.test.js`.)*
16. **Opened ways stay open, and the child can go back.** *(Test: `graph.test.js`.)*
17. **The result goes into the learner model:** solved, solved with help, or avoided. *(Test:
    `learner.test.js`.)*

**Controls**

18. **Only tap and drag,** with big targets and generous hit areas. The edge buttons answer only
    real taps. *(Test: `tap.test.js`.)*

**Few words**

19. **As few words as possible; pictures carry the meaning.** At the start of a task there is no
    line at all, unless the question can only be heard, or in the first three plays of the knocking
    automat, whose steps the pictures did not make clear enough. No word limit: a line is as long as it
    must be to be clear and complete, and no longer.
20. **A math question is unambiguous in picture, and in words where there are words.** A display
    shows the digit together with its amount; a spoken line that names a number names it with the
    thing ("My backpack is in locker four!", "Two balls are already in.").
21. **No instruction at the start.** Not even a hello; the shop blinks three times, quickly and brightly and
    invites by itself. *(Test: `closeups.test.js`.)*
22. **The end is shown, not told.** At the shop the child picks a card, both get their ice cream
    and eat it on the bench; nobody says a word. *(Test: e2e `firstRoundOnTheMap`.)*

**Way home**

23. **The last stretch walks by itself.** Once no task stands between the child and the shop,
    the rest of the way is walked automatically, Piko running ahead.
24. **Through the opened way.** When a door opens or a bridge is mended, the child's figure and
    Piko go through it together in the close-up, to the slide and on. On the map they stop in
    front of a closed door; after a mended bridge they already stand on the far bank.

**Bridges**

25. **A bridge opens from either side.** A tap on either bank of a broken bridge, or on the
    bridge itself, brings both to it and opens its close-up, for every kind of bridge.

**Pointing**

26. **What is asked lights up; help points.** While a child learns how an obstacle is played,
    its parts light up one after another at the start and an arrow stays where the next thing
    goes (never which piece). Piko's hand shows the next action only as help, never the answer.
    *(Test: `controls.test.js`.)*

27. **A digit comes with its amount while the child is still learning digits.** On an obstacle's
    beginner levels a digit is shown with its amount (balls, dots in rows of up to five); on
    higher levels it may stand alone. Help after a pause or a mistake brings the amount back. Where
    the digit itself is the answer (the locker wall), the choices are bare digits from the start,
    because dots could be counted. Today each obstacle's level table decides when the dots go
    (`src/data/tasks/`); a line per child from the learner model (digits up to the largest learned
    level of `numeral-set` stand alone, in every task) is planned, not built.

**Reason for the action**

28. **Math is solved for a purpose: every task has a situation that needs it** ([concept.md](concept.md), section 3). The
    scene creates a situation that can only be resolved with the math, and the situation is at
    the same time the explanation. Check every new task and place with the sound off:
    (1) Is it clear what blocks the way? (2) Does a picture show what is wanted? (3) Does solving
    it visibly lift the block, by itself? (4) Is the situation one the child knows from life? If
    an answer is no, the task needs its own situation before it is built. A scene never shows a
    need the task does not meet, and never two needs. The map shows only the way through (a
    village's door, a broken or whole bridge), never the obstacle inside a village.

**Nodes and obstacles**

29. **A node is a black box; an obstacle is the task** ([concept.md](concept.md), section 3). A village is crossed once
    every obstacle inside is solved; its door opens only then. An edge is one obstacle. Every
    obstacle visibly blocks the way, shows what it needs, has its material beside it, reacts
    with its body, and opens the way when solved. Every obstacle names when it looks: `button`,
    `piece` or `live`. *(Tests: `obstacles.test.js`, `catalog.test.js`, `generator.test.js`: a
    village holds its obstacle, the last one an automat with a door, a bridge is one.)*

**Child-friendly controls**

30. **Show the question, allow the mistake, confirm the right answer** (section 1). Showing *what*
    is asked is wanted from the start; showing *how* or the answer is help (rules 13 and 26).
    *(Check with the sound off: can the child tell what is asked, and after each try whether it
    is right yet? Test: `obstacles.test.js`, the right answer opens the way.)*

**Solvable by design**

31. **Every task has a solution, and every right answer counts.** The generator builds a task
    from a solution, and before the child sees it that solution is played on the obstacle's own
    model; a task it cannot solve is never shown (`src/core/witness.js`). The obstacle judges an
    answer by the task's rule, never by comparing with the one answer the generator had in mind,
    so a task may have several right answers and each of them opens the way. No move uses up
    what a later step needs: a wrong piece goes back, a ball of a still wanted colour rolls back
    into its machine. A machine is a separate step after the obstacle's task is made: it takes
    the solution, makes its rule from it and puts its input pieces into the material instead of
    pieces of the solution; the task is then checked again through the machine. If a task still
    cannot be solved, a simple safe one comes instead and the case is noted. The same holds for
    the practice sheets: a sheet is shown only when it has a solution. Whatever
    order of right moves the child takes, it never gets stuck. *(Tests: `witness.test.js`,
    `obstacles.test.js`.)*
