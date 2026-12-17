import Phaser from 'phaser';
import { app } from './app.js';
import { Director } from './core/director.js';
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
import { StonesScene } from './scenes/StonesScene.js';
import { PlanScene } from './scenes/PlanScene.js';
import { WingsScene } from './scenes/WingsScene.js';
import { BallsScene } from './scenes/BallsScene.js';
import { StairsScene } from './scenes/StairsScene.js';
import { BoardScene } from './scenes/BoardScene.js';
import { PierScene } from './scenes/PierScene.js';
import { IceCreamScene } from './scenes/IceCreamScene.js';
import { GoodNightScene } from './scenes/GoodNightScene.js';
import { FACE, FRIEND_FACE, faceDataUrl } from './view/face.js';
import { makeTextures, FINE } from './view/svg.js';
import { iceTextures } from './view/iceart.js';
import { HudScene } from './scenes/HudScene.js';
import { closeStation } from './station/station.js';
import { CLOSE_UPS } from './scenes/closeups.js';

/** The class of every close-up scene, by the key that scenes/closeups.js names for its obstacle. */
const SCENES = { Door: DoorScene, Flash: FlashScene, Funnels: FunnelsScene, Sorter: SorterScene, Scale: ScaleScene, Lockers: LockersScene, Change: ChangeScene, Gate: GateScene, Knock: KnockScene, Plugs: PlugsScene, Train: TrainScene, Lift: LiftScene, Eggs: EggsScene, Jars: JarsScene, Planks: PlanksScene, Seesaw: SeesawScene, Stones: StonesScene, Plan: PlanScene, Wings: WingsScene, Balls: BallsScene, Stairs: StairsScene, Board: BoardScene, Pier: PierScene };
for (const { scene } of Object.values(CLOSE_UPS)) if (!SCENES[scene]) throw new Error(`No scene class for the close-up ${scene}`);
import { enterGame, leaveGame, watchScreen } from './services/screen.js';
import { unlockAudio } from './core/sfx.js';
import { speak, stopSpeech } from './core/i18n.js';
import { useLanguage, useUiLanguage, uiLanguage } from './ui/language.js';

let game = null;
let screen = null;
const container = () => document.getElementById('game');

/** The one director of the game: every scene plays its steps through it (see core/director.js). */
export const director = new Director({ onError: (error) => console.warn('[piko]', error) });

/**
 * Starts the game for a profile. Must be called from a tap handler: the tap unlocks
 * sound and speech (browsers block them before) and allows fullscreen.
 */
export function startGame(profile, { guest = false, practice = null, onExit }) {
  unlockAudio();
  // Piko speaks the child's language; a guest hears the language of the pages.
  useLanguage(!guest && profile?.lang ? profile.lang : uiLanguage());
  speak(profile?.name ? { key: 'piko.helloName', params: { name: profile.name } } : 'piko.hello');
  enterGame();
  app.useProfile(profile, { guest, practice });
  app.onExit = () => {
    stopGame();
    onExit();
    window.dispatchEvent(new Event('piko:exit'));
  };
  document.body.classList.replace('mode-page', 'mode-game');
  container().hidden = false;
  // The child's figure wears their profile picture as its head; a guest is a fox. The friend
  // wears the head of its animal (the sheep is drawn whole, see view/paint.js).
  Promise.all([faceDataUrl(guest || !profile ? { type: 'animal', id: 'fox' } : profile.avatar), faceDataUrl({ type: 'animal', id: app.friend().animal })]).then(launch);
}

function launch(faces) {
  // The faces, and the ice-cream shop that the map shows from the start.
  const setFaces = () => setFace(FACE, faces[0]).then(() => setFace(FRIEND_FACE, faces[1])).then(() => makeTextures(game.textures, iceTextures(), FINE));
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
    width: 1280,
    height: 720,
    backgroundColor: '#8fd3f4',
    // EXPAND keeps 1280x720 as the minimum and fills wider or taller screens without bars.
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
      game.scene.add('Map', MapScene, true);
      game.scene.bringToTop('Hud');
    }),
  );
  globalThis.__piko = { game, app, director };
  screen = watchScreen({
    pause: () => {
      director.pause();
      game.pause();
    },
    resume: () => {
      game.resume();
      director.resume();
    },
    fit,
  });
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
  const changed = s.getParentBounds();
  // EXPAND fills the box in at least one direction; if neither fits, the canvas is stale (0 x 0).
  const stale = Math.round(s.displaySize.width) !== Math.round(s.parentSize.width) && Math.round(s.displaySize.height) !== Math.round(s.parentSize.height);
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

function stopGame() {
  closeStation();
  director.clear();
  stopSpeech();
  useUiLanguage();
  // Every scene that runs: the map, the Hud and whatever close-up or ice-cream cart is open. A
  // close-up left running would lie over the map of the next start.
  if (game) for (const scene of game.scene.getScenes(false)) game.scene.stop(scene.scene.key);
  container().hidden = true;
  document.body.classList.replace('mode-game', 'mode-page');
  leaveGame();
}
