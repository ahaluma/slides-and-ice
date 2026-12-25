/**
 * One sheet (Blatt) of practice: a picture with its question above, cards or plates below, help
 * that is seen and not heard. Used by the question gate (src/gate/).
 *
 * No sound after an answer: a right answer moves into the picture and the picture glows. The help
 * after waiting is seen too: the picture pulses, the speaker button wiggles, at the end a hand taps
 * the right card.
 */
import { makeSheet, capOf } from './session.js';
import { speak, stopSpeech, t } from '../core/i18n.js';
import { FAST_MS } from '../core/traps.js';
import { HELP, HelpLadder } from '../core/help.js';
import { idleFor } from './pace.js';
import { svg } from './draw.js';
import { thumb, arrowNext, flower } from './art.js';

const NEXT_MS = 1300;
const TICK_MS = 600; // one thing to count lights up after the other
// Hints that are shown, not said (the others are still said): what the picture does.
const HINT_LOOKS = {
  'uebung.numeralSet.hint': 'count',
  'uebung.matchSets.hint': 'count-both',
  'uebung.split.joinHint': 'count-on',
};

let stopTask = () => {};
let current = null; // the sheet (or its step) on screen, for the browser test
let moreSteps = false;

/** Stops the sheet on screen (its timers, speech and drag handlers). */
export const stopSheet = () => stopTask();
/** The step on screen and whether more steps follow, for the browser tests. */
export const sheetNow = () => ({ step: current, moreSteps });

export const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const homeIcon = () =>
  `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M20 50 L50 22 L80 50 V80 H60 V60 H40 V80 H20 Z" fill="#fff"/></svg>`;

