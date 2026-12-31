/**
 * The Phaser part of the game: the canvas, every scene and the textures. It is loaded only when a
 * child starts to play (game.js imports it then), so the landing page does not wait for Phaser.
 */
import Phaser from './phaser.js';
import { MapScene } from './scenes/MapScene.js';
import { DoorScene } from './scenes/DoorScene.js';
import { FlashScene } from './scenes/FlashScene.js';
import { FunnelsScene } from './scenes/FunnelsScene.js';
import { SorterScene } from './scenes/SorterScene.js';
import { ScaleScene } from './scenes/ScaleScene.js';
import { LockersScene } from './scenes/LockersScene.js';
import { ChangeScene } from './scenes/ChangeScene.js';
import { GateScene } from './scenes/GateScene.js';
import { KnockScene } from './scenes/KnockScene.js';
import { PlugsScene } from './scenes/PlugsScene.js';
import { TrainScene } from './scenes/TrainScene.js';
import { LiftScene } from './scenes/LiftScene.js';
import { EggsScene } from './scenes/EggsScene.js';
import { JarsScene } from './scenes/JarsScene.js';
import { PlanksScene } from './scenes/PlanksScene.js';
import { SeesawScene } from './scenes/SeesawScene.js';
import { SlopeScene } from './scenes/SlopeScene.js';
import { StonesScene } from './scenes/StonesScene.js';
import { PlanScene } from './scenes/PlanScene.js';
import { WingsScene } from './scenes/WingsScene.js';
import { BallsScene } from './scenes/BallsScene.js';
import { StairsScene } from './scenes/StairsScene.js';
import { BoardScene } from './scenes/BoardScene.js';
import { PierScene } from './scenes/PierScene.js';
import { IceCreamScene } from './scenes/IceCreamScene.js';
import { GoodNightScene } from './scenes/GoodNightScene.js';
import { PlaygroundScene } from './scenes/PlaygroundScene.js';
import { FACE, FRIEND_FACE } from './view/face.js';
import { makeTextures, FINE } from './view/svg.js';
import { iceTextures } from './view/iceart.js';
import { sceneryTextures } from './view/sceneryart.js';
import { natureTextures } from './view/natureart.js';
import { placesTextures } from './view/placesart.js';
import { HudScene } from './scenes/HudScene.js';
import { CLOSE_UPS } from './scenes/closeups.js';
import { app } from './app.js';
import { director } from './game.js';
import { watchScreen } from './services/screen.js';
import { baseOf } from './core/view.js';

/** The class of every close-up scene, by the key that scenes/closeups.js names for its obstacle. */
const SCENES = {
  Door: DoorScene,
  Flash: FlashScene,
  Funnels: FunnelsScene,
  Sorter: SorterScene,
  Scale: ScaleScene,
  Lockers: LockersScene,
  Change: ChangeScene,
  Gate: GateScene,
  Knock: KnockScene,
  Plugs: PlugsScene,
  Train: TrainScene,
  Lift: LiftScene,
  Eggs: EggsScene,
  Jars: JarsScene,
  Planks: PlanksScene,
  Seesaw: SeesawScene,
  Slope: SlopeScene,
  Stones: StonesScene,
  Plan: PlanScene,
  Wings: WingsScene,
  Balls: BallsScene,
  Stairs: StairsScene,
  Board: BoardScene,
  Pier: PierScene,
};
for (const { scene } of Object.values(CLOSE_UPS))
  if (!SCENES[scene]) throw new Error(`No scene class for the close-up ${scene}`);

let game = null;
let screen = null;
const container = () => document.getElementById('game');
const screenSize = () => ({ width: container().clientWidth, height: container().clientHeight });

export function launch(faces) {
  // The faces, and what the map shows from the start: the ice-cream shop, the villages, the trees and the scenery of the corners.
  const setFaces = () =>
    setFace(FACE, faces[0])
      .then(() => setFace(FRIEND_FACE, faces[1]))
      .then(() =>
        makeTextures(
          game.textures,
          { ...iceTextures(), ...sceneryTextures(), ...natureTextures(), ...placesTextures() },
          FINE,
        ),
      );
  if (game) {
    fit();
    setFaces().then(() => {
      game.scene.start('Map');
      game.scene.start('Hud');
      screen.fitSoon();
    });
    return;
  }
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    ...baseOf(screenSize()),
    backgroundColor: '#8fd3f4',
    // EXPAND keeps the base (1280 x 720, upright 720 x 1280, see `fit`) as the minimum and fills
    // wider or taller screens without bars.
    scale: { mode: Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 3 },
    // On a slow device time must not run slower than the clock. Phaser's smoothing cuts every
    // frame down to 1/60 s for the first 120 frames and whenever the page is not in focus; on a
    // device that draws 5 frames a second a wait of half a second then takes many seconds, and
    // steps run into their limits. So the game takes the time that really passed.
    fps: { min: 1, smoothStep: false },
    render: { antialias: true },
    scene: [HudScene],
  });
  // The map starts when the face is a texture; the Hud lies on top of it.
  game.events.once('ready', () =>
    setFaces().then(() => {
      for (const { scene } of Object.values(CLOSE_UPS)) game.scene.add(scene, SCENES[scene], false);
      game.scene.add('IceCream', IceCreamScene, false);
      game.scene.add('GoodNight', GoodNightScene, false);
      game.scene.add('Playground', PlaygroundScene, false);
      game.scene.add('Map', MapScene, true);
      game.scene.bringToTop('Hud');
    }),
  );
  // A step's limit runs at the pace of the frames on a slow device (core/director.js).
  director.frames = () => game.loop.frame;
  globalThis.__slidesAndIce = { game, app, director };
  screen = watchScreen({ fit });
}

/**
 * Sizes the canvas to the screen again. While the pages show, the game is hidden and Phaser
 * measures its box as 0 x 0. Phaser's own resize handler can then take the new size without
 * redrawing, so the canvas stayed 0 x 0 and only the page background showed. So we measure
 * first and then refresh.
 */
function fit() {
  if (!game || container().hidden) return;
  const s = game.scale;
  // The device was turned: EXPAND reads its smallest canvas from the config at every refresh.
  const base = baseOf(screenSize());
  const turned = base.width !== game.config.width;
  Object.assign(game.config, base);
  const changed = s.getParentBounds() || turned;
  // EXPAND fills the box in at least one direction; if neither fits, the canvas is stale (0 x 0).
  const stale =
    Math.round(s.displaySize.width) !== Math.round(s.parentSize.width) &&
    Math.round(s.displaySize.height) !== Math.round(s.parentSize.height);
  if (changed || stale) s.refresh();
}

/** Makes a face a texture (a new one for every child). */
function setFace(key, dataUrl) {
  return new Promise((resolve) => {
    if (game.textures.exists(key)) game.textures.remove(key);
    if (!dataUrl) return resolve();
    game.textures.once(`addtexture-${key}`, resolve);
    game.textures.addBase64(key, dataUrl);
  });
}

/** Stops every scene that runs: the map, the Hud and whatever close-up or ice-cream cart is open. */
export function stopScenes() {
  // A close-up left running would lie over the map of the next start.
  if (game) for (const scene of game.scene.getScenes(false)) game.scene.stop(scene.scene.key);
}
