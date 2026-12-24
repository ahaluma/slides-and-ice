# slides&ice

A wordless browser game that helps children aged 4 to 6 build a deeper understanding of
mathematics. The child and a friend (an animal the parents choose and name in the profile, a dino
called Grunosaurus for example) want an ice cream, and the ice-cream shop at the end of the way is
too inviting to resist. In the code the friend is called `piko`; the game's own names (saved
data, backup files, offline cache) are `slides-and-ice`.

## The game

In a round the child and the friend walk on the map from the signpost to the ice-cream shop. At
the start nothing is said: the shop blinks three times, quickly and brightly, so the child sees the goal. On the way:

- **Villages:** each holds one automat in front of its door. The child throws as many balls into
  the automatic door as its display shows, strikes a bell as often as the hammer did, plugs each
  card of things into the digit that says how many, finds the wagon counted from the engine, taps
  the locker whose number the friend says, sorts pieces, balances a scale with digit weights, fills
  a ten-frame with five-rods, splits balls into two funnels, puts the missing buttons into a lift's
  countdown, fills an egg carton (friends of five and of ten), pours bowls of balls into a small
  and a large jar, or answers one short question at the **question gate** (taking away, one more
  and one less, one to one, sharing fairly, amounts stay the same, doubling, the same amount shown
  differently, the mistake in a pattern, and the practice skills such as weight, money and the
  clock), played on a small stage such as the cookie tray, or on a practice sheet.
- **Bridges:** the child mends the plank bridge (continue a pattern, find the missing number),
  levels the seesaw, fills the stone bridge with the right shapes, lays tiles after a building
  plan, picks the ball machine with the better chance, builds a stair of growing steps, lays a
  board long enough over a stream, lays two planks that meet on a stone pier, or lays the mirror
  image of a butterfly's wing.
- **Machines:** at some obstacles a machine changes a piece (colour, form, one less, one more)
  before it fits.

- **Playground:** a dead end off the start, a striped tent. The child may play
  up to two games in a round (then the tent is shut):
  memory or "find the pair" (shapes and digits) with the friend, who plays so that the child wins
  about two games of three, or a bubble shooter for one that cannot be lost. The only choice in a
  game is one, two or three stars. Nothing there counts for the learner model.

After each obstacle both climb a slide and slide down. At the shop the polar bear holds out two or
three cards (1 to 10, as a digit or as dots); the child taps one and both get that many scoops,
then they sit on the bench and eat. What the child did on the way goes into the learner model,
which builds the next round. After a pause or a mistake the friend helps, one step at a time.

## Documentation

| Document | What it is about |
| --- | --- |
| [docs/concept.md](docs/concept.md) | why the game is built this way: goal, story, design principles, world model |
| [docs/ux-guide.md](docs/ux-guide.md) | how it looks, sounds and reacts: graphics, colours, controls, language, help, and the numbered rules every place follows |
| [docs/learner-model.md](docs/learner-model.md) | how the game measures what a child can do: levels, skill tree, reviews, traps, the size of a round |
| [docs/obstacles.md](docs/obstacles.md) | every automat, bridge and machine: what happens, skill, levels, help, code |
| [docs/stages.md](docs/stages.md) | the eight stages and the sheets the question gate plays |
| [docs/skills.md](docs/skills.md) | the skill map: what is built, what comes later, the skill tree |
| [docs/architecture.md](docs/architecture.md) | where the code lives, how a round is built, checklists for adding to the game, tests |
| [docs/technical.md](docs/technical.md) | the technical reference: start-up, the generator and the mission format, the round's state machine, scenes, the question gate's questions, storage keys, offline support, build, CI, tests, debugging hooks, tuning constants |
| [ASSETS.md](ASSETS.md) | third-party assets and their licences |

If a document disagrees with the code, one of them is out of date: fix it in the same pull request.

## Run it

