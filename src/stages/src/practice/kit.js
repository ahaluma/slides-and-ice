// What every practice stage after the cookie tray shares (docs/stages.md): the stage of
// 1280 x 720 scaled to fit, the game voice, the red circle and the red laser dot, the number cards, the tick and
// the cross, choosing by a tap or by dragging, counting at the child's pace, the green tick, and the run with its
// rules (two misses end it, a right answer gets only a short tick from the third run on).
//
// Lessons from the cookie tray and the workbench are built in here, so a new stage cannot forget them:
//   - the finger is read through src/core/stage-point.js, so dragging follows it however the page is turned;
//   - a thing to drag takes a touch a little beyond its edge (data-pick gets a padded hit area);
//   - a single destination pulls from a generous distance (MAGNET); with several, only from close by (NEAR), and
//     no destination may lie on the way to another one (src/core/targets.js);
//   - while a thing is dragged, the destination that would take it glows;
//   - the floor (the table) starts high, at FLOOR_Y, and things stay big.
import { toStage, boxOnStage } from '../core/stage-point.js';
import { MAGNET, targetAt as nearestTarget, pullOf } from '../core/targets.js';
import { tick, cross, buttonCss } from '../stage/marks.js';
import { GameVoice } from './cookie-stage.js';
import { partOf, stageFit, PER_ROW } from './upright.js';
import { MAX_MISSES, checksRight, finishRun, notePace, countWait, nudgeAfter, freshTask } from './plan.js';

export const W = 1280,
  H = 720;
export const INK = '#3B2A1A';
export { MAGNET };
export const FLOOR_Y = 250;
export const TICK = tick('#fff', 96);
// The buttons share the game's marks (src/stage/marks.js): a green circle with a white tick, a white one with a red cross.
const TICK_BTN = tick();
const CROSS_BTN = cross();

export const px = (el, x, y) => {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
};
export const choose = (list, random) => (Array.isArray(list) ? list[Math.floor(random() * list.length)] : list);
const dots = (n) => '<span></span>'.repeat(n);

