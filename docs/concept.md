# slides&ice: Game Concept

This document says **why** the game is built the way it is: the goal, the story, the design
principles and the world model. It describes the game as it is built now.

- How the game looks, sounds and reacts, and the rules every place follows: [ux-guide.md](ux-guide.md).
- How the game measures what a child can do and picks the next task: [learner-model.md](learner-model.md).
- Every automat and bridge, its skill, levels and code: [obstacles.md](obstacles.md).
- The stages the question gate plays: [stages.md](stages.md).
- Which skills exist and which come later: [skills.md](skills.md).
- Where the code lives and how to add to it: [architecture.md](architecture.md).

If a document disagrees with the code, one of them is out of date: fix it in the same pull request.

## 1. Goal and audience

slides&ice is a browser game that helps children aged 4 to 6 build a deeper understanding of
mathematics without needing to read.

- **Platform:** runs in the browser, installable as an app, fully playable offline.
- **Technology:** Phaser, drawn in code; the pages around the game are plain HTML.
- **Input:** tap and drag, the same with a finger or a mouse.

## 2. Story

The child and a friend want an ice cream. Nobody is lost and nobody needs help: the two are
friends, and the ice-cream shop at the end of the way is so inviting that no other reason is
needed to go there. Every round is short and has a new map.

**The child's own character:** the child plays a small figure that wears their profile picture
(the chosen animal or a photo) as its head. The child taps a place, the figure walks there, and
the friend follows, on the map and in the close-ups. A guest plays the fox.

**The friend:** in the profile the parents choose the friend's animal (one of the profile
animals, a dino too) and give it a name, for example a dino called Grunosaurus. The friend walks
with the child, helps where help is needed ([ux-guide.md](ux-guide.md), help levels) and eats ice cream with the child at the
end. The friend looks like the child's own figure, on two legs and exactly as big, without the
backpack and in a shirt of its animal's colour; its head is its animal's face. A guest's friend is a
sheep without a name. In the code the friend is still called `piko`
(the game was called Piko the Lamb before), and below "Piko" means the friend.

**Start of a round:** no words and no instruction. The map opens at the ice-cream shop (in a big
round the camera then travels back to the child), and the shop blinks three times, quickly and brightly, so the
child sees where the way ends. No hello, no firework. The shop is the brightest thing on the map and a little bigger than a village: a pink
cottage with a red roof of round tiles, a giant ice cream on its ridge, a mint awning over the
window where the polar bear looks out, a mint door, bunting and two kingfishers on the eaves. Only a parent practising one obstacle gets a hand that shows the
way. A round that is stopped early is not kept, but every task finished in it is saved at once.

**On the way:** every village holds an **automat** in front of its door, and every bridge is
broken. The child solves the automat or mends the bridge; the way opens, both climb a **slide**
and slide down, and are back on the map.

**At the ice-cream shop:** once nothing stands between the child and the shop, the last stretch
is walked by itself, the friend running ahead. Both walk in. Nobody says a word: the polar bear
holds out two or three cards. Each card shows an amount from 1 to 10, as a digit or as dots in
rows of up to five; how many cards, which amounts (never two the same) and which look are random
(`src/core/icechoice.js`). The child taps a card and the bear scoops that many scoops, onto a cone
for the child and one for the friend. Every card gives ice cream, so nobody goes away empty; the
bigger number gives the taller ice cream, so the child learns by itself which number is bigger.
The choice is not recorded in the learner model. Then both sit on the bench beside the shop and
eat with relish for about two seconds. No thank-you. A big "next" arrow starts a new round. A sun
on the map goes from left to right as the day's play time is used, and the map turns to evening
light near the end, so the end never comes as a surprise ([ux-guide.md](ux-guide.md), the sun). When
the day's play time is used up, the friend says it is very sleepy, a good-night picture fades in
(a starry sky, the friend asleep), and a tap goes back to the start page.

