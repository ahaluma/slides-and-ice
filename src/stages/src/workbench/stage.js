// The workbench on the screen (docs/stages.md): a light bench in front of a dark wall, boards, blocks and a
// lid with a hole, and the game's own voice. No characters and no story, like the cookie tray: the stage itself
// shows what every answer does, then it compares or counts, and the result is said. The order, the levels and
// the progress are pure (src/workbench/plan.js); this file draws, moves and speaks.
//
//   playWorkbench({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
//     results   one { skill, fits } per answered question
//
// Choosing a board or a block: tap it, or drag it to the gap or the hole. Counting: each tap anywhere makes the
// next block blink and its number sound; nobody has to hit anything. With no tap for a while, the stage counts on.
import { toStage, boxOnStage } from '../core/stage-point.js';
import { MAGNET, targetAt, pullOf } from '../core/targets.js';
import { tick, buttonCss } from '../stage/marks.js';
import { GameVoice } from '../practice/cookie-stage.js';
import {
  planRun,
  record,
  secure,
  goesOn,
  freshTask,
  checksRight,
  finishRun,
  notePace,
  countWait,
  nudgeAfter,
  reachTask,
  fitTask,
  measureTask,
  fitsLength,
  weighTask,
  tilt,
  THINGS,
  orderTask,
  fallsAt,
  pourTask,
  pourOutcome,
  parts,
  JAR,
  composeTask,
  COMPOSITES,
  bounds,
  placeIn,
} from './plan.js';
import { LINES } from './lines.js';
import { SOURCE } from '../core/languages.js';

const W = 1280,
  H = 720;
// One block is one unit long: the boards, the gap and the rack are measured in it.
export const UNIT = 80;
const INK = '#3B2A1A';
const BOARD_COLOURS = { red: '#E5534B', blue: '#3D7FD9', yellow: '#F2C230' };
const BLOCK_COLOURS = ['#3FA34D', '#F28C28', '#8E5CC4', '#E5534B'];

// The shapes of the blocks and the holes, in a box of 100 around (50, 50). None fits into the hole of another,
// so the hole alone decides: a circle is wider than the hexagon's flat sides, the hexagon's corners stick out of
// the circle, the rectangle is wider than the square and the square taller than the rectangle.
export const SHAPE_PATH = {
  circle: 'M6 50 a44 44 0 1 0 88 0 a44 44 0 1 0 -88 0 Z',
  square: 'M12 12 H88 V88 H12 Z',
  triangle: 'M50 4 L96 84 L4 84 Z',
  rectangle: 'M2 22 H98 V78 H2 Z',
  hexagon: 'M2 50 L26 8.4 L74 8.4 L98 50 L74 91.6 L26 91.6 Z',
};
const shapeSvg = (shape, fill, size, turn = 0) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" style="overflow:visible"><g transform="rotate(${turn} 50 50)"><path d="${SHAPE_PATH[shape]}" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></g></svg>`;
const SHAPE_FILL = {
  circle: '#3FA34D',
  square: '#F28C28',
  triangle: '#8E5CC4',
  rectangle: '#3D7FD9',
  hexagon: '#E5534B',
};

// The things on the scale, drawn in a box of 100.
const THING_SVG = {
  stone:
    '<path d="M8 70 Q4 40 30 28 Q55 14 80 30 Q98 44 94 70 Q90 92 50 94 Q12 94 8 70Z" fill="#8A8F98" stroke="#3B2A1A" stroke-width="4"/><circle cx="35" cy="50" r="6" fill="#6E737B"/><circle cx="66" cy="66" r="8" fill="#6E737B"/>',
  pebble:
    '<ellipse cx="50" cy="62" rx="42" ry="32" fill="#7C818A" stroke="#3B2A1A" stroke-width="5"/><circle cx="40" cy="56" r="7" fill="#62666E"/>',
  feather:
    '<path d="M14 90 Q30 40 86 8 Q78 60 22 88Z" fill="#FFFFFF" stroke="#3B2A1A" stroke-width="4"/><path d="M14 90 L70 30" stroke="#3B2A1A" stroke-width="3"/>',
  leaf: '<path d="M10 80 Q10 20 90 14 Q88 84 10 80Z" fill="#5DBB4C" stroke="#3B2A1A" stroke-width="4"/><path d="M14 78 L80 22" stroke="#2F7A26" stroke-width="3"/>',
  balloon:
    '<ellipse cx="50" cy="42" rx="38" ry="40" fill="#E5534B" stroke="#3B2A1A" stroke-width="3"/><path d="M50 82 l-5 7 h10z" fill="#E5534B" stroke="#3B2A1A" stroke-width="2"/><ellipse cx="36" cy="28" rx="8" ry="12" fill="#F08A84"/>',
  pillow:
    '<path d="M8 30 Q50 18 92 30 Q98 62 92 82 Q50 94 8 82 Q2 56 8 30Z" fill="#9FD3F0" stroke="#3B2A1A" stroke-width="3"/>',
  ball: '<circle cx="50" cy="52" r="42" fill="#F28C28" stroke="#3B2A1A" stroke-width="4"/><path d="M10 52 Q50 30 90 52" fill="none" stroke="#FFF3D6" stroke-width="6"/>',
  apple:
    '<circle cx="50" cy="56" r="38" fill="#D93B3B" stroke="#3B2A1A" stroke-width="4"/><path d="M50 18 V30" stroke="#3B2A1A" stroke-width="5"/><path d="M52 22 Q66 8 78 16 Q66 28 52 22Z" fill="#5DBB4C" stroke="#3B2A1A" stroke-width="2"/>',
};
const thingSvg = (id) =>
  `<svg width="${THINGS[id].size}" height="${THINGS[id].size}" viewBox="0 0 100 100" aria-hidden="true">${THING_SVG[id]}</svg>`;

const TICK = tick('#fff', 96);
const CAR =
  '<svg viewBox="0 0 110 64" aria-hidden="true"><rect x="8" y="18" width="94" height="28" rx="10" fill="#E5534B" stroke="#3B2A1A" stroke-width="4"/><path d="M28 18 L38 4 H70 L82 18 Z" fill="#9FD8FF" stroke="#3B2A1A" stroke-width="4" stroke-linejoin="round"/><circle cx="30" cy="50" r="11" fill="#3B2A1A"/><circle cx="80" cy="50" r="11" fill="#3B2A1A"/><circle cx="30" cy="50" r="4" fill="#ddd"/><circle cx="80" cy="50" r="4" fill="#ddd"/></svg>';