const css = (c, wall, floor) => `
.${c}{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;overflow:hidden;background:${wall};font-family:Fredoka,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.${c} .abs{position:absolute}
.${c} .scene{position:absolute;inset:0}
.${c} .wall{left:0;top:0;width:${W}px;height:${FLOOR_Y}px;background-color:${wall};background-image:radial-gradient(circle,rgba(255,255,255,.08) 5px,transparent 6px);background-size:48px 48px;background-position:24px 24px}
.${c} .floor{left:0;top:${FLOOR_Y}px;width:${W}px;height:${H - FLOOR_Y}px;background:${floor};box-shadow:inset 0 8px 0 rgba(255,255,255,.35)}
.${c} [data-pick]{cursor:pointer}
.${c} [data-pick]::after{content:'';position:absolute;inset:-18px}
.${c} .drag{transition:none!important;z-index:9!important}
.${c} .sel{filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 4px #fff)}
.${c} .glow{filter:drop-shadow(0 0 8px rgba(255,222,80,1)) drop-shadow(0 0 6px rgba(255,222,80,1))}
.${c} .aim{position:absolute;border-radius:22px;background:rgba(255,228,92,.38);border:5px solid #fff;box-sizing:border-box;box-shadow:0 0 14px rgba(255,222,80,1);pointer-events:none;z-index:6}
.${c} .cnt{animation:pk-blink .5s}
@keyframes pk-blink{50%{transform:scale(1.2)}}
.${c} .wobble{animation:pk-wobble .5s ease-in-out 2}
@keyframes pk-wobble{25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}}
.${c} .hop{animation:pk-hop .5s ease-in-out 2}
@keyframes pk-hop{50%{transform:translateY(-30px)}}
.${c} .mk{position:absolute;pointer-events:none}
.${c} .num{width:44px;height:44px;border-radius:50%;background:#fff;border:3px solid ${INK};box-sizing:border-box;font-size:26px;font-weight:600;color:${INK};display:flex;align-items:center;justify-content:center;z-index:6}
.${c} button{font-family:inherit;cursor:pointer;border:0}
.${c} .ui{position:absolute;display:none;gap:16px;z-index:8}
.${c} .ui.on{display:flex}
.${c} .tile{width:100px;height:136px;border-radius:22px;background:#fff;color:${INK};border:5px solid ${INK};box-shadow:0 8px 0 #1C1208;padding:8px 0 0}
.${c} .tile b{display:block;font-size:56px;line-height:1;font-weight:700}
.${c} .tile i{display:block;width:64px;margin:8px auto 0;line-height:0}
.${c} .tile i span{display:inline-block;width:12px;height:12px;margin:2px;border-radius:50%;background:#5A3A20}
.${c} .tile.plain{height:110px;padding-top:18px}
.${c} .tile:active{transform:translateY(6px);box-shadow:0 2px 0 #1C1208}
.${c} .ui.on button{animation:pk-pop .35s ease-out}
@keyframes pk-pop{0%{transform:scale(.6)}70%{transform:scale(1.08)}100%{transform:scale(1)}}
.${c} .nudge{animation:pk-nudge 1.1s ease-in-out infinite!important}
@keyframes pk-nudge{50%{transform:scale(1.08)}}
.${c} .card{left:40px;top:40px;width:100px;height:136px;border-radius:22px;background:#fff;color:${INK};border:5px solid ${INK};box-shadow:0 8px 0 #1C1208;text-align:center;padding-top:8px;box-sizing:border-box;z-index:8;display:none}
.${c} .card.on{display:block;animation:pk-pop .35s ease-out}
.${c} .card b{display:block;font-size:56px;line-height:1;font-weight:700}
.${c} .card i{display:block;width:64px;margin:8px auto 0;line-height:0}
.${c} .card i span{display:inline-block;width:12px;height:12px;margin:2px;border-radius:50%;background:#5A3A20}
.${c} .ring{border:7px solid #FF2020;border-radius:34px;box-sizing:border-box;box-shadow:0 0 0 4px rgba(255,255,255,.85);z-index:9;pointer-events:none;opacity:0;transition:opacity .25s}
.${c}.talking .ring{opacity:1;animation:pk-circle .5s ease-in-out infinite}
@keyframes pk-circle{50%{opacity:.05;transform:scale(1.06)}}
.${c} .laser{width:16px;height:16px;border-radius:50%;background:#FF2020;box-shadow:0 0 0 8px rgba(255,40,40,.3);z-index:10;transition:left .7s ease,top .7s ease,opacity .3s;opacity:0;pointer-events:none}
.${c} .tap-hint{left:610px;top:120px;width:60px;height:60px;border-radius:50%;background:rgba(255,255,255,.9);z-index:11;pointer-events:none;display:none}
.${c} .tap-hint.on{display:block;animation:pk-tap 1.2s infinite}
.${c} .tap-hint::after{content:"";position:absolute;inset:-18px;border-radius:50%;border:5px solid rgba(255,255,255,.9);animation:pk-ring 1.2s infinite}
@keyframes pk-tap{0%,100%{transform:scale(1)}40%{transform:scale(.8)}}
@keyframes pk-ring{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.5);opacity:0}}
.${c} .yes-mark{left:565px;top:60px;width:150px;height:150px;border-radius:50%;background:#2E9B47;display:flex;align-items:center;justify-content:center;z-index:12;opacity:0;transform:scale(.5);transition:opacity .15s,transform .15s;pointer-events:none}
.${c} .yes-mark.on{opacity:1;transform:scale(1)}
.${c} .caption{left:0;right:0;top:668px;text-align:center;z-index:10;pointer-events:none}
.${c} .caption span{display:inline-block;padding:6px 18px;border-radius:999px;background:rgba(255,255,255,.92);font-size:22px;color:${INK}}
.${c} .caption span:empty{display:none}
.${c} .rb{width:130px;height:130px;border-radius:50%;background:#fff;border:5px solid ${INK};display:flex;align-items:center;justify-content:center;box-shadow:0 8px 0 #1C1208}
.${c} .rb svg{width:72px;height:72px}
${buttonCss(c)}
.${c} .ui.on .pulse{animation:pk-pop .35s ease-out,pk-pulse 1.4s .35s infinite}
@keyframes pk-pulse{50%{box-shadow:0 0 0 10px rgba(255,216,77,.8)}}
/* Held upright (practice/upright.js): the wall and the floor go on above and below, and cards and buttons stand
   over the picture, --cx the middle of what shows, --big their size. */
.${c}.upright{overflow:visible}
.${c}.upright .wall{top:-2000px;height:${FLOOR_Y + 2000}px}
.${c}.upright .floor{height:${H - FLOOR_Y + 2000}px}
.${c}.upright .ui{left:var(--cx)!important;top:auto!important;bottom:${H - 200}px;transform:translateX(-50%) scale(var(--big));transform-origin:50% 100%}
.${c}.upright .done{bottom:${H}px}
.${c}.upright .nums{flex-wrap:wrap;justify-content:center;width:${PER_ROW * 116}px}
.${c}.upright .card{left:var(--left);top:auto;bottom:${H - 200}px;scale:var(--big);transform-origin:0 100%}
.${c}.upright .yes-mark{left:calc(var(--cx) - 75px)}
.${c}.upright .tap-hint{left:calc(var(--cx) - 30px)}
@media (prefers-reduced-motion:reduce){.${c} *{transition:none!important;animation:none!important}}
`;