**Piko knows where, not the math.** The friend helps only when help is needed (after a pause or
a mistake, [ux-guide.md](ux-guide.md), help levels). It knows where the slot, the gap and the pieces are, and its hand always
shows that right. At the math itself it is a child too: when it has a go ("Let me try!"), it is
right only about half the time, so its try is a proposal the child checks, never the answer.
**The emergency solution is not Piko's:** only when no other way is left does the right solution
come, so the game goes on; it does not count in Piko's 50 %.

## 3. Design principles

### Why math is always solved for a purpose

1. **Young children cannot read the task, so the situation must explain it.** A child of 4 to 6
   understands only a few spoken words. A situation they know from life (a door that wants
   something, a bridge with a hole, a seesaw hanging crooked, chicks waiting for food) says
   *what* to do without words.
2. **A purpose makes the math meaningful.** Children learn numbers by using them for something:
   sharing grains fairly among chicks, building a stair, filling an egg carton. Counting five balls
   *so the door opens* is the same skill as counting five dots, but the child knows why the
   number matters and when it is right.
3. **The situation is the feedback.** Because the need is visible, the child sees by themselves
   whether it is met: the balls line up against the display and one has no partner, the plank
   falls back, the seesaw hangs crooked. Nobody has to say "right" or "wrong" (rules 4 and 5 in [ux-guide.md](ux-guide.md)).
4. **Motivation comes from the story, not from points.** The child wants to get to the ice-cream
   shop. There are no stars or scores (rule 5); the open way, the slide and the ice cream are the
   reward.
5. **A real choice of route needs real obstacles.** The child can only weigh a short, harder way
   against a longer, easier one (section 5) if each task is an obstacle on the way, not a quiz
   beside it.
6. **One clear need per scene keeps it understandable.** Every close-up shows exactly one
   obstacle, and the task meets exactly that one (rules 1 and 28).

### A node is a black box; an obstacle is the task

**A node is a black box, like a little village.** Inside a village there can be things to play
with or look at (a slide) and **0 to n obstacles**, which are the math tasks.
The village's way out is its **door**; the door is no task of its own and opens once every
obstacle inside is solved. On the map a village shows only its hedge, its house and its door with
a lamp (red while closed, green when open); what is inside appears only in the close-up. Today
every village holds exactly one automat; several obstacles per village are possible later. An
**edge** that is a bridge is exactly one obstacle: the broken deck.

**An obstacle is the task.** Every obstacle follows one pattern (rule 29 in [ux-guide.md](ux-guide.md)):

1. **It visibly blocks the way.** A closed door behind an automat, a river without a deck, a
   stair with missing steps.
2. **It shows by itself what it needs.** A display with a digit and its balls, gaps in a deck, a
   plan on a crate, a crooked seesaw, holes shaped like stones, a sign over a funnel.
3. **The material lies right beside it, and the child puts it straight in.** Balls in a basket,
   pieces on a shelf or a board hanging over the bridge. No carrying, no walking inside a close-up.
4. **It reacts with its body, never with "wrong".** Balls fall back, a plank wobbles and drops,
   the seesaw tips, a board tips into the water, a locker opens empty. The child sees the
   mistake by themselves, and the learner model counts it.
5. **Solved, it clears the way.** The door opens or the bridge holds, and both walk on.

**When the obstacle looks.** Every obstacle names one of three ways (`checks` in
`src/data/obstacles.json`):

- **button:** the child decides when it is done and presses the button (automatic door, two
  funnels, change automat, knocking automat, the question gate). This is needed where an amount is
  asked: nothing stops the child at the right number, so the child counts and decides.
- **piece:** every piece is checked the moment it goes in (bridges with gaps, sorter, scale,
  lockers, flash window, plugs, train, lift, eggs).
- **live:** the obstacle shows its state all the time (the seesaw tilts with every piece).


### Other principles

- **As little language as possible** ([ux-guide.md](ux-guide.md), language).
- **The child can go home at any time** (the Home button), and progress is kept. Resetting
  progress is only possible in the parent area.


## 4. Two views: map and close-up

