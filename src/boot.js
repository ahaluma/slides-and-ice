/**
 * The first script of the page. The game's keys had the prefix `piko.` before it was called
 * slides&ice: they are renamed before anything reads the storage (core/storage.js), so the rest of
 * the page is loaded only after that.
 */
import { moveOldKeys } from './core/storage.js';

moveOldKeys();
import('./main.js');
