/** The turned frame for the iPhone home-screen app (src/boot.js, src/services/shell.js). */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  wantsShell,
  inFrame,
  UPRIGHT_PAGES,
  isPhone,
  standsUpright,
  SKY_BAND,
  showsRotateHint,
  HINT_AGAIN_MS,
  AUTO_ROTATE_SEEN,
} from '../src/services/shell.js';

describe('the turned frame', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('holds the game only in the iOS home-screen app that cannot lock landscape, or when asked', () => {
    const iphoneApp = { frame: false, shell: false, installed: true, ios: true, locks: false };
    expect(wantsShell(iphoneApp)).toBe(true);
    for (const change of [{ installed: false }, { ios: false }, { locks: true }, { frame: true }])
      expect(wantsShell({ ...iphoneApp, ...change })).toBe(false);
    expect(wantsShell({ frame: false, shell: true, installed: false, ios: false, locks: true })).toBe(true);
    expect(wantsShell({ frame: true, shell: true, installed: true, ios: true, locks: false })).toBe(false);
  });

  it('only the parent page stands upright, and only on a phone', () => {
    expect(UPRIGHT_PAGES).toEqual(['#eltern']);
    expect(standsUpright('#eltern', true)).toBe(true);
    expect(standsUpright('', true)).toBe(false);
    expect(standsUpright('#eltern', false)).toBe(false);
    expect(isPhone({ width: 390, height: 844 })).toBe(true);
    expect(isPhone({ width: 932, height: 430 })).toBe(true);
    expect(isPhone({ width: 744, height: 1133 })).toBe(false); // iPad mini
    expect(isPhone({ width: 1280, height: 800 })).toBe(false); // Android tablet
  });

  it('knows the frame by its address', () => {
    vi.stubGlobal('location', { search: '?frame=' });
    expect(inFrame()).toBe(true);
    vi.stubGlobal('location', { search: '' });
    expect(inFrame()).toBe(false);
  });

  it('the page starts with the boot script, which turns the frame while the device is upright', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain('src="/src/boot.js"');
    // The turn picture stays hidden until the styles arrive (it flashed up at every start).
    expect(html).toContain('<style>.rotate { display: none; }</style>');
    const boot = readFileSync(new URL('../src/boot.js', import.meta.url), 'utf8');
    expect(boot).toContain('@media (orientation: portrait)');
    expect(boot).toContain('rotate(90deg)');
    expect(boot).toContain("import('./main.js')");
    // The parent page stands upright in the frame.
    expect(boot).toContain('body.upright #frame');
    expect(boot).toContain('rotate(-90deg)');
    // Lying the other way, the upright page turns the other way, so it never stands on its head.
    expect(boot).toContain('body.upright.lies-right #frame');
    // Sideways, a band keeps the game away from the edge where iOS pulls down its notification centre.
    expect(boot).toContain('body:not(.upright) #frame { --t: max(env(safe-area-inset-top, 0px), ${SKY_BAND}px); }');
    // It notes when iOS turned the page sideways (auto-rotate on), for the hint on the parent page.
    expect(boot).toContain('AUTO_ROTATE_SEEN');
    expect(AUTO_ROTATE_SEEN).toBe('slides-and-ice.autoRotateSeen');
  });

  it('the band of sky is 64 px, in the frame and in a browser tab alike', () => {
    expect(SKY_BAND).toBe(64);
    const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8');
    expect(css).toContain(`--top-guard: ${SKY_BAND}px;`);
  });

  it('the hint for the orientation lock shows only in the iOS app that lay sideways, and stays away after "Got it"', () => {
    const now = 100 * HINT_AGAIN_MS;
    const iphoneApp = { ios: true, mode: 'frame', seen: now - 1000, dismissed: 0, now };
    expect(showsRotateHint(iphoneApp)).toBe(true);
    // Not on Android, not in a browser tab, not as long as the app never lay sideways.
    expect(showsRotateHint({ ...iphoneApp, ios: false, mode: 'fullscreen' })).toBe(false);
    expect(showsRotateHint({ ...iphoneApp, mode: 'browser' })).toBe(false);
    expect(showsRotateHint({ ...iphoneApp, seen: 0 })).toBe(false);
    // Put away: gone, also when the app lies sideways again within a week.
    expect(showsRotateHint({ ...iphoneApp, dismissed: now - 500 })).toBe(false);
    expect(showsRotateHint({ ...iphoneApp, dismissed: now - 2 * 24 * 3600 * 1000, seen: now - 1000 })).toBe(false);
    // A week after "Got it", and sideways again since: back.
    expect(showsRotateHint({ ...iphoneApp, dismissed: now - HINT_AGAIN_MS - 1, seen: now - 1000 })).toBe(true);
    // A week after "Got it" but never sideways since: stays away.
    expect(showsRotateHint({ ...iphoneApp, dismissed: now - HINT_AGAIN_MS - 1, seen: now - HINT_AGAIN_MS - 5 })).toBe(
      false,
    );
  });
});