1. **Map view:** the whole round at a glance: the child and the friend, the ways, the villages,
   the bridges, the rivers and the goal (the ice-cream shop). The child taps the next place and walks there. A
   village shows only its door, closed or open; a bridge shows whether it is broken or whole. A
   broken bridge opens its close-up from either bank, and a tap on the bridge itself works too
   (rule 25).
2. **Close-up:** when the child reaches a place with an obstacle, a detailed scene opens with a
   landscape (sky, hills, flowers), the obstacle with its material, and the child's figure and
   Piko on the near side. Each obstacle has its own close-up; what they share (the stage, the
   figures, the slide, the help ladder, the way back) is one base
   (`src/scenes/CloseUp.js`). Every automat and bridge is described in [obstacles.md](obstacles.md).
3. **Back to the map:** once solved, with or without help, nobody praises: the obstacle opens
   with a sound and a small movement, and Piko hops. Both walk through the door or over the
   bridge to the slide, climb it, slide down, and the map comes back with the way open. After a
   bridge they already stand on the far bank (rule 24).

If the child needs the detour (help level 4), Piko says "Let's go another way!" and the map
comes back with the start of the other way shown.

### Slides: the fun way out

Behind every automat's door and on the far bank of every bridge stands a slide. A slide is no
task and asks nothing: it is the reward of the open way. There are eighteen kinds
(`src/data/playthings.json`, shapes in `src/playthings/slide/shapes.js`):

- **Eight built ones** (`src/view/slideart.js`): spiral, wave, tunnel, double, steep, humps, curve
  and treehouse.
- **Ten of nature** (`src/view/natureslides.js`), each one thing of the landscape that happens to be
  a slide: waterfall, rainbow, leaf, flower, mushroom, hollow trunk (`log`), snail shell (`snail`),
  iceberg, honeycomb (`honey`) and a feather from a bird's nest (`feather`). They stand in the
  light of the painted land, in soft colours, without faces. In the trunk and the shell a rider is
  out of sight for a moment, as in the tunnel. No chrome, no neon: slides fit the picture book.

Each place keeps its slide, and no slide comes twice in a round, so the child meets new slides on
the way.

### Machines: a tool at an obstacle

Some obstacles can take on a **machine** (`machine` in `obstacles.json`): the colour and form
machine at the stone bridge, the minus-1 machine at the lift and the stairs bridge, and the plus-1
machine at the plank bridge with numbers. The obstacle then lacks one or two of its pieces;
instead raw pieces lie there that the machine turns into the missing ones. A machine is never a
task of its own: it comes only at a level of the obstacle the child has already learned without
it, as the short, harder way, and counts for the obstacle's skill and for `transform`. Feeding it
is never a mistake, and a changed piece that does not fit goes back as it was, so nothing is ever
lost ([obstacles.md](obstacles.md), section 4).


### The question gate

