import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Director } from '../src/core/director.js';

/** A step that the test ends by hand, and that notes when it started, ended or was cut off. */
function manual(log, name) {
  let finish;
  const step = (signal) => {
    log.push(`${name} starts`);
    signal.addEventListener('abort', () => log.push(`${name} cut off`));
    return new Promise((resolve) => {
      finish = () => {
        log.push(`${name} ends`);
        resolve();
      };
    });
  };
  return { step, end: () => finish() };
}
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('the director plays one step after another', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('a step starts only when the one before has ended', async () => {
    const log = [];
    const director = new Director();
    const a = manual(log, 'light up');
    const b = manual(log, 'speak');
    const c = manual(log, 'walk');
    const played = director.play([a.step, b.step]);
    director.play(c.step);
    await settle();
    expect(log).toEqual(['light up starts']);
    expect(director.busy).toBe(true);
    a.end();
    await settle();
    b.end();
    await settle();
    expect(await played).toBe(true);
    c.end();
    await settle();
    expect(log).toEqual(['light up starts', 'light up ends', 'speak starts', 'speak ends', 'walk starts', 'walk ends']);
    expect(director.busy).toBe(false);
  });

  it('steps that end at once still play in order', async () => {
    const log = [];
    const director = new Director();
    expect(await director.play([() => log.push(1), async () => log.push(2), () => log.push(3)])).toBe(true);
    expect(log).toEqual([1, 2, 3]);
    expect(await director.play([])).toBe(true);
  });

  it('a step that breaks is reported and the next one plays: nothing freezes', async () => {
    const errors = [];
    const log = [];
    const director = new Director({ onError: (e) => errors.push(e.message) });
    const played = director.play([
      () => {
        throw new Error('broken tween');
      },
      () => Promise.reject(new Error('no voice')),
      () => log.push('goes on'),
    ]);
    expect(await played).toBe(true);
    expect(errors).toEqual(['broken tween', 'no voice']);
    expect(log).toEqual(['goes on']);
    expect(director.busy).toBe(false);
  });

  it('a step that never ends is cut off at its limit', async () => {
    const errors = [];
    const log = [];
    const director = new Director({ onError: (e) => errors.push(e.message) });
    const stuck = manual(log, 'slide');
    const played = director.play([{ run: stuck.step, limit: 4000 }, () => log.push('map comes back')]);
    await vi.advanceTimersByTimeAsync(3999);
    expect(log).toEqual(['slide starts']);
    await vi.advanceTimersByTimeAsync(1);
    expect(await played).toBe(true);
    expect(log).toEqual(['slide starts', 'slide cut off', 'map comes back']);
    expect(errors).toHaveLength(1);
    stuck.end(); // ending late changes nothing
    await settle();
    expect(director.busy).toBe(false);
  });

  it('clear drops what waits and cuts off what plays', async () => {
    const log = [];
    const director = new Director();
    const a = manual(log, 'speak');
    const first = director.play([a.step, () => log.push('never')]);
    const second = director.play(() => log.push('never either'));
    await settle();
    director.clear();
    expect(await first).toBe(false);
    expect(await second).toBe(false);
    expect(director.busy).toBe(false);
    a.end();
    await settle();
    expect(log).toEqual(['speak starts', 'speak cut off', 'speak ends']);
    // The director is ready for the next scene.
    expect(await director.play(() => log.push('new scene'))).toBe(true);
  });

  it('while paused the next step waits, and a limit does not run', async () => {
    const log = [];
    const director = new Director();
    const a = manual(log, 'walk');
    director.play([{ run: a.step, limit: 1000 }, () => log.push('arrive')]);
    await vi.advanceTimersByTimeAsync(600);
    director.pause();
    await vi.advanceTimersByTimeAsync(60000); // the phone lies upright for a minute
    expect(log).toEqual(['walk starts']);
    a.end();
    await settle();
    expect(log).toEqual(['walk starts', 'walk ends']);
    director.resume();
    await settle();
    expect(log).toEqual(['walk starts', 'walk ends', 'arrive']);
  });

  it('after a pause the rest of the limit runs on', async () => {
    const log = [];
    const director = new Director();
    const a = manual(log, 'walk');
    director.play({ run: a.step, limit: 1000 });
    await vi.advanceTimersByTimeAsync(600);
    director.pause();
    await vi.advanceTimersByTimeAsync(5000);
    director.resume();
    await vi.advanceTimersByTimeAsync(399);
    expect(log).toEqual(['walk starts']);
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toEqual(['walk starts', 'walk cut off']);
  });

  /** A game that draws `fps` frames a second, as the director counts them. */
  function drawing(fps) {
    const start = Date.now();
    return () => Math.floor(((Date.now() - start) * fps) / 1000);
  }

  it('on a device with 3 frames a second a short shake is not cut off', async () => {
    const errors = [];
    const log = [];
    const director = new Director({ onError: (e) => errors.push(e.message), frames: drawing(3) });
    const shake = manual(log, 'jar shakes');
    director.play({ name: 'jar shakes', run: shake.step, limit: 3000 });
    // Ten turns of the tween take a frame each: 3.3 s.
    await vi.advanceTimersByTimeAsync(3400);
    shake.end();
    await settle();
    expect(log).toEqual(['jar shakes starts', 'jar shakes ends']);
    expect(errors).toEqual([]);
  });

  it('on a slow device a step that hangs is still cut off, after 20 frames for each second of its limit', async () => {
    const errors = [];
    const log = [];
    const director = new Director({ onError: (e) => errors.push(e.message), frames: drawing(3) });
    const stuck = manual(log, 'slide');
    director.play({ name: 'slide', run: stuck.step, limit: 3000 });
    await vi.advanceTimersByTimeAsync(19500);
    expect(log).toEqual(['slide starts']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(log).toEqual(['slide starts', 'slide cut off']);
    expect(errors).toEqual(['A step took too long and was cut off: slide']);
  });

  it('on a fast device the limit is plain clock time', async () => {
    const log = [];
    const director = new Director({ frames: drawing(60) });
    const stuck = manual(log, 'slide');
    director.play({ run: stuck.step, limit: 3000 });
    await vi.advanceTimersByTimeAsync(2999);
    expect(log).toEqual(['slide starts']);
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toEqual(['slide starts', 'slide cut off']);
  });
});
