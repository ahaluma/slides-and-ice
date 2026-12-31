/**
 * The screen service on a fake page: what it asks the browser for.
 * The fake keeps only what the service touches.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

function fakePage({ installed = false, standalone = false, fullscreenApi = true, lockFails = false } = {}) {
  const calls = [];
  const listeners = { document: {}, window: {} };
  const on = (bag) => (ev, fn) => (bag[ev] ??= []).push(fn);
  const classes = new Set(['mode-page']);
  const page = { fullscreen: false };
  const root = fullscreenApi
    ? {
        requestFullscreen: () => {
          calls.push('fullscreen');
          page.fullscreen = true;
          return Promise.resolve();
        },
      }
    : {};
  vi.stubGlobal('document', {
    documentElement: root,
    body: {
      classList: { contains: (c) => classes.has(c), add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
    },
    get fullscreenElement() {
      return page.fullscreen ? root : null;
    },
    visibilityState: 'visible',
    exitFullscreen: () => {
      calls.push('exit fullscreen');
      page.fullscreen = false;
      return Promise.resolve();
    },
    addEventListener: on(listeners.document),
  });
  vi.stubGlobal('matchMedia', (q) => ({
    matches: (installed && q.includes('fullscreen')) || (standalone && q.includes('standalone')),
  }));
  vi.stubGlobal('screen', {
    width: 390,
    height: 844,
    orientation: {
      lock: (o) => {
        calls.push(`lock ${o}`);
        return lockFails ? Promise.reject(new Error('NotSupportedError')) : Promise.resolve();
      },
    },
  });
  vi.stubGlobal('addEventListener', on(listeners.window));
  vi.stubGlobal('requestAnimationFrame', (fn) => fn());
  return {
    calls,
    classes,
    listeners,
    enterGameMode() {
      classes.delete('mode-page');
      classes.add('mode-game');
    },
  };
}
const load = () => import('../src/services/screen.js');
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the screen service', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('in a browser tab the game asks for fullscreen and leaves the orientation alone; leaving undoes it', async () => {
    const page = fakePage();
    const screen = await load();
    screen.startScreen();
    screen.enterGame();
    await settle();
    expect(page.calls).toEqual(['fullscreen']);
    screen.leaveGame();
    expect(page.calls.slice(1)).toEqual(['exit fullscreen']);
    expect(screen.displayMode()).toBe('browser');
  });

  it('the installed app is fullscreen by itself: it never asks again, and it follows the device', async () => {
    const page = fakePage({ installed: true });
    const screen = await load();
    screen.startScreen();
    expect(page.classes.has('app')).toBe(true);
    expect(page.classes.has('ios')).toBe(false);
    screen.enterGame();
    page.enterGameMode();
    screen.ensureFullscreen();
    screen.leaveGame();
    await settle();
    expect(new Set(page.calls)).toEqual(new Set(['lock any']));
    expect(screen.displayMode()).toBe('fullscreen');
  });

  it('the iPhone home-screen app, which can lock nothing, runs all the same and is marked', async () => {
    const page = fakePage({ standalone: true, fullscreenApi: false, lockFails: true });
    vi.stubGlobal('navigator', { userAgent: 'iPhone', platform: 'iPhone', maxTouchPoints: 5 });
    const screen = await load();
    screen.startScreen();
    screen.enterGame();
    await settle();
    expect(page.classes.has('ios')).toBe(true);
    expect(screen.displayMode()).toBe('standalone');
  });

  it('a tap in the game brings fullscreen back, a tap on the pages does not', async () => {
    const page = fakePage();
    const screen = await load();
    screen.ensureFullscreen();
    expect(page.calls).toEqual([]);
    page.enterGameMode();
    screen.ensureFullscreen();
    await settle();
    expect(page.calls).toEqual(['fullscreen']);
    screen.ensureFullscreen(); // already fullscreen
    expect(page.calls).toHaveLength(1);
  });

  it('the canvas is fitted again when the screen changes, at once and after it has settled', async () => {
    const page = fakePage();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const screen = await load();
    const fit = vi.fn();
    const { fitSoon } = screen.watchScreen({ fit });
    for (const fn of [
      ...page.listeners.window.resize,
      ...page.listeners.window.orientationchange,
      ...page.listeners.document.fullscreenchange,
    ])
      fn();
    expect(fit).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(1000);
    expect(fit).toHaveBeenCalledTimes(9);
    fitSoon();
    vi.advanceTimersByTime(1000);
    expect(fit).toHaveBeenCalledTimes(12);
    vi.useRealTimers();
  });

  it('nothing holds the app in one orientation or asks to turn the device', () => {
    const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
    expect(JSON.parse(read('../public/manifest.webmanifest'))).toMatchObject({
      display: 'fullscreen',
      orientation: 'any',
    });
    expect(read('../index.html')).not.toContain('rotate');
    // The iPhone app keeps the game and the questions inside the safe area.
    expect(read('../src/ui/style.css')).toContain('body.ios.mode-game #game, body.ios .u-overlay {');
  });
});
