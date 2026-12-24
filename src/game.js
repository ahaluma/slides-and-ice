import { app } from './app.js';
import { Director } from './core/director.js';
import { faceDataUrl } from './view/face.js';
import { closeGateQuestions } from './gate/questions.js';
import { enterGame, leaveGame } from './services/screen.js';
import { unlockAudio } from './core/sfx.js';
import { stopSpeech, unlockSpeech } from './core/i18n.js';
import { useLanguage, useUiLanguage, uiLanguage } from './ui/language.js';

const container = () => document.getElementById('game');

/** The one director of the game: every scene plays its steps through it (see core/director.js). */
export const director = new Director({ onError: (error) => console.warn('[slides&ice]', error) });

/**
 * Phaser and the scenes (engine.js), loaded the first time they are needed. The landing page
 * asks for them in the background (`preloadGame`), so a tap rarely has to wait for them.
 */
let engine = null;
let loaded = null; // engine.js once it is there
export function preloadGame() {
  engine ??= import('./engine.js').then(
    (m) => (loaded = m),
    (error) => {
      // Not loaded (offline before the first visit was cached): the next tap tries again.
      engine = null;
      throw error;
    },
  );
  return engine;
}

/**
 * Starts the game for a profile. Must be called from a tap handler: the tap unlocks
 * sound and speech (browsers block them before) and allows fullscreen. All of that happens
 * here at once, before anything waits for Phaser.
 */
export function startGame(profile, { guest = false, practice = null, onExit }) {
  unlockAudio();
  unlockSpeech();
  // Piko speaks the child's language; a guest hears the language of the pages. Nothing is said
  // at the start: no hello.
  useLanguage(!guest && profile?.lang ? profile.lang : uiLanguage());
  enterGame();
  app.useProfile(profile, { guest, practice });
  app.onExit = () => {
    stopGame();
    onExit();
    window.dispatchEvent(new Event('slides-and-ice:exit'));
  };
  document.body.classList.replace('mode-page', 'mode-game');
  container().hidden = false;
  // The child's figure wears their profile picture as its head; a guest is a fox. The friend
  // wears the head of its animal (the sheep is drawn whole, see view/paint.js).
  const faces = Promise.all([
    faceDataUrl(guest || !profile ? { type: 'animal', id: 'fox' } : profile.avatar),
    faceDataUrl({ type: 'animal', id: app.friend().animal }),
  ]);
  Promise.all([faces, preloadGame()])
    .then(([f, { launch }]) => launch(f))
    .catch((error) => {
      // The game could not be loaded: back to the page the child came from, instead of an empty screen.
      console.warn('[slides&ice]', error);
      app.onExit();
    });
}

function stopGame() {
  closeGateQuestions();
  director.clear();
  stopSpeech();
  useUiLanguage();
  // Every scene that runs stops: a close-up left running would lie over the map of the next start.
  loaded?.stopScenes();
  container().hidden = true;
  document.body.classList.replace('mode-game', 'mode-page');
  leaveGame();
}
