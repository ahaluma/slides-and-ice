/**
 * "Install as app". Android/Chrome fires beforeinstallprompt, which we keep for our own button.
 * iOS Safari has no such event: there the parents add Piko via Share → "Add to Home Screen".
 */
import { inFrame } from '../services/shell.js';

let deferred = null;
const listeners = new Set();

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e;
  listeners.forEach((fn) => fn());
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  listeners.forEach((fn) => fn());
});

export const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isInstalled = () =>
  inFrame() ||
  window.matchMedia?.('(display-mode: standalone)').matches ||
  window.matchMedia?.('(display-mode: fullscreen)').matches ||
  navigator.standalone === true;

export const canPrompt = () => deferred !== null;

export async function promptInstall() {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  e.prompt();
  const choice = await e.userChoice.catch(() => null);
  listeners.forEach((fn) => fn());
  return choice?.outcome === 'accepted';
}

/** Called when the install state changes (prompt became available, app installed). */
export function onInstallChange(fn) {
  listeners.add(fn);
}