const CSS = `
.wb-stage{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;overflow:hidden;background:#2E4057;font-family:Fredoka,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.wb-stage .abs{position:absolute}
.wb-stage .scene{position:absolute;inset:0;display:none}
.wb-stage .scene.on{display:block}
.wb-stage .wall{left:0;top:0;width:${W}px;height:250px;background-color:#2E4057;background-image:radial-gradient(circle,#3B516B 5px,transparent 6px);background-size:48px 48px;background-position:24px 24px}
.wb-stage .bench{left:0;top:250px;width:${W}px;height:470px;background:#EAC98F;box-shadow:inset 0 8px 0 #F6DDB0}
.wb-stage .support{background:#7A4A26;border:4px solid ${INK};border-radius:10px;box-sizing:border-box;box-shadow:inset 0 -10px 0 #5E3719}
.wb-stage .board::after{content:'';position:absolute;left:-6px;right:-6px;top:-20px;bottom:-20px}
.wb-stage .board{position:absolute;height:34px;border:4px solid ${INK};border-radius:7px;box-sizing:border-box;transition:left .7s ease,top .7s ease,transform .5s ease;z-index:3}
.wb-stage .board.long{height:40px;background-color:#B7793F;z-index:1}
.wb-stage .car{width:110px;height:64px;z-index:4;transition:left 1.6s ease-in-out}
.wb-stage .lid{left:440px;top:330px;width:400px;height:210px;border-radius:26px;background:#F7F2E6;border:5px solid ${INK};box-sizing:border-box;box-shadow:0 8px 0 #B99B6B}
.wb-stage .hole{left:575px;top:370px;width:130px;height:130px;z-index:2}
.wb-stage .blk{position:absolute;width:120px;height:120px;z-index:3;transition:left .7s ease,top .7s ease,transform .5s ease,filter .5s}
.wb-stage .blk.in{transform:scale(.9);filter:brightness(.55)}
.wb-stage .cube{position:absolute;width:${UNIT - 8}px;height:${UNIT - 8}px;border:4px solid ${INK};border-radius:10px;box-sizing:border-box;box-shadow:inset 0 -8px 0 rgba(0,0,0,.18);transition:left .45s ease,top .45s ease,transform .3s;z-index:3}
.wb-stage .rack{background:#6B4426;border-radius:20px;box-shadow:0 6px 0 #4A2D18}
.wb-stage .mu{position:absolute;width:${UNIT - 4}px;height:${UNIT - 4}px;border-radius:12px;background:#3E2412;box-shadow:inset 0 4px 0 #2A170A;color:#C9A27A;font:700 28px/1 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;z-index:1;pointer-events:none}
.wb-stage .pick{cursor:pointer}
.wb-stage .drag{transition:none!important;z-index:9!important}
.wb-stage .glow{filter:drop-shadow(0 0 8px rgba(255,222,80,1)) drop-shadow(0 0 6px rgba(255,222,80,1))}
.wb-stage .cnt{animation:wb-blink .5s}
@keyframes wb-blink{50%{transform:scale(1.2)}}
.wb-stage .wobble{animation:wb-wobble .5s ease-in-out 2}
@keyframes wb-wobble{25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}}
.wb-stage .mk{position:absolute;pointer-events:none}
.wb-stage .num{width:44px;height:44px;border-radius:50%;background:#fff;border:3px solid ${INK};box-sizing:border-box;font-size:26px;font-weight:600;color:${INK};display:flex;align-items:center;justify-content:center;z-index:6}
.wb-stage button{font-family:inherit;cursor:pointer;border:0}
.wb-stage .ui{position:absolute;display:none;gap:16px;z-index:8}
.wb-stage .ui.on{display:flex}
.wb-stage .tile{width:100px;height:136px;border-radius:22px;background:#fff;color:${INK};border:5px solid ${INK};box-shadow:0 8px 0 #1C1208;padding:8px 0 0}
.wb-stage .tile b{display:block;font-size:56px;line-height:1;font-weight:700}
.wb-stage .tile i{display:block;width:64px;margin:8px auto 0;line-height:0}
.wb-stage .tile i span{display:inline-block;width:12px;height:12px;margin:2px;border-radius:50%;background:#5A3A20}
.wb-stage .tile:active{transform:translateY(6px);box-shadow:0 2px 0 #1C1208}
.wb-stage .ui.on button{animation:wb-pop .35s ease-out}
@keyframes wb-pop{0%{transform:scale(.6)}70%{transform:scale(1.08)}100%{transform:scale(1)}}
.wb-stage .nudge{animation:wb-nudge 1.1s ease-in-out infinite!important}
@keyframes wb-nudge{50%{transform:scale(1.08)}}
.wb-stage .card{left:40px;top:40px;width:100px;height:136px;border-radius:22px;background:#fff;color:${INK};border:5px solid ${INK};box-shadow:0 8px 0 #1C1208;text-align:center;padding-top:8px;box-sizing:border-box;z-index:8;display:none}
.wb-stage .card.on{display:block;animation:wb-pop .35s ease-out}
.wb-stage .card b{display:block;font-size:56px;line-height:1;font-weight:700}
.wb-stage .card i{display:block;width:64px;margin:8px auto 0;line-height:0}
.wb-stage .card i span{display:inline-block;width:12px;height:12px;margin:2px;border-radius:50%;background:#5A3A20}
.wb-stage .ring{border:7px solid #FF2020;border-radius:34px;box-sizing:border-box;box-shadow:0 0 0 4px rgba(255,255,255,.85);z-index:9;pointer-events:none;opacity:0;transition:opacity .25s}
.wb-stage.talking .ring{opacity:1;animation:wb-circle .5s ease-in-out infinite}
@keyframes wb-circle{50%{opacity:.05;transform:scale(1.06)}}
.wb-stage .laser{width:16px;height:16px;border-radius:50%;background:#FF2020;box-shadow:0 0 0 8px rgba(255,40,40,.3);z-index:10;transition:left .7s ease,top .7s ease,opacity .3s;opacity:0;pointer-events:none}
.wb-stage .tap-hint{left:610px;top:200px;width:60px;height:60px;border-radius:50%;background:rgba(255,255,255,.9);z-index:11;pointer-events:none;display:none}
.wb-stage .tap-hint.on{display:block;animation:wb-tap 1.2s infinite}
.wb-stage .tap-hint::after{content:"";position:absolute;inset:-18px;border-radius:50%;border:5px solid rgba(255,255,255,.9);animation:wb-ring 1.2s infinite}
@keyframes wb-tap{0%,100%{transform:scale(1)}40%{transform:scale(.8)}}
@keyframes wb-ring{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.5);opacity:0}}
.wb-stage .yes-mark{left:565px;top:90px;width:150px;height:150px;border-radius:50%;background:#2E9B47;display:flex;align-items:center;justify-content:center;z-index:12;opacity:0;transform:scale(.5);transition:opacity .15s,transform .15s;pointer-events:none}
.wb-stage .yes-mark.on{opacity:1;transform:scale(1)}
.wb-stage .caption{left:0;right:0;top:668px;text-align:center;z-index:10;pointer-events:none}
.wb-stage .caption span{display:inline-block;padding:6px 18px;border-radius:999px;background:rgba(255,255,255,.92);font-size:22px;color:${INK}}
.wb-stage .caption span:empty{display:none}
.wb-stage .beam{left:${640 - 290}px;top:352px;width:580px;height:18px;border-radius:9px;background:#B7793F;border:4px solid ${INK};box-sizing:border-box;transform-origin:50% 50%;transition:transform 1s ease;z-index:4}
.wb-stage .post{left:626px;top:360px;width:28px;height:290px;background:#7A4A26;border:4px solid ${INK};box-sizing:border-box;border-radius:6px;z-index:2}
.wb-stage .foot{left:520px;top:636px;width:240px;height:30px;background:#7A4A26;border:4px solid ${INK};box-sizing:border-box;border-radius:12px;z-index:2}
.wb-stage .pivot{left:626px;top:347px;width:28px;height:28px;border-radius:50%;background:#F2C230;border:4px solid ${INK};box-sizing:border-box;z-index:5}
.wb-stage .pan{position:absolute;width:240px;height:240px;transition:left 1s ease,top 1s ease;z-index:3}
.wb-stage .pan .dish{position:absolute;left:0;bottom:0;width:240px;height:30px;border-radius:0 0 120px 120px;background:#C9CED6;border:4px solid ${INK};box-sizing:border-box}
.wb-stage .pan .load{position:absolute;left:10px;right:10px;bottom:26px;display:flex;flex-wrap:wrap-reverse;justify-content:center;align-items:flex-end;gap:2px}
.wb-stage .pan svg.str{position:absolute;left:0;top:0;width:240px;height:220px;pointer-events:none}
.wb-stage .prop{background:#7A4A26;border:4px solid ${INK};box-sizing:border-box;border-radius:8px;width:90px;height:60px;transition:left .8s ease,opacity .8s;z-index:2}
.wb-stage .sb{width:42px;height:42px;border:3px solid ${INK};border-radius:7px;box-sizing:border-box;background:#3FA34D;box-shadow:inset 0 -5px 0 rgba(0,0,0,.18)}
.wb-stage .rb{width:130px;height:130px;border-radius:50%;background:#fff;border:5px solid ${INK};display:flex;align-items:center;justify-content:center;box-shadow:0 8px 0 #1C1208}
.wb-stage .rb svg{width:72px;height:72px}
${buttonCss('wb-stage')}
.wb-stage .ui.on .pulse{animation:wb-pop .35s ease-out,wb-pulse 1.4s .35s infinite}
@keyframes wb-pulse{50%{box-shadow:0 0 0 10px rgba(255,216,77,.8)}}
.wb-stage .row{position:absolute;height:44px;border:4px dashed #8A6A48;border-radius:8px;box-sizing:border-box;z-index:1}
.wb-stage .row b{position:absolute;left:-46px;top:2px;width:34px;height:34px;border-radius:50%;background:#3E2412;color:#C9A27A;font:700 20px/34px system-ui,sans-serif;text-align:center}
.wb-stage .board.sel{filter:drop-shadow(0 0 5px #fff) drop-shadow(0 0 4px #fff)}
.wb-stage .ball{width:36px;height:36px;border-radius:50%;background:#E5534B;border:4px solid ${INK};box-sizing:border-box;z-index:6;transition:left .5s linear,top .35s ease-in}
.wb-stage .vessel{position:absolute;border:5px solid ${INK};border-top:none;border-radius:0 0 18px 18px;box-sizing:content-box;background:rgba(255,255,255,.55);overflow:hidden;transform-origin:50% 0;transition:left .8s ease,top .8s ease,transform .7s ease;z-index:3}
.wb-stage .vessel .water{position:absolute;left:0;right:0;bottom:0;background:#4FA8E8;transition:height 1.2s ease}
.wb-stage .vessel .rim{position:absolute;left:0;right:0;top:0;height:8px}
.wb-stage .jar{background:rgba(230,244,255,.8);z-index:2}
.wb-stage .puddle{height:18px;border-radius:50%;background:#4FA8E8;opacity:.85;transition:width 1s ease,left 1s ease;z-index:1}
.wb-stage .stream{width:14px;background:#4FA8E8;border-radius:7px;z-index:2;transition:height .3s}
.wb-stage .hop{animation:wb-hop .5s ease-in-out 2}
@keyframes wb-hop{50%{transform:translateY(-30px)}}
@media (prefers-reduced-motion:reduce){.wb-stage *{transition:none!important;animation:none!important}}
`;

