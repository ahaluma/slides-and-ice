/**
 * The director plays steps strictly one after another: light up, speak, walk, slide. Whatever
 * the game shows in a row is handed to it as a list, so two lines or two movements never run
 * over each other, and "what happens next" is in one place.
 *
 * A step is a function `(signal) => promise or nothing`, or `{ run, limit }`:
 *   run(signal)  does the step; the step is over when the returned promise settles
 *   limit        milliseconds after which the director moves on even if the step never ended
 *                (a tween that was destroyed, a voice that never reports its end). The time
 *                does not run while the director is paused.
 *
 * `signal` is an AbortSignal: it aborts when the step is cut off by `clear()` or its limit.
 * A step that throws or rejects is reported to `onError` and the next step plays: one broken
 * step must never freeze the round.
 *
 * - `play(steps)` queues steps behind whatever is playing; the promise resolves with true when
 *   they have all been played, or false when they were dropped by `clear()`.
 * - `clear()` drops every waiting step and cuts off the running one (leaving a scene).
 * - `pause()` / `resume()` hold the next step back (the "turn the phone" picture). The running
 *   step is held by the game itself, which stops its clock.
 */
export class Director {
  constructor({ onError = () => {}, now = () => Date.now() } = {}) {
    this.onError = onError;
    this.now = now;
    this.queue = [];
    this.current = null;
    this.paused = false;
  }

  /** True while a step is playing or waiting. */
  get busy() {
    return Boolean(this.current) || this.queue.length > 0;
  }

  play(steps) {
    const list = (Array.isArray(steps) ? steps : [steps]).filter(Boolean);
    if (!list.length) return Promise.resolve(true);
    return new Promise((resolve) => {
      const batch = { left: list.length, resolve };
      for (const step of list) this.queue.push({ step: typeof step === 'function' ? { run: step } : step, batch });
      this.next();
    });
  }

  clear() {
    const dropped = this.queue.splice(0);
    const running = this.current;
    this.current = null;
    if (running) {
      this.stopLimit(running);
      running.abort.abort();
      running.batch.resolve(false);
    }
    for (const item of dropped) item.batch.resolve(false);
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    const item = this.current;
    if (item?.timer != null) {
      item.left -= this.now() - item.since;
      this.stopLimit(item);
    }
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    if (this.current) this.startLimit(this.current);
    else this.next();
  }

  next() {
    if (this.current || this.paused) return;
    const item = this.queue.shift();
    if (!item) return;
    this.current = item;
    item.abort = new AbortController();
    item.left = item.step.limit ?? null;
    const done = () => {
      if (this.current !== item) return; // already cut off
      this.stopLimit(item);
      this.current = null;
      item.batch.left -= 1;
      if (item.batch.left === 0) item.batch.resolve(true);
      this.next();
    };
    this.startLimit(item, done);
    let result;
    try {
      result = item.step.run(item.abort.signal);
    } catch (error) {
      this.onError(error);
      done();
      return;
    }
    Promise.resolve(result).then(done, (error) => {
      this.onError(error);
      done();
    });
  }

  startLimit(item, done = item.done) {
    item.done = done;
    if (item.left == null) return;
    item.since = this.now();
    item.timer = setTimeout(() => {
      item.timer = null;
      if (this.current !== item) return;
      this.onError(new Error(`A step took too long and was cut off${item.step.name ? `: ${item.step.name}` : ''}`));
      item.abort.abort();
      done();
    }, Math.max(0, item.left));
  }

  stopLimit(item) {
    if (item.timer != null) clearTimeout(item.timer);
    item.timer = null;
  }
}