export function runSheet(
  root,
  {
    learner = null,
    item,
    rng,
    seen = null,
    total,
    results,
    heard,
    onResult,
    onBack,
    onDone: done,
    back = homeIcon(),
    backLabel = t('uebung.home'),
  },
) {
  // The game's task type makes the task (level, smaller numbers, trap); the scene (kit) shows it.
  const task = makeSheet(item, rng, { seen, learner });
  const kit = task.kit;
  // Most sheets are one question. A sheet with `steps` asks them one after the other (find the
  // wrong card, then the right colour); each step has its own picture, cards and answer.
  const steps = task.steps ?? [task];
  let k = 0;
  let step = steps[0];
  const traps = [];
  root.className = 'u-page u-task';
  root.innerHTML = `
    <div class="u-top">
      <button class="u-home" aria-label="${esc(backLabel)}">${back}</button>
      <ol class="u-dots">${Array.from({ length: total }, (_, i) => `<li class="${i < results.length ? 'is-done' : i === results.length ? 'is-now' : ''}">${i < results.length ? flower(results[i]) : ''}</li>`).join('')}</ol>
      <button class="u-listen" aria-label="${esc(t('uebung.listen'))}">
        <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M18 40 H34 L56 22 V78 L34 60 H18 Z" fill="#fff"/><path d="M66 36 Q76 50 66 64 M74 28 Q90 50 74 72" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>
      </button>
    </div>
    <div class="u-scene"></div>
    <div class="u-cards"></div>`;

  const scene = root.querySelector('.u-scene');
  const listen = root.querySelector('.u-listen');
  const box = root.querySelector('.u-cards');
  let cards = [];
  let counts = [];
  let ready = null;
  let mistakes = 0;
  let maxHelp = HELP.NONE;
  let finished = false;
  let readyAt = 0;
  let firstMs = null;
  const started = performance.now();

  const ladder = new HelpLadder({
    // How long without a tap before help: from this child's own times to the first tap (pace.js).
    idleMs: idleFor(learner),
    onLevel: (level) => {
      maxHelp = Math.max(maxHelp, level);
      // The help is seen, not heard: the picture pulses and the speaker button wiggles (the child
      // taps it to hear the question again); at the end a hand taps the right card.
      if (level === HELP.HINT) {
        pulse(scene);
        pulse(listen);
      } else if (level === HELP.TRY) {
        if (!showHint()) {
          say(step.hint);
          scene.classList.add('is-pointing');
        }
      } else {
        ladder.level = HELP.SOLVE;
        ladder.paused = true;
        scene.classList.remove('is-pointing');
        if (step.lay) {
          counts = [...step.lay.solution];
          drawPlace();
          showSolution(ready);
        } else showSolution(cards[step.answer]);
      }
    },
  });

  const say = (key, onEnd) => speak(key, { voice: 'narrator', flush: true, onEnd });
  // The hint after a mistake, shown instead of said where the sheet has a picture for it: the
  // things to count light up one after another, or the speaker button wiggles. False: say it.
  const showHint = () => {
    const look = HINT_LOOKS[step.hint];
    if (look === 'listen') {
      pulse(listen);
      return true;
    }
    // "sign": the sign that says what happens (+1 or −1) pulses.
    if (look === 'sign') {
      const sign = scene.querySelector('.u-sign');
      if (!sign) return false;
      pulse(sign);
      return true;
    }
    if (!['count', 'count-both', 'count-line', 'count-five', 'count-on'].includes(look)) return false;
    // What to count: groups of things (`counted` and `gaps` in draw.js) in the picture, else on
    // the cards; "count-both" counts the picture, then the cards; on a sheet where things are laid,
    // the empty places on the plates.
    const groupsIn = (els) => els.flatMap((el) => [...el.querySelectorAll('.u-count')]).map((g) => [...g.children]);
    const above = groupsIn([scene]);
    // A line goes on over the cards tapped wrong; otherwise those are left out.
    const below = groupsIn(look === 'count-line' ? cards : cards.filter((c) => !c.disabled));
    let rounds;
    if (look === 'count-both') rounds = above.length ? [above, below] : [];
    else if (above.length) rounds = [above];
    else if (below.length) rounds = [below];
    else if (step.lay) rounds = [[[...box.querySelectorAll('.u-target .u-slot:not(.is-full)')]]];
    else rounds = [];
    // In reading order (row by row, left to right), as one counts so as to miss none.
    const inOrder = (els) => {
      const at = els.map((el) => [el, el.getBoundingClientRect()]);
      const row = Math.max(...at.map(([, r]) => r.height)) / 2;
      return at
        .sort(([, a], [, b]) => (Math.abs(a.top - b.top) > row ? a.top - b.top : a.left - b.left))
        .map(([el]) => el);
    };
    // "count-line": all things are one line (the teddies in the queue, on the cards too), counted
    // from the front: from the right where the line starts on the right.
    // "count-five": all is one line too, in the order it is drawn (the first hand, then the second).
    if (look === 'count-line' || look === 'count-five') rounds = rounds.map((groups) => [groups.flat()]);
    // "count-on": count the first group, then go on counting in the next (left, then right).
    if (look === 'count-on') rounds = rounds.map((groups) => [groups.flatMap((g) => inOrder(g))]);
    const order = (g) =>
      look === 'count-five' || look === 'count-on'
        ? g
        : look === 'count-line' && step.from === 'right'
          ? inOrder(g).reverse()
          : inOrder(g);
    // The groups of one round are counted side by side; the next round starts when it is done.
    const items = [];
    let at = 0;
    for (const groups of rounds) {
      const sorted = groups.filter((g) => g.length).map(order);
      // "count-five": a full row of five lights up at once (five), then one after the other.
      const step5 = (i) => (look === 'count-five' ? Math.max(0, i - 4) : i);
      sorted.forEach((g) => g.forEach((el, i) => items.push([el, at + step5(i)])));
      at += Math.max(0, ...sorted.map((g) => step5(g.length - 1) + 1));
    }
    if (!items.length) return false;
    // A carton that only shows for a moment stays open while the help counts.
    if (step.flashMs) {
      scene.classList.add('is-open');
      clearTimeout(flash.timer);
      flash.timer = setTimeout(() => scene.classList.remove('is-open'), at * TICK_MS + 2000);
    }
    items.forEach(([el, i]) => {
      el.classList.remove('is-tick');
      el.style.animationDelay = `${i * TICK_MS}ms`;
    });
    void scene.offsetWidth;
    items.forEach(([el]) => el.classList.add('is-tick'));
    // When all are counted, they look as before.
    setTimeout(() => items.forEach(([el]) => el.classList.remove('is-tick')), at * TICK_MS + 2000);
    return true;
  };
  const enable = () => {
    if (finished) return;
    readyAt = performance.now();
    cards.forEach((c) => {
      if (!c.classList.contains('is-wrong')) c.disabled = false;
    });
    if (step.lay) drawPlace();
  };

  const timer = setInterval(() => {
    if (readyAt && !finished) ladder.tick(250);
  }, 250);
  let stopLay = () => {};
  stopTask = () => {
    finished = true;
    clearInterval(timer);
    stopLay();
    stopSpeech();
    playing?.stop();
    stopTask = () => {};
  };

  root.querySelector('.u-home').addEventListener('click', () => {
    stopTask();
    onBack();
  });
  // A flash sheet: the balls show for a moment, then the flap closes; listening opens it again.
  const flash = () => {
    if (!step.flashMs) return;
    scene.classList.add('is-open');
    clearTimeout(flash.timer);
    flash.timer = setTimeout(() => scene.classList.remove('is-open'), step.flashMs);
  };
  // A sheet that shows a change (balls fall out, a lid closes) plays it; listening plays it again.
  let playing = null;
  const replay = () => {
    if (!kit.play) return 0;
    playing?.stop();
    playing = kit.play(scene, step);
    return playing.ms;
  };
  listen.addEventListener('click', () => {
    ladder.activity();
    flash();
    replay();
    say(step.prompt);
  });

  const solved = () => {
    finished = true;
    clearInterval(timer);
    stopLay();
    const result = {
      skill: item.skill,
      taskType: `uebung.${kit.id ?? item.skill}`,
      difficulty: item.difficulty,
      solved: true,
      mistakes,
      maxHelp,
      eased: item.eased,
      review: item.review,
      obstacle: 'blatt',
      guess: task.guess,
      traps,
      open: task.open,
      control: task.control,
      trap: item.trap,
      seconds: Math.round((performance.now() - started) / 1000),
      ms: firstMs,
    };
    onResult(result, task.view ?? 'say');
    results.push(mistakes === 0 && maxHelp <= HELP.HINT);
    // The flower of this sheet grows in the row of dots (a bud after mistakes or much help).
    const dot = root.querySelectorAll('.u-dots li')[results.length - 1];
    if (dot) {
      dot.className = 'is-done is-new';
      dot.innerHTML = flower(results.at(-1));
    }
    setTimeout(() => {
      stopTask = () => {};
      done();
    }, NEXT_MS);
  };

  // Draws the picture and the cards of the step; the cards wake up when the question has been
  // said and the picture has played what it shows.
  const draw = () => {
    readyAt = 0;
    current = step;
    moreSteps = k + 1 < steps.length;
    scene.classList.remove('is-pointing', 'is-open', 'is-glow', 'is-solved');
    scene.innerHTML = kit.scene(step);
    if (step.lay) {
      box.className = 'u-cards u-place';
      delete box.dataset.n;
      counts = step.lay.start ? [...step.lay.start] : step.lay.solution.map(() => 0);
      cards = [];
      drawPlace();
    } else {
      const side = kit.side?.(step) ?? {};
      box.className = `u-cards${kit.side ? ' u-in-row' : ''}${kit.wideCards ? ' u-wide' : ''}${step.chain ? ' u-in-row u-chain' : ''}${step.thumbs ? ' u-thumbs' : ''}`;
      box.dataset.n = step.cards.length;
      const label = (i) => (step.thumbs ? ` aria-label="${esc(t(i === 0 ? 'uebung.yes' : 'uebung.no'))}"` : '');
      const face = (i) => (step.thumbs ? thumb(i === 0) : kit.card(step, i));
      box.innerHTML = `${side.before ?? ''}${step.cards.map((_, i) => `<button class="u-card${step.chain && i < step.period ? ' is-rule' : ''}" data-i="${i}"${label(i)} disabled>${face(i)}</button>`).join('')}${side.after ?? ''}`;
      cards = [...box.querySelectorAll('.u-card')];
      cards.forEach((c, i) => c.addEventListener('click', () => tap(c, i)));
      ready = null;
    }
    setTimeout(() => {
      flash();
      const ms = replay();
      let waiting = 2;
      const one = () => --waiting === 0 && enable();
      setTimeout(one, ms);
      const id = JSON.stringify(step.prompt);
      if (heard.has(id)) one();
      else {
        heard.add(id);
        say(step.prompt, one);
      }
    }, 300);
  };

  // A step is right: the sheet is done, or the next step comes with its picture and question; the help starts
  // again.
  const advance = () => {
    if (k + 1 >= steps.length) return solved();
    readyAt = 0;
    setTimeout(() => {
      if (finished) return;
      step = steps[++k];
      ladder.level = HELP.NONE;
      ladder.paused = false;
      ladder.activity();
      draw();
    }, NEXT_MS / 2);
  };

  const tap = (c, i) => {
    if (finished || c.disabled) return;
    if (firstMs == null) firstMs = Math.round(performance.now() - readyAt);
    if (i === step.answer) {
      c.classList.add('is-right');
      cards.forEach((o) => (o.disabled = true));
      fly(c);
      return advance();
    }
    mistakes += 1;
    const trap = step.trapOf?.(i);
    if (trap) traps.push(performance.now() - readyAt < FAST_MS ? { id: trap, fast: true } : { id: trap });
    c.classList.add('is-wrong');
    c.disabled = true;
    ladder.mistake();
  };

  // Sign of a right answer: the card moves into the picture (onto the claim, or the middle), and
  // the picture glows; what was about to happen there happens (the birds fly off).
  const fly = (c) => {
    scene.classList.add('is-glow', 'is-solved');
    // The wrong bead of a chain has no picture to fly into: it drops off the chain (style.css).
    if (step.chain) return;
    const from = c.getBoundingClientRect();
    const spot = scene.querySelector('.u-claim') ?? scene;
    const to = spot.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'u-fly';
    ghost.innerHTML = c.innerHTML;
    Object.assign(ghost.style, {
      left: `${from.left}px`,
      top: `${from.top}px`,
      width: `${from.width}px`,
      height: `${from.height}px`,
    });
    document.body.append(ghost);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    requestAnimationFrame(() => {
      ghost.style.transform = `translate(${dx}px, ${dy}px) scale(0.7)`;
      ghost.style.opacity = '0';
    });
    setTimeout(() => ghost.remove(), 900);
  };

  // Laying things: the targets (rectangular plates with places in rows of five) above, the
  // supply on a tray below, so the hand does not cover the target. A thing moves by dragging it,
  // or by tapping it and then the place it should go; a thing on a plate goes back the same way.
  // "Ready" checks the plates with the game's checker.
  let picked = null; // where the tapped thing lies: 'tray' or a plate's index
  let drag = null;
  const sum = (c) => c.reduce((a, b) => a + b, 0);
  const left = () => step.lay.pile - sum(counts);
  const amountAt = (w) => (w === 'tray' ? left() : counts[Number(w)]);
  const move = (from, to) => {
    // A plate that is finished from the start (the pattern to match) stays as it is.
    if ([from, to].some(isFixed)) return false;
    if (from === to || amountAt(from) <= 0) return false;
    if (to !== 'tray' && counts[Number(to)] >= capOf(step.lay)) return false;
    if (from !== 'tray') counts[Number(from)] -= 1;
    if (to !== 'tray') counts[Number(to)] += 1;
    return true;
  };
  const isFixed = (w) => w !== 'tray' && Boolean(step.lay.fixed?.includes(Number(w)));
  const whereOf = (el) => el?.closest?.('[data-where]')?.dataset.where ?? null;

  const drawPlace = () => {
    const pl = step.lay;
    const thing = svg('-13 -13 26 26', pl.item(0, 1, 10));
    const slots = (n, k, w) =>
      Array.from(
        { length: k },
        (_, j) =>
          `<span class="u-slot${j < n ? ' is-full' : ''}${j === n - 1 && picked === w ? ' is-picked' : ''}">${j < n ? thing : ''}</span>`,
      ).join('');
    const cap = capOf(pl);
    const rest = left();
    // The tray holds what the child can lay: not the things of a finished plate.
    const supply = pl.pile - sum((pl.fixed ?? []).map((i) => pl.start[i]));
    const trayRows = supply <= 5 ? 1 : supply <= 10 ? 2 : Math.ceil(supply / 5);
    box.innerHTML = `
      <div class="u-targets${pl.look ? ` is-${pl.look}` : ''}" data-n="${counts.length}" style="--cols:${counts.length <= 3 ? counts.length : Math.ceil(counts.length / 2)}">${counts
        .map(
          (n, i) => `<div class="u-target" data-i="${i}" data-where="${i}" aria-label="${n}">
            ${pl.label ? pl.label(i) : ''}<div class="u-plate${pl.look ? ` is-${pl.look}` : ''}">${slots(n, cap, String(i))}</div></div>`,
        )
        .join('')}</div>
      <div class="u-pile-row">
        <div class="u-tray" data-where="tray" aria-label="${rest}">${slots(rest, trayRows * 5, 'tray')}</div>
        <button class="u-card u-ready" aria-label="${esc(t('uebung.next'))}" ${readyAt ? '' : 'disabled'}>${arrowNext()}</button>
      </div>`;
    box.classList.toggle('is-picking', picked != null);
    ready = box.querySelector('.u-ready');
    ready.addEventListener('click', () => placeDone());
    if (box.dataset.bound) return;
    box.dataset.bound = '1';
    box.addEventListener('pointerdown', (e) => {
      if (finished || !readyAt || !step.lay) return;
      const w = whereOf(e.target);
      if (w == null) return;
      drag = {
        w,
        item: Boolean(e.target.closest('.u-slot.is-full')) && !isFixed(w),
        x: e.clientX,
        y: e.clientY,
        ghost: null,
      };
    });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };
  const onMove = (e) => {
    if (!drag?.item || finished) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'u-drag';
      drag.ghost.innerHTML = svg('-13 -13 26 26', step.lay.item(0, 1, 10));
      document.body.append(drag.ghost);
    }
    drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  };
  const onUp = (e) => {
    if (!drag || finished) return (drag = null);
    const d = drag;
    drag = null;
    ladder.activity();
    if (d.ghost) {
      d.ghost.remove();
      const to = whereOf(document.elementFromPoint(e.clientX, e.clientY));
      if (to != null) move(d.w, to);
      picked = null;
    } else if (picked != null && d.w !== picked) {
      if (!move(picked, d.w) && amountAt(picked) <= 0) pulse(box.querySelector('.u-tray'));
      picked = null;
    } else if (d.item) picked = picked === d.w ? null : d.w;
    else picked = null;
    drawPlace();
  };
  stopLay = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  };

  const placeDone = () => {
    if (finished || !readyAt) return;
    picked = null;
    if (firstMs == null) firstMs = Math.round(performance.now() - readyAt);
    if (step.lay.check(counts)) {
      ready.disabled = true;
      box.classList.add('is-right');
      scene.classList.add('is-glow', 'is-solved');
      return advance();
    }
    mistakes += 1;
    const trap = step.trapOfCounts?.(counts);
    if (trap) traps.push(performance.now() - readyAt < FAST_MS ? { id: trap, fast: true } : { id: trap });
    box.classList.remove('is-shake');
    void box.offsetWidth;
    box.classList.add('is-shake');
    ladder.mistake();
  };

  draw();
}

/** The last help: the right card (or the ready button) blinks and a hand taps on it, again and again. */
function showSolution(el) {
  el.classList.add('is-solution');
  if (!el.querySelector('.u-hand'))
    el.insertAdjacentHTML('beforeend', '<span class="u-hand" aria-hidden="true">👇</span>');
}

function pulse(el) {
  el.classList.remove('is-pulse');
  void el.offsetWidth;
  el.classList.add('is-pulse');
}