// The stage. cls: the stage's own class; style: its own CSS; wall and floor: its colours. levels: from
// src/practice/levels.js. Returns the tools a stage's questions use; kit.run(steps, ask) plays one run.
//
// The game (src/gate/stage.js) decides what is asked, as at the cookie
// tray (src/practice/cookie-stage.js):
//   tasks     [{ step, at }] one question each, in this order, instead of the stage's own plan; each at
//             the stage's level (0 to 2) the game chose. Step ids are the skills' ids.
//   onAnswer  ({ skill, fits, hinted, task, ms, answerMs }) after every answer: `ms` from the start of the question,
//             `answerMs` from the moment the child could first answer it
//   signal    an AbortSignal: the child left; the stage stops at once and resolves with { stopped: true }
// Then every task is asked, whatever the misses (the game decides how many). On its own the stage
// keeps its rule: two misses end the run. Either way a run never asks the same question twice (kit.fresh).
export function createStage({
  root,
  cls,
  style = '',
  wall = '#2E4057',
  floor = '#EAC98F',
  lines,
  mute = false,
  fast = false,
  progress = {},
  levels,
  lang,
  tasks = null,
  onAnswer = () => {},
  silentRight = false,
  hints = false,
  signal = null,
}) {
  const L = lines;
  const k = fast ? 0.1 : 1;
  // Once stopped, every wait stays open, so a question that was running when the child left goes no further.
  let stopped = false;
  const hang = () => new Promise(() => {});
  const sleep = (ms) => (stopped ? hang() : new Promise((r) => setTimeout(r, ms * k)));
  const voice = new GameVoice({ mute, tempo: fast ? 0.03 : 1, language: lang });

  const S = document.createElement('div');
  S.className = cls;
  S.innerHTML = `<style>${css(cls, wall, floor)}${style}</style>
    <div class="abs wall"></div>
    <div class="abs floor"></div>
    <div class="scene"></div>
    <div class="abs laser"></div>
    <div class="ui nums" style="top:60px"></div>
    <div class="ui done" style="left:1110px;top:60px"><button class="rb ok pulse" data-a="done" aria-label="done">${TICK_BTN}</button></div>
    <div class="ui yesno" style="left:${640 - 146}px;top:60px"><button class="rb ok" data-a="yes" aria-label="yes">${TICK_BTN}</button><button class="rb no" data-a="no" aria-label="no">${CROSS_BTN}</button></div>
    <div class="abs yes-mark" aria-hidden="true">${TICK}</div>
    <div class="abs tap-hint" aria-hidden="true"></div>
    <div class="abs card" aria-hidden="true"></div>
    <div class="abs caption"><span></span></div>`;
  root.appendChild(S);
  const $ = (sel) => S.querySelector(sel);
  const caption = $('.caption span');
  let scale = 1,
    part = partOf(cls),
    middle = { x: W / 2, y: H / 2 }; // the point of the stage in the middle of the screen
  const fit = () => {
    const w = root.clientWidth || innerWidth,
      h = root.clientHeight || innerHeight;
    const f = stageFit({ w, h, W, H, part });
    scale = f.scale;
    middle = { x: f.cx, y: f.cy };
    S.classList.toggle('upright', f.upright);
    S.style.setProperty('--cx', `${f.cx}px`);
    S.style.setProperty('--left', `${part.from + 20}px`);
    S.style.setProperty('--big', f.big);
    S.style.transform = `translate(${w / 2 - f.cx * scale}px, ${h / 2 - f.cy * scale}px) scale(${scale})`;
  };
  const resize = new ResizeObserver(fit);
  resize.observe(root);
  fit();

  let talking = 0; // lines running now
  const say = (text) => {
    if (stopped) return hang();
    caption.textContent = voice.captions ? text : '';
    // The red ring shows and blinks as long as a line runs (.talking in the CSS), then it goes.
    talking += 1;
    S.classList.add('talking');
    const end = () => {
      talking -= 1;
      if (!talking) S.classList.remove('talking');
    };
    const line = voice.speak('game', text);
    Promise.resolve(line).then(end, end);
    return line;
  };
  voice.wake();

  // One scene per question, drawn fresh each time, so every question starts calm and clear.
  const sceneEl = $('.scene');
  const open = (html = '') => {
    sceneEl.innerHTML = html;
    clearMarks();
    return sceneEl;
  };
  const add = (c, x, y, html = '', st = '') => {
    const d = document.createElement('div');
    d.className = c;
    d.style.cssText = `position:absolute;left:${x}px;top:${y}px;${st}`;
    d.innerHTML = html;
    sceneEl.appendChild(d);
    return d;
  };
  const mark = (c, x, y, text) => {
    const d = document.createElement('div');
    d.className = `mk ${c}`;
    px(d, x, y);
    if (text != null) d.textContent = text;
    S.appendChild(d);
    return d;
  };
  function clearMarks() {
    S.querySelectorAll('.mk').forEach((e) => e.remove());
    S.querySelectorAll('.glow,.cnt').forEach((e) => e.classList.remove('glow', 'cnt'));
    ring();
    laserAt(null);
  }

  // A red circle shows the place a question is about; the red laser dot points at single things.
  function ring(...rs) {
    S.querySelectorAll('.ring').forEach((e) => e.remove());
    for (const r of rs) {
      if (!r) continue;
      const d = document.createElement('div');
      d.className = 'abs ring';
      Object.assign(d.style, {
        left: `${r.x - 16}px`,
        top: `${r.y - 16}px`,
        width: `${r.w + 32}px`,
        height: `${r.h + 32}px`,
      });
      S.appendChild(d);
    }
  }
  const laser = $('.laser');
  function laserAt(x, y) {
    if (x == null) {
      laser.style.opacity = 0;
      return;
    }
    px(laser, x - 8, y - 8);
    laser.style.opacity = 1;
  }
  const rel = (el) => boxOnStage(root, 2 * middle.x, 2 * middle.y, scale, el);
  const laserOn = (el) => {
    const r = rel(el);
    laserAt(r.x + r.w / 2, r.y + r.h / 2);
  };
  const box = (el) => ({
    x: parseFloat(el.style.left),
    y: parseFloat(el.style.top),
    w: el.offsetWidth || parseFloat(el.style.width) || 0,
    h: el.offsetHeight || parseFloat(el.style.height) || 0,
  });

  // The child's number card stays in the sky while the stage checks, so answer and result stand side by side.
  const card = $('.card');
  const showCard = (n, withDots = true) => {
    card.innerHTML = `<b>${n}</b>${withDots ? `<i>${dots(n)}</i>` : ''}`;
    card.classList.add('on');
  };
  const hideCard = () => card.classList.remove('on');
  const nums = $('.nums');
  // Number cards from `from` to `to`; withDots false shows the digit alone.
  const cards = (to, { from = 1, withDots = true } = {}) => {
    const list = Array.from({ length: to - from + 1 }, (_, i) => from + i);
    nums.innerHTML = list
      .map(
        (n) =>
          `<button class="tile${withDots ? '' : ' plain'}" data-a="${n}" aria-label="${n}"><b>${n}</b>${withDots ? `<i>${dots(n)}</i>` : ''}</button>`,
      )
      .join('');
    nums.style.left = `${Math.round((W - (list.length * 116 - 16)) / 2)}px`;
  };

  // Touch. Things to choose carry data-pick: a tap chooses one. With targets (places on the stage), a thing can
  // also be dragged to a target, which pulls it in from a generous distance, and a tap on a target chooses that
  // target. Everything is read in stage units, however the page is turned.
  const pt = (e) => toStage(root, 2 * middle.x, 2 * middle.y, scale, e.clientX, e.clientY);
  let asking = null,
    resolver = null,
    counting = null,
    targets = null,
    tapTargets = true,
    dragEl = null,
    start = null,
    grab = null,
    moved = false;
  const targetAt = (p, m) => nearestTarget(targets, p, m);
  // Things to lay out (data-move, as the boards of the workbench's staircase): drag one to a place, or tap it and
  // then the place. The places (mover.slots) pull from close by when there are several; mover.place(el, i) puts
  // it there. Set by wait(kind, { mover }) for as long as the stage waits.
  let mover = null,
    sel = null;
  const slotAt = (p, m) => nearestTarget(mover?.slots ?? [], p, m);
  const unselect = () => {
    sel?.classList.remove('sel');
    sel = null;
  };
  const grabAt = (el, e) => {
    e.preventDefault();
    dragEl = el;
    start = pt(e);
    moved = false;
    const b = box(el);
    grab = { x: start.x - b.x, y: start.y - b.y, home: [b.x, b.y] };
    try {
      S.setPointerCapture(e.pointerId);
    } catch {
      /* not every browser */
    }
  };
  // The place that would take the thing if it were let go now glows, as the plates of the cookie tray do.
  let aimEl = null;
  const aim = (i) => {
    if (i === null || i === undefined) {
      aimEl?.remove();
      aimEl = null;
      return;
    }
    const r = targets[i];
    if (!aimEl) {
      aimEl = document.createElement('div');
      aimEl.className = 'aim';
    }
    aimEl.style.cssText = `left:${r.x - 8}px;top:${r.y - 8}px;width:${r.w + 16}px;height:${r.h + 16}px`;
    if (!aimEl.parentNode) $('.scene').appendChild(aimEl);
  };
  S.addEventListener('pointerdown', (e) => {
    if (counting) {
      counting();
      return;
    }
    if (mover) {
      const m = e.target.closest('[data-move]');
      if (m) grabAt(m, e);
      else if (sel && !e.target.closest('button')) {
        const i = slotAt(pt(e), 40);
        if (i !== null) {
          const el = sel;
          unselect();
          mover.place(el, i);
        }
      }
      return;
    }
    if (asking !== 'pick') return;
    const t = e.target.closest('[data-pick]');
    if (!t) {
      // A tap on a target chooses it (when the thing to move is a single one, like a letter or a bead).
      if (targets && tapTargets && !e.target.closest('button')) {
        const i = targetAt(pt(e), 0);
        if (i !== null) answer({ to: i });
      }
      return;
    }
    grabAt(t, e);
  });
  S.addEventListener('pointermove', (e) => {
    if (!dragEl) return;
    const p = pt(e);
    if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 8) {
      moved = true;
      dragEl.classList.add('drag');
    }
    if (moved && mover) px(dragEl, p.x - grab.x, p.y - grab.y);
    else if (moved && targets) {
      px(dragEl, p.x - grab.x, p.y - grab.y);
      aim(targetAt(p, pullOf(targets)));
    }
  });
  const endDrag = (e) => {
    if (!dragEl) return;
    const el = dragEl;
    dragEl = null;
    el.classList.remove('drag');
    if (el.dataset.move !== undefined) {
      // A tap selects the thing (and a second tap lets it go); a drag lays it in the place it is let go near.
      if (!moved) {
        const was = sel === el;
        unselect();
        if (!was) {
          sel = el;
          el.classList.add('sel');
        }
        return;
      }
      unselect();
      const i = slotAt(pt(e), pullOf(mover.slots));
      if (i !== null) mover.place(el, i);
      else px(el, ...grab.home);
      return;
    }
    if (!targets) {
      answer({ pick: el.dataset.pick, to: null });
      return;
    }
    // A tap on the thing chooses it when there is one place to go; with several, the place must be chosen.
    if (!moved) {
      if (targets.length === 1) answer({ pick: el.dataset.pick, to: 0 });
      return;
    }
    aim(null);
    const i = targetAt(pt(e), pullOf(targets));
    if (i !== null) answer({ pick: el.dataset.pick, to: i });
    else px(el, ...grab.home);
  };
  S.addEventListener('pointerup', endDrag);
  S.addEventListener('pointercancel', endDrag);
  S.querySelectorAll('.ui').forEach((u) =>
    u.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) answer(b.dataset.a);
    }),
  );

  // Waiting for an answer: 'num' (number cards), 'yesno' (tick and cross), 'done' (the tick after laying; with
  // opts.mover the things with data-move can be laid out meanwhile), 'pick' (a thing with data-pick; with
  // opts.targets also a drag to, or a tap on, a target, unless opts.tapTargets is false; with opts.done the
  // tick shows too, and answers 'done'). When the child
  // takes about twice its usual time, the buttons or the things to choose pulse softly, without a word.
  // `lastMs`: how long the child took for the last answer, from the moment it could answer (the game's answer clock).
  let askedAt = 0,
    nudge = null,
    lastMs = null;
  const wait = (kind, opts = {}) => {
    if (stopped) return hang();
    asking = kind;
    targets = kind === 'pick' ? (opts.targets ?? null) : null;
    tapTargets = opts.tapTargets ?? true;
    mover = opts.mover ?? null;
    $('.nums').classList.toggle('on', kind === 'num');
    $('.done').classList.toggle('on', kind === 'done' || (kind === 'pick' && !!opts.done));
    $('.yesno').classList.toggle('on', kind === 'yesno');
    askedAt = performance.now();
    const after = kind === 'done' ? null : nudgeAfter(progress);
    if (after != null)
      nudge = setTimeout(
        () =>
          S.querySelectorAll(kind === 'pick' ? '[data-pick]' : '.ui.on button').forEach((b) =>
            b.classList.add('nudge'),
          ),
        after * k,
      );
    return new Promise((r) => {
      resolver = r;
    });
  };
  function answer(v) {
    if (!resolver) return;
    const r = resolver;
    lastMs = Math.round(performance.now() - askedAt);
    if (asking !== 'done') progress = notePace(progress, 'answer', (performance.now() - askedAt) / k);
    clearTimeout(nudge);
    S.querySelectorAll('.nudge').forEach((b) => b.classList.remove('nudge'));
    resolver = null;
    asking = null;
    targets = null;
    mover = null;
    unselect();
    S.querySelectorAll('.ui').forEach((u) => u.classList.remove('on'));
    r(typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v);
  }

  // Counting: the child sets the pace with a tap anywhere; the stage counts on alone after a while. Each thing
  // blinks and gets its number over it; the number word sounds.
  const count = (list) =>
    new Promise((done) => {
      if (!list.length) {
        done(0);
        return;
      }
      let i = 0,
        busy = false,
        timer = null,
        readyAt = performance.now();
      const hint = $('.tap-hint');
      hint.classList.add('on');
      const step = async () => {
        if (busy) return;
        busy = true;
        hint.classList.remove('on');
        clearTimeout(timer);
        const c = list[i];
        c.classList.remove('cnt');
        void c.offsetWidth;
        c.classList.add('cnt');
        const b = rel(c);
        mark('num', b.x + b.w / 2 - 22, b.y - 52, i + 1);
        await say(`${L.number(i + 1)}${i + 1 < list.length ? ',' : '.'}`);
        i++;
        busy = false;
        readyAt = performance.now();
        if (i >= list.length) {
          counting = null;
          done(list.length);
        } else timer = setTimeout(step, countWait(progress) * k);
      };
      counting = () => {
        if (busy) return;
        progress = notePace(progress, 'tap', (performance.now() - readyAt) / k);
        step();
      };
      timer = setTimeout(step, countWait(progress) * k);
    });

  // The cookie tray's rule for right answers: in the first two runs a right answer is played out and its result
  // said (once the skill is secure, only a tick and the result); from the third run a right answer gets only the
  // short green tick. An answer that does not fit is always played out, compared, and its result said.
  // At the question gate (silentRight) a right answer is always only the tick: the opening door says it.
  const results = [];
  let misses = 0;
  const quiet = (fits) => fits && (silentRight || !checksRight(progress));
  const quick = (skill, fits) => fits && (quiet(fits) || levels.secure(progress, skill));
  const result = async (fits, text) => {
    if (!quiet(fits)) await say(text);
  };
  const yesMark = async () => {
    const m = $('.yes-mark');
    m.classList.add('on');
    await sleep(600);
    m.classList.remove('on');
  };
  let task = null,
    taskAt = 0;
  // Whether this question needed the hint before its second try (`again`).
  let hinted = false;
  // The time to the first answer, kept over the hint.
  let firstMs = null;
  const answered = (skill, fits) => {
    if (stopped) return;
    results.push({ skill, fits });
    if (!fits) misses++;
    // On the stage's own pace a right answer after the hint is not a clean one.
    progress = levels.record(progress, skill, fits && !hinted);
    // `answerMs`: the time to the first answer of this question (before the hint, where there was one).
    onAnswer({ skill, fits, hinted, task, ms: Math.round(performance.now() - taskAt), answerMs: firstMs ?? lastMs });
    hinted = false;
    firstMs = null;
  };
  // At the question gate (`hints`) a first answer that does not fit is not the end: a hint shows what to look at
  // and the child answers once more (`wait(kind, opts)` again). The hint is a picture where there is one (the
  // things to count blink one after another, `blink`); only where no picture can show it is the question said
  // again. The second answer is the one that counts.
  const blink = async (els) => {
    for (const el of els) {
      el.classList.add('glow');
      await sleep(550);
      el.classList.remove('glow');
      await sleep(120);
    }
  };
  const again = async (first, right, hint, kind, opts) => {
    if (right(first) || !hints || stopped) return first;
    hinted = true;
    firstMs = lastMs;
    await hint();
    return kind ? wait(kind, opts) : first;
  };

  const seen = new Set();
  const kit = {
    S,
    $,
    L,
    sleep,
    say,
    open,
    add,
    mark,
    clearMarks,
    ring,
    laserAt,
    laserOn,
    rel,
    box,
    showCard,
    hideCard,
    cards,
    wait,
    count,
    quiet,
    quick,
    result,
    yesMark,
    answered,
    again,
    blink,
    get hinted() {
      return hinted;
    },
    // A task of the step that this run has not asked yet (practice/plan.js, freshTask).
    fresh: (step, make) => freshTask(seen, step, progress, make),
    level: (skill) => levels.level(progress, skill),
    secure: (skill) => levels.secure(progress, skill),
    get progress() {
      return progress;
    },
    // One run: the planned steps in their order until two misses; the goodbye is a little hop of the things
    // (hop: which things, as a selector in the scene; all of them by default).
    async run(ask, random, { hop = ':scope > *' } = {}) {
      // The child left: everything stops where it is.
      let halt = null;
      const stopping = new Promise((resolve) => {
        halt = resolve;
      });
      const stop = () => {
        if (stopped) return;
        stopped = true;
        voice.hush();
        halt('stopped');
      };
      if (signal?.aborted) stop();
      signal?.addEventListener('abort', stop, { once: true });
      // The game's tasks, each at the level it chose; or the stage's own plan.
      const plan = tasks ?? levels.planRun(progress, random).map((step) => ({ step }));
      const play = async () => {
        // A calm moment first: the stage settles, and the voice that was just woken is free.
        await sleep(300);
        for (const t of plan) {
          if (!tasks && misses >= MAX_MISSES) break;
          if (tasks) {
            task = t;
            progress = { ...progress, [t.step]: { fits: 0, misses: 0, ...progress[t.step], level: t.at } };
          }
          part = partOf(cls, t.step);
          fit();
          taskAt = performance.now();
          await ask[t.step]();
          clearMarks();
          hideCard();
          await sleep(400);
        }
      };
      try {
        if ((await Promise.race([play(), stopping])) === 'stopped') return { results, progress, stopped: true };
        progress = finishRun(progress);
        sceneEl.querySelectorAll(hop).forEach((e) => e.classList.add('hop'));
        await sleep(1000);
      } finally {
        stopped = true;
        signal?.removeEventListener('abort', stop);
        resize.disconnect();
        voice.hush();
        S.remove();
      }
      return { results, progress };
    },
  };
  return kit;
}