The game knows three kinds of obstacles and no others: **automats**, **bridges** and the
**question gate**, which is a special automat. There are no practice stations, on the map or
anywhere else: the game is a game, not practice for school. Help
after a mistake stays where the child is: at the obstacle (Piko's hint and try, the detour) and in
the next rounds (smaller numbers). Skills that no automat can show by itself are asked at the
**question gate** on the way home: one short question on a stage ([stages.md](stages.md)) or a
practice sheet, before a village's door ([obstacles.md](obstacles.md), 2.14).

## 5. World model

### World and regions

The world is the child's playground. It has **regions** (today meadow and forest); a region gives the look
and its fruit (apples on the meadow, berries in the forest), which the seesaw uses.

### Mission

A mission is one round (`src/data/missions/piko-lost.json`): a region, a generated path network,
a start (the child and the friend) and a goal (the ice-cream shop), and its state.

Every round is played on **one way** (`WAY` in `src/core/generator.js`) from the signpost on the
left to the ice-cream shop on the right. Villages stand along it, and the way grows longer with
the child: two villages in the smallest round, seven tasks in the largest. It grows long, not
wide. Which side a detour lies on, where the stretch stands and the places a little off the line
change every round.

**This shape is settled** (decided on 21 December 2026, after a chain of forks, a ring of eleven
villages round an island and a braid of small villages had each been tried; screenshots of all
of them are kept with the decision). The map stays one way with villages only where there is a
task, and a second way only round a stretch. Later changes tune it (how long the way grows, where
the detour lies, what the villages look like); they do not swap it for another shape. A new shape
needs its own decision first, written down here, before any code changes.

After the second last task and before the last, a fork leads to a dead end, the **playground**
(a striped tent, `WAY.playground`). There the child may play for fun before the last task: memory
and "find the pair", with shapes and digits, with the friend, and the bubbles, for one. Nothing there counts for
the learner model; see [Playground](#playground).

**Every village is closed**: each holds a task, generated for every round from the learner model.
Only the ice-cream shop and the playground stand open (the playground until its two games are played). A village is a gate: every way to or from
it is closed until its automat is solved, so no way leads past it (the child can always walk back
out the way it came).

- **Every task on the way:** an automat at the child's level. One learned level that is due
  again comes back in the first or the last village.
- **The stretch:** from three tasks on, and after the first rounds, one task in the middle
  stretches the child: a little harder than their level, a skill they have not met yet, or a
  bridge; failing it is allowed. It is never the first or the last task.
- **The detour, only round the stretch:** two easy villages on one side of the way, preferably
  with skills the child already knows. The way round the stretch costs more tasks than the way
  over it. A round without a stretch has no second way at all.

The way shows an automat at most once while other skills can bring another: where the skills the
child works on would bring one that stands there already (many skills have only the question
gate), another open skill takes the place. Villages and bridges each have their own few skills in
focus, so a skill that has only bridges never takes a village's place.

**Size of a round = the number of tasks on the way home.** It is measured in play
(`src/core/stamina.js`): from 2 to 7, and every child starts with 2; the first two rounds are always 2. One round says little (one hard task, a parent
who calls the child away), so the size looks at the last three rounds at this size. A round is
*tired* when its second half had more trouble than the first, or took more than twice as long
per task, or the child left it early after playing a task of it. Time is measured against the
child's own usual time on that kind of obstacle (a ball bridge takes several times as long as a
locker wall); a kind the child has played less than twice before is left out. The size shrinks by one (never below 2) when two
of the last three rounds were tired, and grows by one after a round without trouble when none of
them was tired. The first tasks on a new kind of obstacle are neither trouble nor time: they
teach how it is played. The age only sets the upper limit (`maxByAge`: at 4 five tasks, at 5 six, at 6 seven). Every
round is checked (the short route has fewer places and fewer tasks, every way round its task costs
more, its task is not easier than the detour's, places keep their distance, ways do not cross,
rivers only cross their own bridge); a round that fails is generated again.

### Nodes and edges

- **Nodes:** start (a signpost), goal (the ice-cream shop), village (with a task, or open).
- **Edges:** a path (free) or a bridge (one obstacle). Edges work in both directions and stay
  open once solved. "Short" means fewer places and fewer tasks, not a path that looks shorter.

### Task

A task belongs to an obstacle. It has a task type, a skill, a difficulty (the level) and its
params; the task type is only the math (`src/tasks/`), the obstacle is the situation
(`src/obstacles/`). New skills come as new task types; a task type names the obstacles it can be
played on.

### Learner model

The learner model belongs to the child, not to the world: a level per skill, one skill tree,
reviews, smaller numbers after trouble, traps and the size of a round. All of it is in
[learner-model.md](learner-model.md). **The age plays no part in which skill or level comes**; it
only sets how big a round may get.

### Child profiles, play time and pages

Parents create one profile per child: name, age (4 to 6), picture (an animal or a photo),
the friend (an animal and its name), language, and play minutes per day. The age only sets how big a round may get. Play time is
checked only at the end of a round; "Play once more" on the parent page allows one more round
today. All data stays on the device (localStorage); there is no account and no server. Because
of that the game asks the browser to keep the data, the parent page warns when saving failed,
and parents can save a copy of all profiles and progress as a file and load it back, also on
another device.

- **Landing page:** the children's pictures as big start buttons; the tap also unlocks sound.
- **Parent page:** profiles, learning report, "play yourself" (a guest round), one obstacle on its own at any level (the
  question gate too), install as an app, technical notes.
- **Game:** landscape or portrait, as the device is held; fullscreen where the device allows it.


### Playground

The playground (`src/playground/`, `src/scenes/PlaygroundScene.js`) is a place for play, not for
tasks. It is wordless like the rest: a tap on a game, then on one, two or three stars. There is
nothing else to choose, so a small child is not lost before the game begins: whether the friend
plays along belongs to the game and is not asked.

- **Two games in a round:** the child plays at most two games on one way to the shop, any of them
  (twice the same or one of each), so play stays a short break before the last task. A game counts
  from its first move. After the first game the green tick leads back to the choice of games, so the
  child picks the second one; after the second it leads to the map and the tent is shut; a tap on it
  only shakes it. The next round opens it again (`PLAYGROUND_GAMES`, `src/core/round.js`).
- **Memory:** cards face down; two the same stay open. One star: 3 pairs of shapes. Two stars:
  6 pairs of shapes and digits. Three stars: 8 pairs, each a digit and as many dots.
- **Find the pair:** two round cards with pictures; exactly one picture is on both, and the child
  taps it on either card. Then the right card moves to the left and a new one comes. One star:
  3 pictures a card, each shape in its own colour. Two stars: 5 pictures, shapes and digits, in
  different sizes. Three stars: 7 pictures, shapes in every colour (the same shape in another
  colour is not the pair), turned and in different sizes. Digits never turn (a 6 would be a 9).
  5, 7 or 9 cards, so a game always has a winner.
- **Bubbles** (for one): bubbles hang from the top of the table and the child shoots one up from
  below; three or more of a kind pop, and what then hangs on nothing falls. A finger on the table
  shows the way of the shot as a line of dots, also off the walls; letting go shoots, so a tap on a
  bubble is a shot at it. A tap on the next bubble swaps it with the loaded one. Every colour has
  its own shape. One star: 3 kinds, 3 rows. Two stars: 4 kinds, 4 rows. Three stars: 4 kinds,
  5 rows of smaller bubbles, and the line ends at the first wall. The game cannot be lost: nothing
  moves down, nothing runs out, and after three shots that popped nothing a rainbow bubble comes
  that pops whatever it touches. Until the first shot ever a hand shows how it is played.
- **The friend plays along** at memory and "find the pair", always: the game plays the friend's moves. At memory the friend takes turns and
  remembers each card it saw with a chance; at "find the pair" it looks for the pair and its paw
  takes the card when it finds it first. How strong it plays is one number per game and level, kept
  per child (`playground.<id>`): up a little after the child won, twice as much down after the child
  lost. That settles where the child wins about two games of three. In the first games it moves in
  bigger steps, until the other player wins for the first time, so a quick child soon meets a friend
  who wins too, and a slow child one who waits long enough. Within a game
  the friend plays stronger while it is behind and weaker while it is ahead, so neither is without a
  chance (`src/playground/friend.js`,
  tested in `test/playground.test.js` with simulated children who are fast, slow, or remember
  much or little).

## 6. Extensibility

- **Missions are templates:** today the way to the ice-cream shop; others can be added as data.
- **Task types are building blocks:** a new kind of math is a new task type on an obstacle; a new
  situation is a new obstacle ([architecture.md](architecture.md), checklists).
- **Languages are files:** German, English and Nepali so far.
- **Data, not code:** missions, regions, skills, obstacles, levels and lines are JSON.

### Planned: split a complex task into a sub-network (not built yet)

Later, a complex task on the short route can be broken into smaller sub-tasks, and the detour
around it becomes an equal **sub-network** made of those sub-tasks instead of unrelated easy
tasks. Example: the short route asks for "make 7 from 4 and 3" in one step; the sub-network asks
for count 4, count 3, then put them together. It costs more tasks (rule 15 still holds), each a
smaller step, and counts for the sub-skills and, at a lower weight, for the complex skill. While
the other route is open, Piko does not give the answer away on either route.