const pick = (list, random) => (Array.isArray(list) ? list[Math.floor(random() * list.length)] : list);
const px = (el, x, y) => {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
};

// The game decides what is asked: tasks, onAnswer and signal as in
// src/practice/kit.js (createStage).
export async function playWorkbench({
  root,
  lang = SOURCE,
  mute = false,
  fast = false,
  progress = {},
  random = Math.random,
  tasks = null,
  onAnswer = () => {},
  silentRight = false,
  hints = false,
  signal = null,
}) {
  const L = LINES[lang] ?? LINES[SOURCE];
  const k = fast ? 0.1 : 1;
  // Once stopped, every wait stays open, so a question that was running when the child left goes no further.
  let stopped = false;
  const hang = () => new Promise(() => {});
  const sleep = (ms) => (stopped ? hang() : new Promise((r) => setTimeout(r, ms * k)));
  const voice = new GameVoice({ mute, tempo: fast ? 0.03 : 1, language: lang });

  const S = document.createElement('div');
  S.className = 'wb-stage';
  S.innerHTML = `<style>${CSS}</style>
    <div class="abs wall"></div>
    <div class="abs bench"></div>
    <div class="scene" data-scene="reach"></div>
    <div class="scene" data-scene="fit"></div>
    <div class="scene" data-scene="measure"></div>
    <div class="scene" data-scene="weigh"></div>
    <div class="scene" data-scene="order"></div>
    <div class="scene" data-scene="pour"></div>
    <div class="scene" data-scene="compose"></div>
    <div class="abs laser"></div>
    <div class="ui nums" style="top:60px"></div>
    <div class="ui done" style="left:1110px;top:60px"><button class="rb ok pulse" data-a="done" aria-label="done">${tick()}</button></div>
    <div class="abs yes-mark" aria-hidden="true">${TICK}</div>
    <div class="abs tap-hint" aria-hidden="true"></div>
    <div class="abs card" aria-hidden="true"></div>
    <div class="abs caption"><span></span></div>`;
  root.appendChild(S);
  const $ = (sel) => S.querySelector(sel);
  const caption = $('.caption span');
  let scale = 1;
  const fit = () => {
    const w = root.clientWidth || innerWidth,
      h = root.clientHeight || innerHeight;
    scale = Math.min(w / W, h / H);
    S.style.transform = `translate(${(w - W * scale) / 2}px, ${(h - H * scale) / 2}px) scale(${scale})`;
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

  // One scene per question: drawn fresh each time, so every question starts calm and clear.
  let scene = null;
  const open = (id, html) => {
    S.querySelectorAll('.scene').forEach((s) => {
      s.classList.toggle('on', s.dataset.scene === id);
      s.innerHTML = '';
    });
    scene = $(`[data-scene="${id}"]`);
    scene.innerHTML = html;
    return scene;
  };
  const add = (cls, x, y, html = '', style = '') => {
    const d = document.createElement('div');
    d.className = cls;
    d.style.cssText = `left:${x}px;top:${y}px;${style}`;
    d.innerHTML = html;
    scene.appendChild(d);
    return d;
  };
  const mark = (cls, x, y, text) => {
    const d = document.createElement('div');
    d.className = `mk ${cls}`;
    px(d, x, y);
    if (text != null) d.textContent = text;
    S.appendChild(d);
    return d;
  };
  const clearMarks = () => {
    S.querySelectorAll('.mk').forEach((e) => e.remove());
    S.querySelectorAll('.glow,.cnt').forEach((e) => e.classList.remove('glow', 'cnt'));
    ring();
  };

  // A red circle shows the place a question is about (the gap, the hole, the board); the red laser dot points at
  // single things.
  const ring = (r) => {
    S.querySelectorAll('.ring').forEach((e) => e.remove());
    if (!r) return;
    const d = document.createElement('div');
    d.className = 'abs ring';
    Object.assign(d.style, {
      left: `${r.x - 16}px`,
      top: `${r.y - 16}px`,
      width: `${r.w + 32}px`,
      height: `${r.h + 32}px`,
    });
    S.appendChild(d);
  };
  const laser = $('.laser');
  const laserAt = (x, y) => {
    if (x == null) {
      laser.style.opacity = 0;
      return;
    }
    px(laser, x - 8, y - 8);
    laser.style.opacity = 1;
  };
  const laserOn = (el) => {
    const r = box(el);
    laserAt(r.x + r.w / 2, r.y + r.h / 2);
  };
  // Where an element lies on the stage, also when it sits inside another one (a block in a pan).
  const rel = (el) => boxOnStage(root, W, H, scale, el);
  const box = (el) => ({
    x: parseFloat(el.style.left),
    y: parseFloat(el.style.top),
    w: el.offsetWidth || parseFloat(el.style.width) || 0,
    h: el.offsetHeight || parseFloat(el.style.height) || 0,
  });

  // The child's number card stays in the sky while the stage counts, so answer and result stand side by side.
  const card = $('.card');
  const dots = (n) => '<span></span>'.repeat(n);
  const showCard = (n) => {
    card.innerHTML = `<b>${n}</b><i>${dots(n)}</i>`;
    card.classList.add('on');
  };
  const hideCard = () => card.classList.remove('on');
  const nums = $('.nums');
  const cards = (most) => {
    nums.innerHTML = Array.from({ length: most }, (_, i) => i + 1)
      .map((n) => `<button class="tile" data-a="${n}" aria-label="${n}"><b>${n}</b><i>${dots(n)}</i></button>`)
      .join('');
    nums.style.left = `${Math.round((W - (most * 116 - 16)) / 2)}px`;
  };

  // Touch. A thing to choose (a board, a block) has data-pick: a tap chooses it, and so does dragging it to the
  // place the question is about (target), which pulls it in from a generous distance.
  const pt = (e) => toStage(root, W, H, scale, e.clientX, e.clientY);
  let asking = null,
    resolver = null,
    counting = null,
    target = null,
    dragEl = null,
    start = null,
    grab = null,
    moved = false;
  // Moving things (the boards of the staircase): drag one to a place, or tap it and then the place. The places
  // (mover.slots) pull from close by; mover.place(el, i) puts it there.
  let mover = null,
    sel = null;
  // With several places, each pulls only from close by (NEAR, src/core/targets.js), so a board let go on the way
  // to one place never lands in another.
  const slotAt = (p, m) => targetAt(mover?.slots ?? [], p, m);
  const unselect = () => {
    sel?.classList.remove('sel');
    sel = null;
  };
  S.addEventListener('pointerdown', (e) => {
    if (counting) {
      counting();
      return;
    }
    if (mover) {
      const m = e.target.closest('[data-move]');
      if (m) {
        e.preventDefault();
        dragEl = m;
        start = pt(e);
        moved = false;
        const b = box(m);
        grab = { x: start.x - b.x, y: start.y - b.y, home: [b.x, b.y] };
        try {
          S.setPointerCapture(e.pointerId);
        } catch {
          /* not every browser */
        }
      } else if (sel && !e.target.closest('button')) {
        const i = slotAt(pt(e), 40);
        if (i !== null) {
          const el = sel;
          unselect();
          mover.place(el, i);
        }
      }
      return;
    }
    const t = e.target.closest('[data-pick]');
    if (asking !== 'pick' || !t) return;
    e.preventDefault();
    dragEl = t;
    start = pt(e);
    moved = false;
    const b = box(t);
    grab = { x: start.x - b.x, y: start.y - b.y, home: [b.x, b.y] };
    try {
      S.setPointerCapture(e.pointerId);
    } catch {
      /* not every browser */
    }
  });
  S.addEventListener('pointermove', (e) => {
    if (!dragEl) return;
    const p = pt(e);
    if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 8) {
      moved = true;
      dragEl.classList.add('drag');
    }
    // Without a place to drag it to (the pans of the scale), a thing is only tapped.
    if (moved && (target || mover)) px(dragEl, p.x - grab.x, p.y - grab.y);
  });
  const endDrag = (e) => {
    if (!dragEl) return;
    const el = dragEl;
    dragEl = null;
    el.classList.remove('drag');
    if (el.dataset.move !== undefined) {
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
    if (!moved || !target) {
      answer(el.dataset.pick);
      return;
    }
    const p = pt(e),
      r = target;
    const near =
      r && Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h)) <= MAGNET;
    if (near) answer(el.dataset.pick);
    else px(el, ...grab.home);
  };
  S.addEventListener('pointerup', endDrag);
  S.addEventListener('pointercancel', endDrag);
  nums.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) answer(b.dataset.a);
  });
  $('.done').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) answer(b.dataset.a);
  });

  // A question's answer: the time until it comes is measured, and when the child takes about twice its usual
  // time the answer buttons (or the things to choose) pulse softly, without a word.
  // `lastMs`: how long the child took for the last answer, from the moment it could answer (the game's answer clock).
  let askedAt = 0,
    nudge = null,
    lastMs = null;
  const wait = (kind) => {
    if (stopped) return hang();
    asking = kind;
    nums.classList.toggle('on', kind === 'num');
    $('.done').classList.toggle('on', kind === 'done');
    askedAt = performance.now();
    const after = kind === 'done' ? null : nudgeAfter(progress);
    if (after != null)
      nudge = setTimeout(
        () =>
          S.querySelectorAll(kind === 'num' ? '.ui.on button' : '[data-pick]').forEach((b) => b.classList.add('nudge')),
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
    nums.classList.remove('on');
    $('.done').classList.remove('on');
    r(/^\d+$/.test(v) ? Number(v) : v);
  }

  // Counting: the child sets the pace with a tap anywhere; the stage counts on alone after a while.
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

  const results = [];
  let misses = 0;
  // The cookie tray's rule for right answers: in the first two runs a right answer is played out and its result
  // said (once the skill is secure, only a tick and the result); from the third run a right answer gets only the
  // short green tick. An answer that does not fit is always played out, compared, and its result said.
  // At the question gate (silentRight) a right answer is always only the tick: the opening door says it.
  const quiet = (fits) => fits && (silentRight || !checksRight(progress));
  const quick = (skill, fits) => fits && (quiet(fits) || secure(progress, skill));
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
  // Whether this question needed the hint before its second try (`again`, as in practice/kit.js).
  let hinted = false;
  // The time to the first answer, kept over the hint.
  let firstMs = null;
  const answered = (skill, fits) => {
    if (stopped) return;
    results.push({ skill, fits });
    if (!fits) misses++;
    progress = record(progress, skill, fits && !hinted);
    // `answerMs`: the time to the first answer of this question (before the hint, where there was one).
    onAnswer({ skill, fits, hinted, task, ms: Math.round(performance.now() - taskAt), answerMs: firstMs ?? lastMs });
    hinted = false;
    firstMs = null;
  };
  // At the question gate (`hints`) a first answer that does not fit gets a hint and one more try: the world
  // plays the first answer out where that shows what is wrong, else the question is said again.
  const again = async (first, right, hint, kind) => {
    if (right(first) || !hints || stopped) return first;
    hinted = true;
    firstMs = lastMs;
    await hint();
    return wait(kind);
  };

  // The board that lies over the gap after the reach question: the measure question uses it when it can.
  let bridge = null;
  // A run never asks the same question twice: a task of the step that this run has not asked yet (freshTask).
  const seen = new Set();
  const fresh = (step, make) => freshTask(seen, step, progress, make);
  const ask = {
    // Reach: a gap between two blocks, a toy car on the left one, and two or three boards on the bench. The board
    // the child chooses is laid over the gap: a short one tips into it, a long one lies on both blocks and the car
    // drives across.
    async reach() {
      const task = fresh('reach', (s) => reachTask(s, random));
      const span = task.gap * UNIT,
        side = 240,
        left = Math.round((W - (2 * side + span)) / 2),
        top = 320;
      open('reach', '');
      add('abs support', left, top, '', `width:${side}px;height:140px`);
      add('abs support', left + side + span, top, '', `width:${side}px;height:140px`);
      const car = add('abs car', left + 40, top - 62, CAR);
      const colours = Object.keys(BOARD_COLOURS);
      const boards = task.boards.map((len, i) => {
        const x = task.flush ? 250 : 250 + Math.floor(random() * 4) * 60,
          y = 500 + i * 76;
        const b = add('board', x, y, '', `width:${len * UNIT}px;background-color:${BOARD_COLOURS[colours[i]]}`);
        b.dataset.pick = String(i);
        b.dataset.home = `${x},${y}`;
        return b;
      });
      const gapBox = { x: left + side, y: top - 40, w: span, h: 190 };
      target = gapBox;
      ring(gapBox);
      await say(pick(L.reach, random));
      ring(gapBox);
      const a = await wait('pick');
      ring();
      target = null;
      const fits = a === task.right;
      const lay = async (b, len) => {
        px(b, left + side + span / 2 - (len * UNIT) / 2, top - 34);
        await sleep(800);
        if (len <= task.gap) {
          // Too short: it has nothing to lie on at one end and tips into the gap.
          b.classList.add('glow');
          b.style.top = `${top + 106}px`;
          b.style.transform = 'rotate(9deg)';
          await sleep(1100);
          b.classList.remove('glow');
          b.style.transform = '';
          px(b, ...b.dataset.home.split(',').map(Number));
          await sleep(800);
          return false;
        }
        return true;
      };
      const drive = async () => {
        car.style.left = `${left + side + span + 60}px`;
        await sleep(1700);
      };
      const len = task.boards[task.right],
        el = boards[task.right];
      const onGap = () => {
        bridge = {
          el,
          len,
          x: left + side + span / 2 - (len * UNIT) / 2,
          y: top - 34,
          others: [...boards.filter((b) => b !== el), car],
        };
      };
      if (quick('reach', fits)) {
        px(boards[a], left + side + span / 2 - (task.boards[a] * UNIT) / 2, top - 34);
        await yesMark();
      } else {
        await lay(boards[a], task.boards[a]);
        if (!fits) {
          const right = boards[task.right];
          laserOn(right);
          await sleep(700);
          laserAt(null);
          await lay(right, task.boards[task.right]);
        }
        await drive();
      }
      // A right board chosen with only the tick lies over the gap too.
      onGap();
      await result(fits, L.reachResult(L.colour[colours[task.right]]));
      answered('reach', fits);
      clearMarks();
    },

    // Fit: a lid with a hole and three blocks below it. The block the child chooses is put on the hole: the wrong
    // one stays on the rim, wobbles and slides back; the right one sinks in.
    async fit() {
      const task = fresh('fit', (s) => fitTask(s, random));
      open(
        'fit',
        `<div class="abs lid"></div><div class="abs hole">${shapeSvg(task.hole, INK, 130, task.turned)}</div>`,
      );
      const holeAt = [580, 375];
      const blocks = task.blocks.map((shape, i) => {
        const x = 330 + i * 250,
          y = 555;
        const b = add('blk', x, y, shapeSvg(shape, SHAPE_FILL[shape], 120));
        b.dataset.pick = String(i);
        b.dataset.home = `${x},${y}`;
        return b;
      });
      const holeBox = { x: 560, y: 355, w: 160, h: 160 };
      target = holeBox;
      ring(holeBox);
      await say(pick(L.fit, random));
      ring(holeBox);
      const a = await wait('pick');
      ring();
      target = null;
      const fits = a === task.right;
      const sink = async (b) => {
        px(b, ...holeAt);
        await sleep(750);
        if (task.turned) {
          b.firstElementChild.querySelector('g').setAttribute('transform', `rotate(${task.turned} 50 50)`);
          await sleep(400);
        }
        b.classList.add('in');
        await sleep(600);
      };
      if (quick('fit', fits)) {
        await sink(blocks[a]);
        await yesMark();
      } else if (fits) await sink(blocks[a]);
      else {
        const b = blocks[a];
        px(b, ...holeAt);
        await sleep(750);
        // It lies on the rim: it does not go in.
        b.classList.add('wobble', 'glow');
        await sleep(1100);
        b.classList.remove('wobble', 'glow');
        px(b, ...b.dataset.home.split(',').map(Number));
        await sleep(800);
        laserOn(blocks[task.right]);
        await sleep(700);
        laserAt(null);
        await sink(blocks[task.right]);
      }
      await result(fits, L.fitResult(L.shape[task.hole]));
      answered('fit', fits);
      clearMarks();
    },

    // Measure: a board on the bench and blocks in a rack of five a row. How many blocks long is the board? The
    // stage lays as many blocks along the board as the child said: too few leaves the end of the board bare, too
    // many and the blocks past its end glow and go back. Then the blocks on the board are counted.
    async measure() {
      // The board over the gap stays when its length is one of the child's level: only the other boards and the
      // car go, and the rack comes. Otherwise the bench is cleared and a new board comes.
      const could = scene?.dataset.scene === 'reach' && bridge && fitsLength(progress, bridge.len);
      const task = fresh('measure', (s) => measureTask(s, random, could ? bridge.len : null));
      // The run asked that length already: another board comes.
      const keep = could && task.length === bridge.len;
      let board, bx, by;
      if (keep) {
        bridge.others.forEach((e) => e.remove());
        board = bridge.el;
        bx = bridge.x;
        by = bridge.y;
        await sleep(300);
      } else {
        bx = Math.round((W - Math.max(task.length, 5) * UNIT) / 2);
        by = 420;
        open('measure', '');
        board = add('board long', bx, by, '', `width:${task.length * UNIT}px`);
      }
      bridge = null;
      const rows = task.rack / 5,
        rx = Math.round((W - 5 * UNIT - 24) / 2),
        rh = rows * UNIT + 24,
        ry = keep ? Math.min(550, 704 - rh) : 500;
      add('abs rack', rx, ry, '', `width:${5 * UNIT + 24}px;height:${rh}px`);
      const rackAt = (i) => [rx + 12 + (i % 5) * UNIT + 2, ry + 12 + Math.floor(i / 5) * UNIT + 2];
      for (let i = 0; i < task.rack; i++) add('mu', ...rackAt(i), String(i + 1));
      const cubes = Array.from({ length: task.rack }, (_, i) => {
        const colour = task.colours ? BLOCK_COLOURS[Math.floor(random() * BLOCK_COLOURS.length)] : BLOCK_COLOURS[0];
        const c = add('cube', rackAt(i)[0] + 2, rackAt(i)[1] + 2, '', `background:${colour}`);
        c.dataset.home = `${rackAt(i)[0] + 2},${rackAt(i)[1] + 2}`;
        return c;
      });
      const onBoard = [];
      const lay = async () => {
        const c = cubes[cubes.length - 1 - onBoard.length];
        px(c, bx + onBoard.length * UNIT + 4, by - UNIT + 4);
        onBoard.push(c);
        await sleep(450);
      };
      const back = async () => {
        const c = onBoard.pop();
        px(c, ...c.dataset.home.split(',').map(Number));
        await sleep(300);
      };
      const boardBox = { x: bx, y: by - 10, w: task.length * UNIT, h: 54 };
      cards(task.cards);
      ring(boardBox);
      await say(pick(L.measure, random));
      ring(boardBox);
      const a = await wait('num');
      ring();
      const fits = a === task.length;
      if (quick('measure', fits)) {
        await yesMark();
        if (!quiet(fits)) while (onBoard.length < task.length) await lay();
      } else {
        showCard(a);
        for (let i = 0; i < a && i < task.rack; i++) await lay();
        await sleep(500);
        if (a < task.length) {
          // The end of the board stays bare.
          board.classList.add('glow');
          await sleep(1000);
          board.classList.remove('glow');
          while (onBoard.length < task.length) await lay();
        } else if (a > task.length) {
          const over = onBoard.slice(task.length);
          over.forEach((c) => c.classList.add('glow'));
          await sleep(1000);
          over.forEach((c) => c.classList.remove('glow'));
          while (onBoard.length > task.length) await back();
        }
        await sleep(300);
        await count(onBoard);
      }
      await result(fits, L.measureResult(task.length));
      hideCard();
      answered('measure', fits);
      clearMarks();
    },
  };

  // Weigh: a scale on a post, two pans hanging from its beam, two blocks under the pans holding it level.
  ask.weigh = async () => {
    const task = fresh('weigh', (s) => weighTask(s, random));
    open(
      'weigh',
      '<div class="abs foot"></div><div class="abs post"></div><div class="abs beam"></div><div class="abs pivot"></div>',
    );
    const beam = scene.querySelector('.beam'),
      ARM = 270,
      PY = 361;
    const strings =
      '<svg class="str" viewBox="0 0 240 220" aria-hidden="true"><path d="M120 6 L8 214 M120 6 L232 214" stroke="#3B2A1A" stroke-width="3" fill="none"/><circle cx="120" cy="6" r="6" fill="#3B2A1A"/></svg>';
    const pan = (side) => {
      const p = add('pan', 0, 0, `${strings}<div class="dish"></div><div class="load"></div>`);
      p.dataset.side = side;
      return p;
    };
    const pans = { left: pan('left'), right: pan('right') };
    // Where the pans hang at an angle of the beam (degrees, plus: the right side down).
    const hang = (deg) => {
      const a = (deg * Math.PI) / 180,
        dx = ARM * Math.cos(a),
        dy = ARM * Math.sin(a);
      px(pans.left, 640 - dx - 120, PY - dy - 6);
      px(pans.right, 640 + dx - 120, PY + dy - 6);
      beam.style.transform = `rotate(${deg}deg)`;
    };
    hang(0);
    const props = ['left', 'right'].map((side) =>
      add('abs prop', side === 'left' ? 640 - ARM - 45 : 640 + ARM - 45, PY + 236),
    );
    const release = async (state) => {
      props.forEach((p, i) => {
        p.style.left = `${parseFloat(p.style.left) + (i ? 160 : -160)}px`;
        p.style.opacity = 0;
      });
      await sleep(500);
      hang(state === 'left' ? -11 : state === 'right' ? 11 : 0);
      await sleep(1100);
    };
    const load = (side) => pans[side].querySelector('.load');
    if (task.kind === 'pick') {
      for (const side of ['left', 'right']) {
        load(side).innerHTML = thingSvg(task[side]);
        pans[side].dataset.pick = side;
      }
      target = null;
      const both = { x: 640 - ARM - 130, y: PY + 20, w: 2 * ARM + 260, h: 250 };
      ring(both);
      const line = pick(L.weigh, random);
      await say(line);
      ring(both);
      // The hint: only the scale itself could show which side is heavier, and that is the answer; so the
      // question is said once more, and the two things light up in turn.
      const a = await again(
        await wait('pick'),
        (v) => v === task.down,
        async () => {
          await say(line);
          for (const p of Object.values(pans)) {
            p.classList.add('glow');
            await sleep(600);
            p.classList.remove('glow');
          }
        },
        'pick',
      );
      ring();
      const fits = a === task.down;
      if (quick('weigh', fits)) {
        await release(task.down);
        await yesMark();
      } else {
        pans[a].classList.add('glow');
        await sleep(500);
        await release(task.down);
        await sleep(600);
        pans[a].classList.remove('glow');
      }
      await result(fits, L.weighResult(L.thing[task[task.down]]));
      answered('weigh', fits);
      clearMarks();
      return;
    }
    // How many blocks balance the left pan? A rack of ten (5x2) holds the blocks for the right pan.
    const n = task.n,
      block = () => '<div class="sb"></div>';
    load('left').innerHTML = block().repeat(n);
    const rx = 960,
      ry = 560,
      cell = 56;
    add('abs rack', rx, ry, '', `width:${5 * cell + 16}px;height:${2 * cell + 16}px`);
    const spot = (i) => [rx + 8 + (i % 5) * cell, ry + 8 + Math.floor(i / 5) * cell];
    for (let i = 0; i < 10; i++)
      add('mu', ...spot(i), String(i + 1), `width:${cell - 4}px;height:${cell - 4}px;font-size:20px`);
    const spare = Array.from({ length: 10 }, (_, i) => add('abs sb', spot(i)[0] + 5, spot(i)[1] + 5, '', 'z-index:3'));
    const right = [];
    const put = async () => {
      const b = spare.pop();
      b.remove();
      load('right').insertAdjacentHTML('beforeend', block());
      right.push(b);
      await sleep(350);
    };
    const takeBack = async () => {
      load('right').lastElementChild?.remove();
      const b = right.pop();
      const i = spare.length;
      px(b, spot(i)[0] + 5, spot(i)[1] + 5);
      scene.appendChild(b);
      spare.push(b);
      await sleep(300);
    };
    cards(task.cards);
    const rightBox = { x: 640 + ARM - 130, y: PY + 20, w: 260, h: 250 };
    ring(rightBox);
    await say(pick(L.balance, random));
    ring(rightBox);
    const a = await wait('num');
    ring();
    const fits = a === n;
    if (quick('weigh', fits)) {
      for (let i = 0; i < a; i++) await put();
      await release('level');
      await yesMark();
    } else {
      showCard(a);
      for (let i = 0; i < a; i++) await put();
      await release(tilt(n, a));
      await sleep(600);
      await count([...load('left').children]);
      await sleep(300);
      await count([...load('right').children]);
      while (right.length < n) await put();
      while (right.length > n) await takeBack();
      hang(0);
      await sleep(1100);
    }
    await result(fits, L.balanceResult(n, n));
    hideCard();
    answered('weigh', fits);
    clearMarks();
  };

  // Order: a shelf of numbered rows, the boards lying beside it. The child lays them as a staircase and taps the
  // tick; then a ball rolls down from the top board. It lands on each step only where the board below sticks
  // out further; where it does not, the ball falls to the bench. Then the stage lays the staircase and the ball
  // rolls again.
  ask.order = async () => {
    const task = fresh('order', (s) => orderTask(s, random)),
      n = task.lengths.length;
    open('order', '');
    const LEFT = 250,
      BOTTOM = 590,
      STEP = 78;
    const rowAt = (i) => ({ x: LEFT, y: BOTTOM - i * STEP, w: 400, h: 44 });
    const slots = task.lengths.map((_, i) => rowAt(i));
    slots.forEach((r, i) => add('row', r.x, r.y, `<b>${i + 1}</b>`, `width:${r.w}px`));
    const colours = ['#E5534B', '#3D7FD9', '#F2C230', '#3FA34D'];
    const boards = task.lying.map((len, i) => {
      const home = [760 + (i % 2) * 40, 310 + i * 90];
      const b = add('board', ...home, '', `width:${len}px;background-color:${colours[i]}`);
      b.dataset.move = '';
      b.dataset.len = String(len);
      b.dataset.home = home.join(',');
      return b;
    });
    const rows = Array(n).fill(null);
    const lay = (b, i) => {
      const r = rowAt(i);
      px(b, r.x + 2, r.y + 4);
    };
    const place = (b, i) => {
      const from = rows.indexOf(b);
      if (from >= 0) rows[from] = null;
      const there = rows[i];
      if (there) {
        if (from >= 0) {
          rows[from] = there;
          lay(there, from);
        } else px(there, ...there.dataset.home.split(',').map(Number));
      }
      rows[i] = b;
      lay(b, i);
      $('.done').classList.toggle('on', asking === 'done' && rows.every(Boolean));
    };
    const ball = add('abs ball', LEFT + 6, rowAt(n - 1).y - 36);
    const shelf = { x: LEFT - 60, y: rowAt(n - 1).y - 50, w: 470, h: BOTTOM + 44 - (rowAt(n - 1).y - 50) };
    ring(shelf);
    await say(pick(L.order, random));
    ring();
    mover = { slots, place };
    let a;
    do {
      a = wait('done');
      $('.done').classList.toggle('on', rows.every(Boolean));
      await a;
    } while (!rows.every(Boolean));
    mover = null;
    unselect();
    const lengths = rows.map((b) => Number(b.dataset.len));
    const fits = fallsAt(lengths) === null;
    // The ball rolls from the left end of the top board to its right end, and drops to the row below.
    const roll = async (lens) => {
      px(ball, LEFT + 6, rowAt(n - 1).y - 36);
      ball.style.opacity = 1;
      await sleep(400);
      for (let i = n - 1; i >= 0; i--) {
        ball.style.left = `${LEFT + lens[i] - 30}px`;
        await sleep(600);
        if (i > 0 && !(lens[i - 1] > lens[i])) {
          // Nothing to land on: it falls past the step to the bench.
          rows[i - 1].classList.add('glow');
          ball.style.left = `${LEFT + lens[i] + 10}px`;
          ball.style.top = `${BOTTOM + 70}px`;
          await sleep(900);
          rows[i - 1].classList.remove('glow');
          return false;
        }
        ball.style.left = `${LEFT + lens[i] + 6}px`;
        ball.style.top = `${(i > 0 ? rowAt(i - 1).y : BOTTOM + 70) - 36}px`;
        await sleep(500);
      }
      return true;
    };
    if (quick('order', fits)) {
      if (!quiet(fits)) await roll(lengths);
      await yesMark();
    } else {
      await roll(lengths);
      if (!fits) {
        // The stage lays the staircase: the longest board at the bottom.
        const sorted = [...rows].sort((x, y) => Number(y.dataset.len) - Number(x.dataset.len));
        sorted.forEach((b, i) => {
          rows[i] = b;
          lay(b, i);
        });
        await sleep(900);
        await roll(sorted.map((b) => Number(b.dataset.len)));
      }
    }
    await result(fits, L.orderResult);
    answered('order', fits);
    clearMarks();
  };

  // Pour: a glass jar on the bench, two or three cups full of water beside it. The cup the child chooses is
  // poured into the jar: too little leaves it not full, too much runs over into a puddle. Then the jar is emptied
  // and the right cup fills it to the top.
  ask.pour = async () => {
    const task = fresh('pour', (s) => pourTask(s, random));
    open('pour', '');
    const FLOOR = 640,
      jx = 640 - JAR.w / 2,
      jy = FLOOR - JAR.h;
    const jar = add(
      'vessel jar',
      jx,
      jy,
      '<div class="water" style="height:0"></div>',
      `width:${JAR.w}px;height:${JAR.h}px`,
    );
    const puddle = add('abs puddle', 640, FLOOR + 2, '', 'width:0');
    const colours = Object.keys(BOARD_COLOURS);
    const spots = task.cups.length === 2 ? [300, 980] : [250, 450, 1030];
    const cups = task.cups.map((c, i) => {
      const x = spots[i] - c.w / 2,
        y = FLOOR - c.h;
      const el = add(
        'vessel',
        x,
        y,
        '<div class="water" style="height:100%"></div>',
        `width:${c.w}px;height:${c.h}px;border-color:${BOARD_COLOURS[colours[i]]};box-shadow:0 0 0 3px ${INK}`,
      );
      el.dataset.pick = String(i);
      el.dataset.home = `${x},${y}`;
      return el;
    });
    const level = (frac) => {
      jar.firstElementChild.style.height = `${Math.min(1, frac) * 100}%`;
    };
    const pourIn = async (i) => {
      const c = task.cups[i],
        el = cups[i];
      px(el, jx - c.w + 10, jy - c.h - 30);
      await sleep(850);
      el.style.transform = 'rotate(100deg)';
      await sleep(500);
      const stream = add('abs stream', jx + 6, jy - 30, '', 'height:0');
      stream.style.height = `${JAR.h + 30}px`;
      el.firstElementChild.style.height = '0';
      const frac = parts(c) / JAR.parts;
      level(frac);
      if (frac > 1) {
        await sleep(700);
        puddle.style.width = `${Math.round((frac - 1) * 260)}px`;
        puddle.style.left = `${640 - Math.round((frac - 1) * 130)}px`;
      }
      await sleep(1300);
      stream.remove();
      el.style.transform = '';
      px(el, ...el.dataset.home.split(',').map(Number));
      await sleep(800);
      return pourOutcome(c);
    };
    const jarBox = { x: jx - 20, y: jy - 20, w: JAR.w + 40, h: JAR.h + 40 };
    target = jarBox;
    ring(jarBox);
    await say(pick(L.pour, random));
    ring(jarBox);
    // The hint: the chosen cup is poured, the jar shows not full or running over, and is emptied again.
    const first = await wait('pick');
    const a = await again(
      first,
      (v) => v === task.right,
      async () => {
        ring();
        const out = await pourIn(first);
        (out === 'low' ? jar : puddle).classList.add('glow');
        await sleep(1100);
        (out === 'low' ? jar : puddle).classList.remove('glow');
        level(0);
        puddle.style.width = '0';
        puddle.style.left = '640px';
        await sleep(1300);
        target = jarBox;
        ring(jarBox);
      },
      'pick',
    );
    ring();
    target = null;
    const fits = a === task.right;
    if (quick('pour', fits)) {
      await pourIn(a);
      await yesMark();
    } else {
      const out = await pourIn(a);
      if (!fits) {
        // Not full (the empty part of the jar glows) or run over (the puddle glows); then the jar is emptied.
        (out === 'low' ? jar : puddle).classList.add('glow');
        await sleep(1100);
        (out === 'low' ? jar : puddle).classList.remove('glow');
        level(0);
        puddle.style.width = '0';
        puddle.style.left = '640px';
        await sleep(1300);
        laserOn(cups[task.right]);
        await sleep(700);
        laserAt(null);
        await pourIn(task.right);
      }
    }
    await result(fits, L.pourResult(L.colour[colours[task.right]]));
    answered('pour', fits);
    clearMarks();
  };

  // Compose: a lid with a hole made of two parts. One part may already lie in it; the child chooses the block
  // that fills the rest (on the top level two blocks, one after the other). The part that fills it sinks in; a
  // smaller block goes in but the room left beside it glows; a block too big lies on the rim and slides back.
  ask.compose = async () => {
    const task = fresh('compose', (s) => composeTask(s, random)),
      c = COMPOSITES[task.kind];
    const LX = 640 - 200,
      LY = 330,
      hx = 640 - c.w / 2,
      hy = LY + 30 + (220 - c.h) / 2;
    const poly = (pts, dx = 0, dy = 0) => pts.map(([x, y]) => `${x - dx},${y - dy}`).join(' ');
    const holeSvg = `<svg width="${c.w}" height="${c.h}" viewBox="0 0 ${c.w} ${c.h}" style="overflow:visible" aria-hidden="true">${c.parts.map((pt) => `<polygon points="${poly(pt)}" fill="${INK}"/>`).join('')}${c.parts.map((pt) => `<polygon points="${poly(pt)}" fill="none" stroke="#6B5A48" stroke-width="2" stroke-dasharray="6 5"/>`).join('')}</svg>`;
    open(
      'compose',
      `<div class="abs lid" style="left:${LX}px;top:${LY}px;width:400px;height:280px"></div><div class="abs" style="left:${hx}px;top:${hy}px;z-index:2">${holeSvg}</div>`,
    );
    const FILL = ['#3FA34D', '#F28C28', '#8E5CC4', '#3D7FD9'];
    const piece = (pts, fill) => {
      const b = bounds(pts);
      return `<svg width="${b.w}" height="${b.h}" viewBox="0 0 ${b.w} ${b.h}" style="overflow:visible" aria-hidden="true"><polygon points="${poly(pts, b.x, b.y)}" fill="${fill}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></svg>`;
    };
    // The part already in the hole.
    for (const i of task.laid) {
      const b = bounds(c.parts[i]);
      add(
        'blk in',
        hx + b.x,
        hy + b.y,
        piece(c.parts[i], '#C9A27A'),
        `width:${b.w}px;height:${b.h}px;filter:none;transform:none`,
      );
    }
    // The blocks wait left and right of the lid, never in front of it.
    const XS = task.blocks.length === 4 ? [130, 310, 970, 1150] : [150, 330, 1060];
    const blocks = task.blocks.map((bl, i) => {
      const b = bounds(bl.poly),
        x = XS[i] - b.w / 2,
        y = 600 - b.h;
      const el = add(
        'blk',
        x,
        y,
        piece(bl.poly, FILL[i]),
        `width:${b.w}px;height:${b.h}px;transform:rotate(${task.turned}deg)`,
      );
      el.dataset.pick = String(i);
      el.dataset.home = `${x},${y}`;
      return el;
    });
    const holeBox = { x: hx - 10, y: hy - 10, w: c.w + 20, h: c.h + 20 };
    const missing = [...task.missing];
    // Puts block i into the first gap still open; true when it fills that gap.
    const putIn = async (i) => {
      const bl = task.blocks[i],
        el = blocks[i];
      const slot = bl.fits !== null && missing.includes(bl.fits) ? bl.fits : missing[0];
      const at = placeIn(c.parts[slot], bl.poly);
      px(el, hx + at.x, hy + at.y);
      el.style.transform = 'rotate(0deg)';
      await sleep(800);
      if (bl.fits === slot) {
        el.classList.add('in');
        el.style.filter = 'none';
        missing.splice(missing.indexOf(slot), 1);
        await sleep(500);
        return true;
      }
      if (at.inside) {
        // It goes in, but room is left beside it: the gap glows around it.
        const b = bounds(c.parts[slot]);
        const glow = add(
          'abs glow',
          hx + b.x,
          hy + b.y,
          piece(c.parts[slot], 'rgba(255,222,80,.55)'),
          `width:${b.w}px;height:${b.h}px;z-index:2`,
        );
        await sleep(1300);
        glow.remove();
      } else {
        el.classList.add('wobble', 'glow');
        await sleep(1100);
        el.classList.remove('wobble', 'glow');
      }
      el.style.transform = `rotate(${task.turned}deg)`;
      px(el, ...el.dataset.home.split(',').map(Number));
      await sleep(800);
      return false;
    };
    const ask2 = async () => {
      target = holeBox;
      ring(holeBox);
      const a = await wait('pick');
      ring();
      target = null;
      blocks[a].removeAttribute('data-pick');
      return a;
    };
    ring(holeBox);
    await say(pick(task.missing.length === 2 ? L.composeTwo : L.compose, random));
    let fits = true;
    const quickOk = (i) => task.blocks[i].fits !== null;
    for (let k = 0; k < task.missing.length && fits; k++) {
      const a = await ask2();
      if (quickOk(a) && quick('compose', true) && k === task.missing.length - 1 && task.missing.length === 1) {
        await putIn(a);
        await yesMark();
        break;
      }
      fits = await putIn(a);
    }
    if (!fits) {
      // The stage shows the parts that fill it.
      for (const slot of [...missing]) {
        const i = task.blocks.findIndex((bl) => bl.fits === slot);
        laserOn(blocks[i]);
        await sleep(700);
        laserAt(null);
        await putIn(i);
      }
    } else if (task.missing.length === 2 && quick('compose', true)) await yesMark();
    await result(fits, L.composeResult);
    answered('compose', fits);
    clearMarks();
  };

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
  // The game's tasks, each at the level it chose; or the bench's own plan.
  const plan = tasks ?? planRun(progress, random).map((step) => ({ step }));
  const play = async () => {
    // A calm moment first: the stage settles, and the voice that was just woken is free.
    await sleep(300);
    for (const t of plan) {
      // The game's tasks are all asked (the game decides how many).
      if (!tasks && !goesOn(misses)) break;
      if (tasks) {
        task = t;
        progress = { ...progress, [t.step]: { fits: 0, misses: 0, ...progress[t.step], level: t.at } };
      }
      taskAt = performance.now();
      await ask[t.step]();
      await sleep(400);
    }
  };
  try {
    if ((await Promise.race([play(), stopping])) === 'stopped') return { results, progress, stopped: true };
    progress = finishRun(progress);
    // The goodbye is a little hop of what is on the bench, not a sentence.
    clearMarks();
    scene?.querySelectorAll('.board,.blk,.cube,.car,.pan').forEach((e) => e.classList.add('hop'));
    await sleep(1000);
  } finally {
    stopped = true;
    signal?.removeEventListener('abort', stop);
    resize.disconnect();
    voice.hush();
    S.remove();
  }
  return { results, progress };
}
