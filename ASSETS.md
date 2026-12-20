# Assets and licenses

All graphics and sounds are bundled with the game, nothing is loaded from the internet,
so the game works offline.

| Asset | Source | License |
| --- | --- | --- |
| The game world: figures, places, landscape | Drawn in code as vector shapes, in the game's own style | Same as this repository |
| Animal heads for profile pictures: panda, pig, penguin, elephant, giraffe, hippo, parrot, snake (`src/assets/kenney/animal-pack/`) | [Animal Pack](https://kenney.nl/assets/animal-pack) by Kenney | CC0 1.0 (`License.txt` in the folder) |
| Profile animals (`src/ui/avatars.js`) | Drawn in code | Same as this repository |
| App icons (`public/icons/`) | Drawn for this game: `icon.svg` and `icon-maskable.svg` are the sources, the PNGs are rendered from them | Same as this repository |
| Font Fredoka, used on the stages (`src/stages/fonts/fredoka.woff2`) | [Fredoka](https://github.com/hafontia/Fredoka-One) by The Fredoka Project Authors | SIL Open Font License 1.1 (`LICENSE-Fredoka.txt` in the folder) |
| Sound effects | Synthesised in code: `src/core/sfx.js` | Same as this repository |
| Game engine Phaser, bundled into `engine-*.js` (includes eventemitter3, matter-js, earcut, Simplify.js and other small parts) | [Phaser](https://phaser.io) by Phaser Studio Inc. | MIT (the bundled parts: MIT, ISC, BSD-2-Clause) |
| Voice | The browser's speech synthesis, text from `src/data/lang/` | n/a |

The game world uses no asset packs. The eight animal heads from Kenney's pack are only used as
profile pictures on the pages; they are imported through `src/ui/art.js`, so Vite bundles them
with a hashed name. They are replaced by drawn heads when the pages are reworked.

The build strips licence comments from the bundled code, so `public/third-party-licenses.txt` carries the
copyright notices and licence texts of every third-party part. It is served next to the game and linked
from the imprint. Add a section there whenever a new third-party asset or library is bundled.