```sh
npm install
npm run dev       # development server
npm test          # unit tests, then the stages' tests (npm run test:stages)
npm run lint      # ESLint and Prettier's check; npm run format fixes the formatting
npm run build     # static build in dist/, works offline after the first visit
npm run test:e2e  # plays the built game in headless Chrome
npm run simulate  # simulated children play many rounds: how the game behaves over weeks
```

## Deployment

Every push to `main` runs the tests, builds the game and deploys `dist/` to GitHub Pages
(`.github/workflows/pages.yml`); `.github/workflows/test.yml` runs the tests on every pull request.
In the repository settings, Pages must use **Source: GitHub Actions**: serving the branch
directly does not work, because the browser cannot run the unbuilt source.

### Cloudflare Workers

`wrangler.jsonc` serves `dist/` as static assets, with no Worker script. The job `cloudflare` in
`.github/workflows/pages.yml` deploys it with `npx wrangler deploy`, after the tests and the
play-throughs pass and from the same build that goes to GitHub Pages, so a failing `main` never
goes live on Cloudflare either. It needs two repository secrets (Settings > Secrets and variables
> Actions):

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token from the template "Edit Cloudflare Workers"
  (permission Workers Scripts: Edit on this account).
- `CLOUDFLARE_ACCOUNT_ID`: the account id shown in the Cloudflare dashboard (Workers & Pages,
  right-hand column).

Cloudflare's own Git connection must stay off: in the Worker's Settings > Build, disconnect the
repository, or it builds every push to `main` again without waiting for the tests. The Worker
need not exist beforehand: the first deploy creates it. The custom domain `slides-and-ice.ahaluma.org` is set in the Cloudflare dashboard
(Worker > Settings > Domains & Routes); `wrangler.jsonc` has no routes, so deploys leave it as it is.

## Pages and profiles

- **Landing page:** on the meadow of the map, a big ice cream next to a wooden sign with the name
  of the game and one big round picture per child. Tapping a picture starts the game; that tap also
  unlocks sound, speech and fullscreen.
- **Parent page** (`#eltern`, behind a multiplication question): child profiles (name, age 4 to 6,
  picture, the friend's animal and name, language, play minutes per day), a learning
  report per child, "play yourself" (a guest round that saves nothing), one obstacle on its own at
  any level, save and load progress, install as
  an app, technical notes.
- **Play time** is counted per child and day and checked at the end of a round: when it is used
  up, the friend says it is very sleepy and a good-night picture shows. "Play once more" on the
  parent page allows one more round today.
- **Privacy:** everything stays in the browser's localStorage on this device. There is no account
  and no server. "Save progress" saves a copy as a file and loads it back, also on another device.
- **Openness:** the parent page opens with a word to parents (no advice to give young children a
  smartphone; read first, then decide) and says that the game is developed with AI tools.
- **What the child learns:** the parent page lists every automat and bridge with what the child
  does there, the skills it trains and a tip for practising the same skill in everyday life, in
  all three languages.
- **Imprint and privacy policy:** not part of the game. They live on the main site,
  `https://ahaluma.org/impressum.html` and `https://ahaluma.org/datenschutz.html` (German), one
  copy for all games, linked small at the foot of the landing page and on the parent page
  (`src/ui/legal.js`), next to a link to the game's page for parents there
  (`https://ahaluma.org/slides-and-ice/`). The links need the internet.
- **Search engines:** `index.html` names `https://slides-and-ice.ahaluma.org/` as the one address to
  list, because GitHub Pages serves the same build. The preview picture for shared links is on the
  main site (`https://ahaluma.org/images/vorschau.jpg`).
  `public/robots.txt` allows search and AI answers and asks not to train AI models on the content; it
  names the main site's sitemap, which lists the game.
- **Android and iOS:** landscape only in the game. Android gets fullscreen and an install button;
  on iPhone and iPad the game runs without browser bars when added to the home screen. Where the
  device is held upright, a picture asks to turn it, and the game and its speech wait. The
  iPhone and iPad home-screen app shows itself sideways even while held upright.
