/**
 * The screen service on a fake page: what it asks the browser for, and when the game waits.
 * The fake keeps only what the service touches.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

function fakePage({ installed = false, fullscreenApi = true } = {}) {
  const calls = [];
  const listeners = { document: {}, window: {}, upright: [], overlay: {} };
  const on = (bag) => (ev, fn) => (bag[ev] ??= []).push(fn);
  const classes = new Set(['mode-page']);
  const page = { upright: false, visible: true, fullscreen: false, observer: null };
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
    body: { classList: { contains: (c) => classes.has(c), add: (c) => classes.add(c) } },
    get fullscreenElement() {
      return page.fullscreen ? root : null;
    },
    get visibilityState() {
      return page.visible ? 'visible' : 'hidden';
    },
    exitFullscreen: () => {
      calls.push('exit fullscreen');
      page.fullscreen = false;
      return Promise.resolve();
    },
    addEventListener: on(listeners.document),
    getElementById: (id) => (id === 'rotate' ? { addEventListener: on(listeners.overlay) } : null),
  });
  vi.stubGlobal('matchMedia', (q) => {
    if (q.includes('display-mode')) return { matches: installed && q.includes('fullscreen') };
    return {
      get matches() {
        return page.upright;
      },
      addEventListener: (_ev, fn) => listeners.upright.push(fn),
    };
  });
  vi.stubGlobal('screen', {
    orientation: {
      lock: (o) => {
        calls.push(`lock ${o}`);
        return Promise.resolve();
      },
      unlock: () => calls.push('unlock'),
      addEventListener: () => {},
    },
  });
  vi.stubGlobal('addEventListener', on(listeners.window));
  vi.stubGlobal('requestAnimationFrame', (fn) => fn());
  vi.stubGlobal('MutationObserver', class {
    constructor(fn) {
      page.observer = fn;
    }
    observe() {}
  });
  return {
    calls,
    classes,
    listeners,
    set(change) {
      Object.assign(page, change);
      listeners.upright.forEach((fn) => fn());
      (listeners.document.visibilitychange ?? []).forEach((fn) => fn());
    },
    enterGameMode() {
      classes.delete('mode-page');
      classes.add('mode-game');
      page.observer?.();
    },
  };
}
const load = () => import('../src/services/screen.js');
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the screen service', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('in a browser tab the game asks for fullscreen, then landscape; leaving undoes both', async () => {
    const page = fakePage();
    const screen = await load();
    screen.enterGame();
    await settle();
    expect(page.calls).toEqual(['fullscreen', 'lock landscape']);
    screen.leaveGame();
    expect(page.calls.slice(2)).toEqual(['exit fullscreen', 'unlock']);
    expect(screen.displayMode()).toBe('browser');
  });

  it('the installed app is fullscreen by itself: it never asks again and stays in landscape', async () => {
    const page = fakePage({ installed: true });
    const screen = await load();
    screen.startScreen();
    expect(page.classes.has('app')).toBe(true);
    screen.enterGame();
    page.enterGameMode();
    screen.ensureFullscreen();
    screen.leaveGame();
    await settle();
    expect(page.calls).not.toContain('fullscreen');
    expect(page.calls).not.toContain('unlock');
    expect(new Set(page.calls)).toEqual(new Set(['lock landscape']));
    // Back in the foreground: landscape again.
    const before = page.calls.length;
    page.set({ visible: true });
    expect(page.calls.length).toBe(before + 1);
    expect(screen.displayMode()).toBe('fullscreen');
  });

  it('a tap in the game brings fullscreen back, a tap on the pages does not', async () => {
    const page = fakePage();
    const screen = await load();
    screen.ensureFullscreen();
    expect(page.calls).toEqual([]);
    page.enterGameMode();
    screen.ensureFullscreen();
    await settle();
    expect(page.calls).toEqual(['fullscreen', 'lock landscape']);
    screen.ensureFullscreen(); // already fullscreen
    expect(page.calls).toHaveLength(2);
  });

  it('without a fullscreen API (iPhone) it still tries to lock landscape', async () => {
    const page = fakePage({ fullscreenApi: false });
    const screen = await load();
    screen.enterGame();
    expect(page.calls).toEqual(['lock landscape']);
  });

  it('the turn picture is needed only for a phone held upright, in the game, in a browser tab, in front', async () => {
    fakePage();
    const { isTurnNeeded } = await load();
    const yes = { upright: true, inGame: true, installed: false, visible: true };
    expect(isTurnNeeded(yes)).toBe(true);
    for (const change of [{ upright: false }, { inGame: false }, { installed: true }, { visible: false }]) expect(isTurnNeeded({ ...yes, ...change })).toBe(false);
  });

  it('while the turn picture shows, the game and the voice wait; a tap on it asks for landscape', async () => {
    const page = fakePage();
    const cancel = vi.fn();
    vi.stubGlobal('speechSynthesis', { cancel });
    const screen = await load();
    const log = [];
    screen.watchScreen({ pause: () => log.push('pause'), resume: () => log.push('resume'), fit: () => {} });
    page.set({ upright: true }); // upright on the landing page: nothing to pause
    expect(log).toEqual([]);
    page.enterGameMode();
    expect(log).toEqual(['pause']);
    expect(cancel).toHaveBeenCalled();
    page.set({ upright: true }); // told twice, paused once
    expect(log).toEqual(['pause']);
    page.listeners.overlay.pointerup[0]();
    await settle();
    expect(page.calls).toEqual(['fullscreen', 'lock landscape']);
    page.set({ upright: false });
    expect(log).toEqual(['pause', 'resume']);
  });

  it('the canvas is fitted again when the screen changes, at once and after it has settled', async () => {
    const page = fakePage();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const screen = await load();
    const fit = vi.fn();
    const { fitSoon } = screen.watchScreen({ pause() {}, resume() {}, fit });
    for (const fn of [...page.listeners.window.resize, ...page.listeners.window.orientationchange, ...page.listeners.document.fullscreenchange]) fn();
    expect(fit).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(1000);
    expect(fit).toHaveBeenCalledTimes(9);
    fitSoon();
    vi.advanceTimersByTime(1000);
    expect(fit).toHaveBeenCalledTimes(12);
    vi.useRealTimers();
  });

  it('the page shows the turn picture under the same condition, and never in the installed app', () => {
    const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
    expect(css).toContain('@media (orientation: portrait) and (max-width: 1024px) { body.mode-game #rotate');
    expect(css).toContain('body.app #rotate { display: none !important; }');
    const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
    expect(manifest).toMatchObject({ display: 'fullscreen', orientation: 'landscape' });
  });
});
