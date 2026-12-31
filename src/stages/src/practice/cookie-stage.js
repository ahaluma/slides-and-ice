// The cookie tray on the screen (docs/stages.md): a tray with a hollow for each cookie (3 to 8), a red and a blue plate, and the
// game's own voice. No characters and no story: the stage itself shows what every answer does, then the
// cookies are counted and the result is said. The order, the skipping and the progress are pure
// (src/practice/plan.js); this file draws, moves and speaks.
//
//   playCookies({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
//     results   one { skill, fits } per answered question
//
// The game (src/gate/stage.js) decides what is asked, not the tray:
//   tasks     [{ step, cookies, red?, blue?, more?, part? }] one question each, in this order, instead of the
//             tray's own plan. Before each the tray is filled with `cookies` new cookies and the stage lays them
//             out for the question (no sharing out by the child): `red` and `blue` on the plates (for making the
//             same only `red`), `more` asks for more (else fewer), `part` how many lie on the plate of five or ten
//             (to fill it) or come out from under the cover. The game makes them so that a visit never asks the
//             same question twice (src/core/stages.js, stageTasks).
//   onAnswer  ({ skill, fits, task, ms }) after every answer
//   signal    an AbortSignal: the child left; the stage stops at once and resolves with { stopped: true }
// Then every task is asked, whatever the misses; on its own the stage keeps its rule, two misses end the run.
//
// Moving a cookie: tap it, then tap where it goes, or drag it there; the plates and the tray pull it in from
// a generous distance. Counting: each tap anywhere makes the next cookie blink and its number sound; nobody
// has to hit anything. With no tap for a while, the stage counts on by itself.
import { toStage } from '../core/stage-point.js';
import { tick, cross, buttonCss } from '../stage/marks.js';
import { animalSvg } from './animals.js';
import { Speaker } from '../stage/speech.js';
import {
  planRun,
  record,
  secure,
  goesOn,
  pairs,
  fairShare,
  shapesFor,
  thingFor,
  checksRight,
  finishRun,
  cookiesForRun,
  notePace,
  countWait,
  nudgeAfter,
} from './plan.js';
import { LINES, linesFor } from './lines.js';
import { SOURCE } from '../core/languages.js';

// The game's voice: no character, one calm voice on the device's voice in the language. A question sounds
// like one by its words (a question word or a verb first), not by tricks with pitch.
export class GameVoice extends Speaker {
  voiceFor() {
    return { voice: this.deviceVoice(), pitch: 1, rate: 1.1 };
  }
}

// The tray and both plates are grids of five a row, like a ten frame: 5x1 for up to 5 cookies, 5x2 for up to
// 10, 5x4 for up to 20. Every place is a clear placeholder with its numeral, 1 to 5 in the first row, 6 to 10
// in the second. A cookie on a plate takes the next free place, so its place shows how many lie there.
export const gridRows = (n) => (n <= 5 ? 1 : n <= 10 ? 2 : 4);
// The tray stands on top of the table, the red and the blue plate side by side below it.
export const COOKIE = 72;
const HOLLOW = 80,
  CELL_X = 98,
  CELL_Y = 86,
  TRAY_PAD = 18,
  PLATE_PAD = 26,
  LANDSCAPE_TABLE_Y = 176,
  TILE = 116, // a number card with its gap, and how high it stands
  TILE_ROW = 160,
  UNDER_HOME = 116; // held upright: the way back lies above this
// In landscape the plates lie side by side on a stage of 1280 x 720. On a screen held upright (`upright`) they lie
// one under the other, the red one above the blue one, so every cookie is big enough for a finger; the number cards
// stand above the table in rows of five. `bears`: between the plates there is room for the bears.
export function geometry(n, { upright = false, bears = false } = {}) {
  const most = Math.max(6, n),
    cardRows = upright ? Math.ceil(most / 5) : 1,
    TABLE_Y = upright ? UNDER_HOME + cardRows * TILE_ROW + 10 : LANDSCAPE_TABLE_Y,
    W = upright ? 620 : 1280;
  const rows = gridRows(n);
  const gw = 4 * CELL_X + HOLLOW,
    gh = (rows - 1) * CELL_Y + HOLLOW;
  const tw = gw + 2 * TRAY_PAD,
    pw = gw + 2 * PLATE_PAD,
    gap = 48;
  const tray = { x: Math.round((W - tw) / 2), y: TABLE_Y + 20, w: tw, h: gh + 2 * TRAY_PAD };
  const space = upright && bears ? BEAR_UPRIGHT : 40;
  const py = tray.y + tray.h + space,
    ph = gh + 2 * PLATE_PAD,
    px = Math.round((W - (upright ? pw : 2 * pw + gap)) / 2);
  const red = { x: px, y: py, w: pw, h: ph },
    blue = upright ? { ...red, y: py + ph + space } : { ...red, x: px + pw + gap };
  // Where the cookie of place i (from 0) lies; its hollow is a little bigger, around it.
  const inset = (HOLLOW - COOKIE) / 2;
  const cell = (loc, i) => {
    const c = i % 5,
      r = Math.floor(i / 5),
      z = loc === 'tray' ? tray : loc === 'red' ? red : blue;
    const pad = loc === 'tray' ? TRAY_PAD : PLATE_PAD;
    return [z.x + pad + inset + c * CELL_X, z.y + pad + inset + r * CELL_Y];
  };
  const bottom = blue.y + ph + 24;
  // Beside the tray, behind the outer end of each plate; upright they look over the right end of theirs.
  const bearSize = upright ? BEAR_UPRIGHT : Math.min(190, red.y - TABLE_Y);
  const bearAt = [upright ? red.x + red.w - 20 - bearSize : red.x + 20, blue.x + blue.w - 20 - bearSize].map(
    (x, i) => ({ x, y: (i ? blue : red).y - bearSize + 12 }),
  );
  // The number cards, the tick and the cross: in a row at the top; upright just above the table.
  const inRow = upright ? 5 : most;
  const above = (h) => TABLE_Y - 16 - h;
  const ui = upright
    ? {
        nums: {
          x: Math.round((W - (inRow * TILE - 16)) / 2),
          y: above(cardRows * TILE_ROW - 16),
          w: inRow * TILE - 16,
        },
        yn: { x: W / 2 - 138, y: above(138) },
        done: { x: W / 2 - 65, y: above(138) },
        card: { x: red.x, y: above(144) },
        yes: { x: W / 2 - 75, y: above(150) },
        tap: { x: W / 2 - 30, y: above(110) },
      }
    : {
        nums: { x: most <= 6 ? 430 : Math.round((W - (inRow * TILE - 16)) / 2), y: 12, w: inRow * TILE - 16 },
        yn: { x: 860, y: 12 },
        done: { x: 1110, y: 12 },
        card: { x: 40, y: 16 },
        yes: { x: 565, y: 14 },
        tap: { x: 610, y: 60 },
      };
  return {
    rows,
    places: rows * 5,
    zones: { tray, red, blue },
    cell,
    table: { y: TABLE_Y, h: bottom - TABLE_Y },
    bears: bearAt,
    bearSize,
    ui,
    size: { w: W, h: upright ? bottom + 16 : 720 },
    upright,
  };
}
const BEAR_UPRIGHT = 104;
const MAGNET = 90;

// Cookies in other geometric shapes (shapesFor in plan.js): the same dough, rim and chocolate chips as a round one.
const chips = (pts) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#4A2A10"/>`).join('');
const dough = 'fill="#F5C766" stroke="#6B3D17" stroke-width="3" stroke-linejoin="round"';
const SHAPE_SVG = Object.fromEntries(
  Object.entries({
    square: `<rect x="3" y="3" width="54" height="54" rx="6" ${dough}/>${chips([
      [20, 21, 5],
      [39, 19, 4],
      [33, 41, 5],
    ])}`,
    triangle: `<path d="M30 3 L58 55 L2 55 Z" ${dough}/>${chips([
      [30, 26, 4],
      [21, 45, 5],
      [40, 44, 4],
    ])}`,
    rectangle: `<rect x="1" y="13" width="58" height="34" rx="5" ${dough}/>${chips([
      [16, 26, 4],
      [31, 35, 5],
      [45, 24, 4],
    ])}`,
    hexagon: `<path d="M30 2 L55 16 L55 44 L30 58 L5 44 L5 16 Z" ${dough}/>${chips([
      [21, 23, 5],
      [39, 22, 4],
      [31, 40, 5],
    ])}`,
  }).map(([k, v]) => [
    k,
    `<svg width="${COOKIE}" height="${COOKIE}" viewBox="0 0 60 60" aria-hidden="true">${v}</svg>`,
  ]),
);

// Fruit instead of cookies, for a change (thingFor in plan.js): the same size and the same dark outline, so the
// rings, glows and pairs look the same on them.
const line = 'stroke="#3B2A1A" stroke-width="3" stroke-linejoin="round"';
const grape = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="8.5" fill="#8E44AD" ${line}/><circle cx="${x - 3}" cy="${y - 3}" r="2.3" fill="#C59BDD"/>`;
const FRUIT_SVG = Object.fromEntries(
  Object.entries({
    apple: `<path d="M30 15 C20 8 5 12 5 30 C5 47 17 58 30 54 C43 58 55 47 55 30 C55 12 40 8 30 15 Z" fill="#E53935" ${line}/><path d="M30 15 Q31 7 35 3" fill="none" stroke="#5A3A20" stroke-width="4" stroke-linecap="round"/><path d="M33 10 Q42 2 50 7 Q42 15 33 10 Z" fill="#4CAF50" ${line}/><ellipse cx="17" cy="27" rx="4" ry="7" fill="#FF8A80" transform="rotate(20 17 27)"/>`,
    strawberry: `<path d="M30 57 C14 47 5 30 9 21 C14 13 46 13 51 21 C55 30 46 47 30 57 Z" fill="#E8283B" ${line}/>${[
      [20, 27],
      [30, 25],
      [40, 27],
      [24, 37],
      [36, 37],
      [30, 46],
    ]
      .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="2.4" fill="#FFE27A"/>`)
      .join(
        '',
      )}<path d="M14 18 L22 13 L26 4 L30 12 L34 4 L38 13 L46 18 L37 21 L30 18 L23 21 Z" fill="#43A047" ${line}/>`,
    grape: `<path d="M30 6 Q30 2 34 1" fill="none" stroke="#5A3A20" stroke-width="3.5" stroke-linecap="round"/>${[
      [20, 14],
      [30, 12],
      [40, 14],
      [15, 28],
      [25, 27],
      [35, 27],
      [45, 28],
      [20, 41],
      [30, 41],
      [40, 41],
      [30, 54],
    ]
      .map(([x, y]) => grape(x, y))
      .join('')}`,
  }).map(([k, v]) => [
    k,
    `<svg width="${COOKIE}" height="${COOKIE}" viewBox="0 0 60 60" aria-hidden="true">${v}</svg>`,
  ]),
);

// The buttons share the game's marks (src/stage/marks.js): a green circle with a white tick, a white one with a red cross.
const TICK = tick();
const CROSS = cross();
const BIRD =
  '<svg viewBox="0 0 110 80" aria-hidden="true"><ellipse cx="55" cy="45" rx="34" ry="26" fill="#4A6FA5"/><path d="M40 40 Q20 5 70 28 Z" fill="#6D93C9"/><circle cx="82" cy="32" r="16" fill="#4A6FA5"/><circle cx="87" cy="29" r="4" fill="#fff"/><circle cx="88" cy="29" r="2" fill="#222"/><path d="M97 32 L110 36 L97 40 Z" fill="#F2A93B"/></svg>';

const CSS = `
.ck-stage{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden;background:#A6DBFA;font-family:Fredoka,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.ck-stage.upright{overflow:visible}
.ck-stage .abs{position:absolute}
.ck-stage .zone{position:absolute;transition:box-shadow .2s}
.ck-stage .zone.hot{box-shadow:0 0 0 8px rgba(255,255,255,.9)}
.ck-stage .ck{position:absolute;width:${COOKIE}px;height:${COOKIE}px;border-radius:50%;background:#F5C766;border:3px solid #6B3D17;box-sizing:border-box;box-shadow:inset 0 -5px 0 #D9A24A;background-image:radial-gradient(circle at 30% 35%,#4A2A10 6px,transparent 7px),radial-gradient(circle at 65% 30%,#4A2A10 5px,transparent 6px),radial-gradient(circle at 55% 68%,#4A2A10 6px,transparent 7px);transition:left .45s ease,top .45s ease,transform .3s;z-index:3}
.ck-stage .ck.drag{transition:none;z-index:9;transform:scale(1.12)}
.ck-stage .ck.sel{box-shadow:inset 0 -5px 0 #D9A24A,0 0 0 7px #fff}
.ck-stage .ck.pair{box-shadow:inset 0 -5px 0 #D9A24A,0 0 0 4px #FFF8F6,0 0 0 9px #5A3A20}
.ck-stage .ck.shaped.pair{box-shadow:none;filter:drop-shadow(0 0 2px #5A3A20) drop-shadow(0 0 2px #5A3A20)}
.ck-stage .ck.glow{box-shadow:inset 0 -5px 0 #D9A24A,0 0 0 12px rgba(255,222,80,.85)}
.ck-stage .ck.cnt{animation:ck-blink .5s}
.ck-stage .ck.shaped{background:none;border:none;border-radius:0;box-shadow:none}
.ck-stage .ck.shaped svg{display:block;overflow:visible}
.ck-stage .ck.shaped.sel{box-shadow:none;filter:drop-shadow(0 0 4px #fff) drop-shadow(0 0 3px #fff)}
.ck-stage .ck.shaped.glow{box-shadow:none;filter:drop-shadow(0 0 7px rgba(255,222,80,.95)) drop-shadow(0 0 4px rgba(255,222,80,.95))}
@keyframes ck-blink{50%{transform:scale(1.25)}}
.ck-stage .mu,.ck-stage .pl{position:absolute;width:${HOLLOW}px;height:${HOLLOW}px;border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:700 32px/1 system-ui,sans-serif;z-index:1;pointer-events:none}
.ck-stage .mu{background:#3E2412;box-shadow:inset 0 4px 0 #2A170A;color:#C9A27A}
.ck-stage .pl{border:3px dashed #B8AA9C;color:#A8998A}
.ck-stage .pl.hint{border-color:#E0A800;background:rgba(255,222,80,.6)}
.ck-stage .mk{position:absolute;pointer-events:none}
.ck-stage .num{width:44px;height:44px;border-radius:50%;background:#fff;font-size:26px;font-weight:600;color:#3B2A1A;display:flex;align-items:center;justify-content:center;z-index:4}
.ck-stage button{font-family:inherit;cursor:pointer;border:0}
.ck-stage .ui{position:absolute;display:none;gap:16px;z-index:8}
.ck-stage .ui.on{display:flex}
.ck-stage .nums{flex-wrap:wrap;row-gap:24px}
.ck-stage .meadow{background:#8CCF6B}
.ck-stage .table{border-radius:28px;background:#FFF3D6}
.ck-stage .bear svg{display:block;width:100%;height:100%}
.ck-stage .rb{width:130px;height:130px;border-radius:50%;background:#fff;border:5px solid #3B2A1A;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 0 #3B2A1A}
.ck-stage .rb svg{width:72px;height:72px}
${buttonCss('ck-stage')}
.ck-stage .rb:active,.ck-stage .tile:active{transform:translateY(6px);box-shadow:0 2px 0 #3B2A1A}
.ck-stage .ui.on button{animation:ck-pop .35s ease-out}
@keyframes ck-pop{0%{transform:scale(.6)}70%{transform:scale(1.08)}100%{transform:scale(1)}}
.ck-stage .tile{width:100px;height:136px;border-radius:22px;background:#fff;color:#3B2A1A;border:5px solid #3B2A1A;box-shadow:0 8px 0 #3B2A1A;padding:8px 0 0}
.ck-stage .tile b{display:block;font-size:56px;line-height:1;font-weight:700}
.ck-stage .tile i{display:block;width:64px;margin:8px auto 0;line-height:0}
.ck-stage .tile i span{display:inline-block;width:12px;height:12px;margin:2px;border-radius:50%;background:#5A3A20}
.ck-stage .ui.on button.nudge{animation:ck-nudge 1.1s ease-in-out infinite}
.ck-stage .ring.nudge{animation:ck-again .3s ease-in-out 3}
@keyframes ck-again{0%,100%{opacity:1}50%{opacity:.05;transform:scale(1.06)}}
@keyframes ck-nudge{50%{transform:scale(1.08)}}
.ck-stage .ui.on .pulse{animation:ck-pop .35s ease-out,ck-pulse 1.4s .35s infinite}
.ck-stage .tap-hint{width:60px;height:60px;border-radius:50%;background:rgba(255,255,255,.9);z-index:11;pointer-events:none;display:none}
.ck-stage .tap-hint.on{display:block;animation:ck-tap 1.2s infinite}
.ck-stage .tap-hint::after{content:"";position:absolute;inset:-18px;border-radius:50%;border:5px solid rgba(255,255,255,.9);animation:ck-ring 1.2s infinite}
@keyframes ck-tap{0%,100%{transform:scale(1)}40%{transform:scale(.8)}}
@keyframes ck-ring{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.5);opacity:0}}
.ck-stage .zone.flash{box-shadow:0 0 0 10px rgba(255,236,120,.95)}
.ck-stage .ring{border:7px solid #FF2020;border-radius:34px;box-sizing:border-box;box-shadow:0 0 0 4px rgba(255,255,255,.85);z-index:9;pointer-events:none;opacity:0;transition:opacity .25s}
.ck-stage.talking .ring{opacity:1;animation:ck-circle .5s ease-in-out infinite}
@keyframes ck-circle{50%{opacity:.05;transform:scale(1.06)}}
.ck-stage .zone.chosen{box-shadow:0 0 0 10px #fff,0 0 0 16px #3B2A1A}
.ck-stage .slot{width:${COOKIE}px;height:${COOKIE}px;border-radius:50%;border:4px dashed #5A3A20;box-sizing:border-box;z-index:2}
.ck-stage .card{width:100px;height:136px;border-radius:22px;background:#fff;color:#3B2A1A;border:5px solid #3B2A1A;box-shadow:0 8px 0 #3B2A1A;text-align:center;padding-top:8px;box-sizing:border-box;z-index:8;display:none}
.ck-stage .card.on{display:block;animation:ck-pop .35s ease-out}
.ck-stage .card b{display:block;font-size:56px;line-height:1;font-weight:700}
.ck-stage .card i{display:block;width:64px;margin:8px auto 0;line-height:0}
.ck-stage .card i span{display:inline-block;width:12px;height:12px;margin:2px;border-radius:50%;background:#5A3A20}
.ck-stage .ck.hop{animation:ck-hop .5s ease-in-out 2}
@keyframes ck-hop{50%{transform:translateY(-40px)}}
.ck-stage .yes-mark{width:150px;height:150px;border-radius:50%;background:#2E9B47;display:flex;align-items:center;justify-content:center;z-index:12;opacity:0;transform:scale(.5);transition:opacity .15s,transform .15s;pointer-events:none}
.ck-stage .yes-mark.on{opacity:1;transform:scale(1)}
@keyframes ck-pulse{50%{box-shadow:0 0 0 10px rgba(255,216,77,.8)}}
.ck-stage .laser{width:16px;height:16px;border-radius:50%;background:#FF2020;box-shadow:0 0 0 8px rgba(255,40,40,.3);z-index:10;transition:left .7s ease,top .7s ease,opacity .3s;opacity:0;pointer-events:none}
.ck-stage .caption{left:0;right:0;top:668px;text-align:center;z-index:10;pointer-events:none}
.ck-stage .caption span{display:inline-block;padding:6px 18px;border-radius:999px;background:rgba(255,255,255,.92);font-size:22px;color:#3B2A1A}
.ck-stage .caption span:empty{display:none}
.ck-stage .cover{left:510px;top:-1400px;width:620px;height:190px;border-radius:300px 300px 24px 24px;background:#D7E3EA;box-shadow:inset 0 -10px 0 #B9C9D3;z-index:6;transition:top .8s ease,opacity .4s}
.ck-stage .cover.see{opacity:.3}
.ck-stage .bear{opacity:0;transition:opacity .4s;pointer-events:none}
.ck-stage.sharing .bear{opacity:1}
.ck-stage .bird{width:110px;height:80px;z-index:9;left:1400px;top:60px;transition:left 1.2s ease,top 1.2s ease}
@media (prefers-reduced-motion:reduce){.ck-stage *{transition:none!important;animation:none!important}}
`;

const pick = (list, random) => (Array.isArray(list) ? list[Math.floor(random() * list.length)] : list);

export async function playCookies({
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
  thing = thingFor(random),
}) {
  const L = linesFor(lang, thing) ?? linesFor(SOURCE, thing) ?? LINES[SOURCE];
  const k = fast ? 0.1 : 1;
  // Once stopped, every wait stays open, so a question that was running when the child left goes no further.
  let stopped = false;
  const sleep = (ms) => (stopped ? new Promise(() => {}) : new Promise((r) => setTimeout(r, ms * k)));
  const voice = new GameVoice({ mute, tempo: fast ? 0.03 : 1, language: lang });

  // The picture.
  const S = document.createElement('div');
  S.className = 'ck-stage';
  const steps = tasks ? tasks.map((t) => t.step) : planRun(progress, random);
  const count0 = tasks ? Math.max(...tasks.map((t) => t.cookies)) : cookiesForRun(progress, steps, random);
  const screen = () => ({ w: root.clientWidth || innerWidth, h: root.clientHeight || innerHeight });
  const geometryNow = () => {
    const { w, h } = screen();
    return geometry(count0, { upright: h > w, bears: steps.includes('share') });
  };
  // Where everything lies. It changes when the device is turned (`place`).
  let G = geometryNow(),
    zones = G.zones;
  let hollows = '';
  for (let i = 0; i < G.places; i++)
    for (const loc of ['tray', 'red', 'blue'])
      hollows += `<div class="${loc === 'tray' ? 'mu' : 'pl'}" data-loc="${loc}" data-i="${i}">${i + 1}</div>`;
  // For sharing, a bear sits behind each plate, beside the tray: the two who get the cookies.
  const bears = `<div class="abs bear">${animalSvg('bear', 190)}</div>`.repeat(2);
  const most = Math.max(6, count0);
  const tiles = Array.from({ length: most }, (_, i) => i + 1)
    .map(
      (n) =>
        `<button class="tile" data-a="${n}" aria-label="${n}"><b>${n}</b><i>${'<span></span>'.repeat(n)}</i></button>`,
    )
    .join('');
  S.innerHTML = `<style>${CSS}</style>
    <div class="abs meadow"></div>
    <div class="abs table"></div>
    <div data-zone="tray" class="zone" style="border-radius:24px;background:#6B4426;box-shadow:0 6px 0 #4A2D18"></div>
    <div data-zone="red" class="zone" style="border-radius:22px;background:#E5534B"><div class="abs" style="inset:14px;border-radius:14px;background:#FFF8F6"></div></div>
    <div data-zone="blue" class="zone" style="border-radius:22px;background:#3D7FD9"><div class="abs" style="inset:14px;border-radius:14px;background:#F6FAFF"></div></div>
    ${hollows}
    ${bears}
    <div class="abs cover"></div>
    <div class="abs bird">${BIRD}</div>
    <div class="abs laser"></div>
    <div class="ui yn"><button class="rb ok" data-a="yes" aria-label="${L.yes}">${TICK}</button><button class="rb no" data-a="no" aria-label="${L.no}">${CROSS}</button></div>
    <div class="ui nums">${tiles}</div>
    <div class="ui done"><button class="rb ok pulse" data-a="done" aria-label="${L.done}">${TICK}</button></div>
    <div class="abs yes-mark" aria-hidden="true">${tick('#fff', 96)}</div>
    <div class="abs tap-hint" aria-hidden="true"></div>
    <div class="abs card" aria-hidden="true"></div>
    <div class="abs caption"><span></span></div>`;
  root.appendChild(S);
  const $ = (sel) => S.querySelector(sel);
  const caption = $('.caption span');
  const at = (el, { x, y, w, h }) => {
    Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
    if (w != null) el.style.width = `${w}px`;
    if (h != null) el.style.height = `${h}px`;
  };
  let scale = 1,
    size = { w: 1280, h: 720 };
  // Puts everything that does not move by itself where it lies now.
  const place = () => {
    at($('.meadow'), { x: -1000, y: G.table.y - 30, w: 3280, h: 3000 });
    at($('.table'), {
      x: zones.red.x - 30,
      y: G.table.y,
      w: zones.blue.x + zones.blue.w - zones.red.x + 60,
      h: G.table.h,
    });
    for (const z of ['tray', 'red', 'blue']) at($(`[data-zone="${z}"]`), zones[z]);
    S.querySelectorAll('[data-loc][data-i]').forEach((e) => {
      const [x, y] = G.cell(e.dataset.loc, Number(e.dataset.i));
      at(e, { x: x - (HOLLOW - COOKIE) / 2, y: y - (HOLLOW - COOKIE) / 2 });
    });
    S.querySelectorAll('.bear').forEach((e, i) => at(e, { ...G.bears[i], w: G.bearSize, h: G.bearSize }));
    for (const [sel, box] of Object.entries({
      '.nums': G.ui.nums,
      '.yn': G.ui.yn,
      '.done': G.ui.done,
      '.card': G.ui.card,
      '.yes-mark': G.ui.yes,
      '.tap-hint': G.ui.tap,
    }))
      at($(sel), box);
  };
  let turned = () => {}; // what else moves when the device is turned (set below, once it is there)
  const fit = () => {
    const { w, h } = screen();
    if (h > w !== G.upright) {
      G = geometryNow();
      zones = G.zones;
      place();
      turned();
    }
    size = G.size;
    S.classList.toggle('upright', G.upright);
    scale = Math.min(w / size.w, h / size.h);
    Object.assign(S.style, { width: `${size.w}px`, height: `${size.h}px` });
    S.style.transform = `translate(${(w - size.w * scale) / 2}px, ${(h - size.h * scale) / 2}px) scale(${scale})`;
  };
  place();
  const resize = new ResizeObserver(fit);
  resize.observe(root);
  fit();

  let talking = 0; // lines running now
  const say = (text) => {
    if (stopped) return new Promise(() => {});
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

  // The cookies: each lies on the tray, the red plate or the blue plate, in the order it came there.
  let cookies = [];
  const slot = (loc, i) => G.cell(loc, i);
  const on = (loc) => cookies.filter((c) => c.loc === loc);
  const layout = () => {
    for (const l of ['tray', 'red', 'blue'])
      on(l).forEach((c, i) => {
        const [x, y] = slot(l, i);
        c.el.style.left = `${x}px`;
        c.el.style.top = `${y}px`;
        c.el.dataset.loc = l;
      });
  };
  let onChange = null;
  const move = (c, loc) => {
    cookies.splice(cookies.indexOf(c), 1);
    cookies.push(c);
    c.loc = loc;
    layout();
    onChange?.();
  };
  // A new tray of n cookies: the old ones go.
  const restock = (n) => {
    cookies.forEach((c) => c.el.remove());
    cookies = [];
    const shapes = thing === 'cookie' ? shapesFor(progress, n, random) : Array(n).fill(thing);
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div');
      el.className = 'ck';
      el.dataset.thing = thing;
      if (FRUIT_SVG[shapes[i]]) {
        el.classList.add('shaped');
        el.innerHTML = FRUIT_SVG[shapes[i]];
      } else if (shapes[i] !== 'round') {
        el.classList.add('shaped');
        el.dataset.shape = shapes[i];
        el.innerHTML = SHAPE_SVG[shapes[i]];
      }
      S.insertBefore(el, $('.cover'));
      const c = { el, loc: 'tray' };
      el._c = c;
      cookies.push(c);
    }
    layout();
  };
  restock(tasks ? tasks[0].cookies : count0);
  const arrange = async (r, b) => {
    cookies.forEach((c) => {
      c.loc = 'tray';
    });
    layout();
    await sleep(250);
    for (let i = 0; i < r; i++) {
      move(on('tray')[0], 'red');
      await sleep(120);
    }
    for (let i = 0; i < b; i++) {
      move(on('tray')[0], 'blue');
      await sleep(120);
    }
    await sleep(200);
  };

  // Marks: the dark ring on cookies in pairs, the glow on cookies without one, the counted numbers.
  const clearMarks = () => {
    S.querySelectorAll('.mk').forEach((e) => e.remove());
    cookies.forEach((c) => c.el.classList.remove('glow', 'sel', 'cnt', 'pair'));
    S.querySelectorAll('.zone').forEach((z) => z.classList.remove('chosen'));
    ring();
  };
  const mark = (cls, x, y, text) => {
    const d = document.createElement('div');
    d.className = `mk ${cls}`;
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    if (text != null) d.textContent = text;
    S.appendChild(d);
    return d;
  };
  const showPairs = () => {
    clearMarks();
    const r = on('red'),
      b = on('blue'),
      p = pairs(r.length, b.length);
    // The plates stand side by side as two equal grids: a red and a blue cookie in the same place are a pair
    // and get a dark ring; the cookies without one glow.
    for (let i = 0; i < p.paired; i++) {
      r[i].el.classList.add('pair');
      b[i].el.classList.add('pair');
    }
    (p.more === 'red' ? r : b).slice(p.paired).forEach((c) => c.el.classList.add('glow'));
    return { r: r.length, b: b.length };
  };

  const zone = (z) => S.querySelector(`[data-zone="${z}"]`);
  const flashPlates = async () => {
    ['red', 'blue'].forEach((z) => zone(z).classList.add('flash'));
    await sleep(600);
    ['red', 'blue'].forEach((z) => zone(z).classList.remove('flash'));
  };
  // The child's number card stays in the sky while the stage counts, so answer and result stand side by side.
  const card = $('.card');
  const showCard = (n) => {
    card.innerHTML = `<b>${n}</b><i>${'<span></span>'.repeat(n)}</i>`;
    card.classList.add('on');
  };
  const hideCard = () => card.classList.remove('on');
  // Numbers over cookies for a moment, instead of saying how many there are.
  // The first step of one more and one less, and of the fives and tens: the child counts the red plate before anything moves.
  // A wrong count is counted out loud and the question goes on; only the answer after the change counts.
  const countBefore = async () => {
    ring('red');
    await say(pick(L.howMany(L.plate.red), random));
    const a = await wait('num');
    ring();
    const n = await countOrTick('count', a, on('red'));
    await result(a === n, L.total(n));
    hideCard();
    clearMarks();
  };

  // A red circle shows the place a question is about (a plate, the tray, the cover), so the question
  // needs no words for it. The laser dot points at single cookies.
  const coverBox = () => ({ x: zones.red.x - 10, y: zones.red.y - 34, w: zones.red.w + 20, h: zones.red.h + 34 });
  const boxOf = (p) => (p === 'cover' ? coverBox() : zones[p]);
  const ringAt = (d) => {
    const r = boxOf(d.dataset.place);
    at(d, { x: r.x - 16, y: r.y - 16, w: r.w + 32, h: r.h + 32 });
  };
  const ring = (...places) => {
    S.querySelectorAll('.ring').forEach((e) => e.remove());
    for (const p of places) {
      const d = document.createElement('div');
      d.className = 'abs ring';
      d.dataset.place = p;
      ringAt(d);
      S.appendChild(d);
    }
  };
  // The cover over the red plate comes down from the sky, and goes back up.
  const cover = $('.cover');
  const coverDown = () => {
    cover.dataset.down = '';
    at(cover, coverBox());
  };
  const coverUp = () => {
    delete cover.dataset.down;
    cover.style.top = '-1400px';
  };
  turned = () => {
    layout();
    S.querySelectorAll('.ring').forEach(ringAt);
    if ('down' in cover.dataset) coverDown();
  };
  const laser = $('.laser');
  const laserAt = (x, y) => {
    if (x == null) {
      laser.style.opacity = 0;
      return;
    }
    laser.style.left = `${x}px`;
    laser.style.top = `${y}px`;
    laser.style.opacity = 1;
  };

  // Touch: select and tap, or drag; and the answers.
  let drag = { from: [], to: [] },
    sel = null,
    dragC = null,
    start = null,
    moved = false,
    counting = null,
    resolver = null,
    asking = null;
  const pt = (e) => toStage(root, size.w, size.h, scale, e.clientX, e.clientY);
  const zoneAt = (p, m) => {
    let best = null,
      bd = Infinity;
    for (const [key, r] of Object.entries(zones)) {
      const d = Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));
      if (d <= m && d < bd) {
        bd = d;
        best = key;
      }
    }
    return best;
  };
  const hot = (z) => S.querySelectorAll('[data-zone]').forEach((e) => e.classList.toggle('hot', e.dataset.zone === z));
  const allow = (from, to) => {
    drag = { from, to };
  };
  const lock = () => {
    drag = { from: [], to: [] };
    if (sel) {
      sel.el.classList.remove('sel');
      sel = null;
    }
  };
  S.addEventListener('pointerdown', (e) => {
    const p = pt(e);
    if (counting) {
      counting();
      return;
    }
    const t = e.target.closest('.ck');
    if (t && drag.from.includes(t._c.loc)) {
      e.preventDefault();
      dragC = t._c;
      start = p;
      moved = false;
      try {
        S.setPointerCapture(e.pointerId);
      } catch {
        /* not every browser */
      }
      return;
    }
    if (e.target.closest('button')) return;
    if (asking === 'plate') {
      const z = zoneAt(p, 30);
      if (z === 'red' || z === 'blue') answer(z);
      return;
    }
    if (sel) {
      const z = zoneAt(p, 40);
      if (z && drag.to.includes(z) && z !== sel.loc) {
        const c = sel;
        c.el.classList.remove('sel');
        sel = null;
        move(c, z);
      }
    }
  });
  S.addEventListener('pointermove', (e) => {
    if (!dragC) return;
    const p = pt(e);
    if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > 8) {
      moved = true;
      dragC.el.classList.add('drag');
      if (sel) {
        sel.el.classList.remove('sel');
        sel = null;
      }
    }
    if (moved) {
      dragC.el.style.left = `${p.x - COOKIE / 2}px`;
      dragC.el.style.top = `${p.y - COOKIE / 2}px`;
      const z = zoneAt(p, MAGNET);
      hot(z && drag.to.includes(z) ? z : null);
    }
  });
  const endDrag = (e) => {
    if (!dragC) return;
    const c = dragC;
    dragC = null;
    c.el.classList.remove('drag');
    hot(null);
    if (moved) {
      const z = zoneAt(pt(e), MAGNET);
      if (z && drag.to.includes(z) && z !== c.loc) move(c, z);
      else layout();
    } else if (sel === c) {
      c.el.classList.remove('sel');
      sel = null;
    } else {
      sel?.el.classList.remove('sel');
      sel = c;
      c.el.classList.add('sel');
    }
  };
  S.addEventListener('pointerup', endDrag);
  S.addEventListener('pointercancel', endDrag);
  S.querySelectorAll('.ui').forEach((u) =>
    u.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) answer(b.dataset.a);
    }),
  );
  // A question's answer: the time until it comes is measured (not for "done" after laying cookies, which takes
  // as long as the laying), and when the child takes about twice its usual time the buttons pulse softly.
  let askedAt = 0,
    nudge = null;
  const wait = (kind) => {
    asking = kind;
    $('.yn').classList.toggle('on', kind === 'yn');
    $('.nums').classList.toggle('on', kind === 'num');
    $('.done').classList.toggle('on', kind === 'done');
    askedAt = performance.now();
    const after = kind === 'done' ? null : nudgeAfter(progress);
    if (after != null)
      nudge = setTimeout(
        () => S.querySelectorAll('.ui.on button, .ring').forEach((b) => b.classList.add('nudge')),
        after * k,
      );
    return new Promise((r) => {
      resolver = r;
    });
  };
  function answer(v) {
    if (!resolver) return;
    const r = resolver;
    if (asking !== 'done') progress = notePace(progress, 'answer', (performance.now() - askedAt) / k);
    clearTimeout(nudge);
    S.querySelectorAll('.nudge').forEach((b) => b.classList.remove('nudge'));
    resolver = null;
    asking = null;
    S.querySelectorAll('.ui').forEach((u) => u.classList.remove('on'));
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
        c.el.classList.remove('cnt');
        void c.el.offsetWidth;
        c.el.classList.add('cnt');
        mark('num', parseFloat(c.el.style.left) + 14, parseFloat(c.el.style.top) - 54, i + 1);
        await say(`${L.number(i + 1)}${i + 1 < list.length ? ',' : '.'}`);
        i++;
        busy = false;
        readyAt = performance.now();
        if (i >= list.length) {
          counting = null;
          done(list.length);
        } else timer = setTimeout(step, countWait(progress) * k);
      };
      // A tap of the child: its distance from the moment the stage was ready is the child's tapping pace. When
      // the stage counts on by itself nothing is measured.
      counting = () => {
        if (busy) return;
        progress = notePace(progress, 'tap', (performance.now() - readyAt) / k);
        step();
      };
      timer = setTimeout(step, countWait(progress) * k);
    });

  const results = [];
  let misses = 0;
  // Every question: once its skill is secure and the answer fits, a green tick shows very briefly and the result
  // is said, with no counting and no check on the stage. An answer that does not fit is always played out.
  // From the third run (checksRight in plan.js) a right answer gets only the tick: quiet() is true, and the
  // result is not said either. At the question gate (silentRight) a right answer is always only the tick:
  // the opening door says it.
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
  const countOrTick = async (skill, a, list) => {
    if (quick(skill, a === list.length)) {
      await yesMark();
      return list.length;
    }
    showCard(a);
    return count(list);
  };
  // The stage tries the sharing itself: one on red, one on blue, in turn, the laser dot on each cookie.
  const shareOut = async (each) => {
    await arrange(0, 0);
    for (let i = 0; i < each; i++) {
      for (const z of ['red', 'blue']) {
        const c = on('tray')[0],
          [x, y] = slot(z, on(z).length);
        laserAt(parseFloat(c.el.style.left) + COOKIE / 2 - 8, parseFloat(c.el.style.top) + COOKIE / 2 - 8);
        await sleep(350);
        move(c, z);
        laserAt(x + COOKIE / 2 - 8, y + COOKIE / 2 - 8);
        await sleep(450);
      }
    }
    laserAt(null);
    await sleep(300);
  };
  let task = null,
    taskAt = 0;
  // Whether this question needed the hint before its second try (`again`).
  let hinted = false;
  const answered = (skill, fits) => {
    results.push({ skill, fits });
    if (!fits) misses++;
    // On the stage's own pace a right answer after the hint is not a clean one.
    progress = record(progress, skill, fits && !hinted);
    if (!stopped) onAnswer({ skill, fits, hinted, task, ms: Math.round(performance.now() - taskAt) });
    hinted = false;
  };
  // At the question gate (`hints`) a first answer that does not fit is not the end: a hint shows what to look at
  // and the child answers once more. The hint is a picture where there is one: the things to count blink one
  // after another, the free places light up one by one, the cover turns see-through for a moment. Only where no
  // picture can show it is the question said again. The second answer is the one that counts.
  const blink = async (els, cls = 'glow') => {
    for (const el of els) {
      el.classList.add(cls);
      await sleep(550);
      el.classList.remove(cls);
      await sleep(120);
    }
  };
  const peek = async (list) => {
    cover.classList.add('see');
    await sleep(400);
    await blink(list.map((c) => c.el));
    cover.classList.remove('see');
    await sleep(400);
  };
  const again = async (first, right, hint, kind) => {
    if (right(first) || !hints || stopped) return first;
    hinted = true;
    await hint();
    return wait(kind);
  };

  // Bonds to 5 and to 10 use the red plate as a frame of 5 or 10 places; places beyond it are hidden meanwhile.
  const frame = (t) =>
    S.querySelectorAll('.pl[data-loc="red"]').forEach((e) => {
      e.style.opacity = Number(e.dataset.i) < t ? '' : '0';
    });
  // How many lie there at the start: fewer missing while the skill is new, any amount once it is secure.
  const part = (skill, t) => t - 1 - Math.floor(random() * (secure(progress, skill) ? t - 1 : 2));

  // What is missing to 5 (or 10): some cookies lie on the red plate; how many more fit? The stage lays as many
  // as the child said: too few leaves numbered places free, which it then fills; too many, and the cookie that
  // has no place left rolls back to the tray.
  // In the game the task says how many (task.part); an empty plate is not counted first.
  const fill = async (t) => {
    const skill = `fill${t}`,
      k = task?.part ?? part(skill, t),
      free = t - k;
    await arrange(k, 0);
    frame(t);
    if (k) await countBefore();
    ring('red');
    await say(pick(L.fill, random));
    const places = [...S.querySelectorAll('.pl[data-loc="red"]')].filter(
      (e) => Number(e.dataset.i) >= k && Number(e.dataset.i) < t,
    );
    const a = await again(
      await wait('num'),
      (v) => v === free,
      () =>
        blink(
          places.sort((x, y) => x.dataset.i - y.dataset.i),
          'hint',
        ),
      'num',
    );
    ring();
    const fits = a === free;
    const lay = async () => {
      move(on('tray')[0], 'red');
      await sleep(450);
    };
    if (quick(skill, fits)) {
      await yesMark();
      if (!quiet(fits)) while (on('red').length < t && on('tray').length) await lay();
    } else {
      showCard(a);
      for (let i = 0; i < a && on('tray').length; i++) {
        if (on('red').length < t) {
          await lay();
          continue;
        }
        const c = on('tray')[0],
          [x, y] = slot('red', t - 1);
        Object.assign(c.el.style, { left: `${x + CELL_X}px`, top: `${y}px` });
        c.el.classList.add('glow');
        await sleep(700);
        c.el.classList.remove('glow');
        layout();
        await sleep(500);
        break;
      }
      await sleep(500);
      while (on('red').length < t && on('tray').length) await lay();
    }
    await result(fits, L.bond(k, free, t));
    hideCard();
    answered(skill, fits);
    frame(Infinity);
    clearMarks();
  };

  // What is hidden: the red plate is full (5 or 10), the cover comes down, and some cookies come out onto the
  // blue plate. How many are still under the cover? Then the cover lifts.
  const hidden = async (t) => {
    const skill = `hidden${t}`,
      out = task?.part ?? t - part(skill, t);
    await arrange(t, 0);
    frame(t);
    await countBefore();
    coverDown();
    await sleep(800);
    for (let i = 0; i < out; i++) {
      move(on('red').at(-1), 'blue');
      await sleep(400);
    }
    ring('cover');
    await say(pick(L.hidden, random));
    const a = await again(
      await wait('num'),
      (v) => v === t - out,
      () => peek(on('red')),
      'num',
    );
    ring();
    coverUp();
    await sleep(800);
    const under = t - out,
      fits = a === under;
    await countOrTick(skill, a, on('red'));
    await result(fits, L.bond(under, out, t));
    hideCard();
    answered(skill, fits);
    frame(Infinity);
    clearMarks();
  };

  const ask = {
    async distribute() {
      await arrange(0, 0);
      ring('red', 'blue');
      await say(pick(L.distribute, random));
      ring();
      allow(['tray', 'red', 'blue'], ['tray', 'red', 'blue']);
      await new Promise((r) => {
        onChange = () => {
          if (!on('tray').length) {
            onChange = null;
            r();
          }
        };
        onChange();
      });
      lock();
      await sleep(200);
      await flashPlates();
    },
    async count() {
      const z = on('red').length ? 'red' : 'blue';
      ring(z);
      await say(pick(L.howMany(L.plate[z]), random));
      const a = await again(
        await wait('num'),
        (v) => v === on(z).length,
        () => blink(on(z).map((c) => c.el)),
        'num',
      );
      ring();
      const n = await countOrTick('count', a, on(z));
      await result(a === n, L.total(n));
      hideCard();
      clearMarks();
      answered('count', a === n);
    },
    async same() {
      ring('red', 'blue');
      await say(pick(L.same, random));
      const r = on('red').length,
        b = on('blue').length;
      const a = await again(
        await wait('yn'),
        (v) => (v === 'yes') === (r === b),
        async () => {
          showPairs();
          await sleep(1600);
          clearMarks();
        },
        'yn',
      );
      ring();
      if (quick('same', (a === 'yes') === (r === b))) await yesMark();
      else {
        showPairs();
        await sleep(900);
      }
      await result((a === 'yes') === (r === b), L.sameResult(r, b));
      answered('same', (a === 'yes') === (r === b));
      clearMarks();
    },
    async compare() {
      const r = on('red').length,
        b = on('blue').length;
      if (r === b) return;
      const more = task?.more ?? random() < 0.5;
      ring('red', 'blue');
      await say(pick(more ? L.more : L.fewer, random));
      ring('red', 'blue');
      const right = r > b === more ? 'red' : 'blue';
      const a = await again(
        await wait('plate'),
        (v) => v === right,
        async () => {
          showPairs();
          await sleep(1600);
          clearMarks();
          ring('red', 'blue');
        },
        'plate',
      );
      ring();
      if (quick(more ? 'more' : 'fewer', a === right)) await yesMark();
      else {
        showPairs();
        zone(a).classList.add('chosen');
        await sleep(1000);
      }
      await result(a === right, L.compareResult(right, more));
      answered(more ? 'more' : 'fewer', a === right);
      clearMarks();
    },
    async match() {
      await arrange(task?.red ?? 1 + Math.floor(random() * Math.min(2, Math.floor(cookies.length / 2))), 0);
      ring('blue');
      await say(pick(L.match, random));
      ring();
      allow(['tray', 'blue'], ['tray', 'blue']);
      let first = true;
      for (;;) {
        await wait('done');
        lock();
        if (first && quick('match', on('red').length === on('blue').length)) {
          await yesMark();
          break;
        }
        const { r, b } = showPairs();
        await sleep(800);
        if (r === b) break;
        // At the gate the free places on blue are the hint, and the child goes on: not yet a miss.
        if (first) {
          if (hints) hinted = true;
          else answered('match', false);
          first = false;
        }
        if (b > r) {
          await sleep(600);
          for (const c of on('blue').slice(r)) move(c, 'tray');
          await sleep(600);
          clearMarks();
          break;
        }
        for (let i = b; i < r; i++) mark('slot', ...slot('blue', i));
        await sleep(900);
        cookies.forEach((c) => c.el.classList.remove('glow', 'pair'));
        allow(['tray', 'blue'], ['tray', 'blue']);
      }
      if (!quick('match', first)) {
        showPairs();
        await sleep(600);
      }
      await result(first || hinted, L.matchResult(on('red').length));
      if (first || hinted) answered('match', true);
      clearMarks();
    },
    async left() {
      const r = on('red').length,
        b = on('blue').length,
        t = on('tray').length;
      const half = Math.max(1, Math.min(2, Math.floor((cookies.length - 1) / 2)));
      if (!(r === b && r > 0 && t > 0)) await arrange(half, half);
      ring('tray');
      await say(pick(L.left, random));
      const a = await again(
        await wait('num'),
        (v) => v === on('tray').length,
        () => blink(on('tray').map((c) => c.el)),
        'num',
      );
      ring();
      const n = await countOrTick('left', a, on('tray'));
      await result(a === n, L.leftResult(n));
      hideCard();
      answered('left', a === n);
      clearMarks();
    },
    async add() {
      const n0 = cookies.length;
      if (!on('red').length || !on('tray').length || on('red').length > 4)
        await arrange(Math.min(2, n0 - 1), Math.min(2, Math.max(0, n0 - 3)));
      await countBefore();
      coverDown();
      await sleep(800);
      move(on('tray')[0], 'red');
      await sleep(500);
      await say(L.oneIn);
      ring('cover');
      await say(pick(L.add, random));
      const a = await again(
        await wait('num'),
        (v) => v === on('red').length,
        () => peek(on('red')),
        'num',
      );
      ring();
      coverUp();
      await sleep(800);
      const n = await countOrTick('add', a, on('red'));
      await result(a === n, L.total(n));
      hideCard();
      answered('add', a === n);
      clearMarks();
    },
    async take() {
      const n0 = cookies.length;
      if (on('red').length < 2) await arrange(Math.min(3, n0), Math.min(2, n0 - Math.min(3, n0)));
      await countBefore();
      const bird = $('.bird'),
        c = on('red').at(-1);
      const x = parseFloat(c.el.style.left),
        y = parseFloat(c.el.style.top);
      bird.style.left = `${x - 30}px`;
      bird.style.top = `${y - 60}px`;
      await sleep(1300);
      cookies.splice(cookies.indexOf(c), 1);
      c.el.style.transition = 'left 1.2s ease,top 1.2s ease';
      bird.style.left = '1400px';
      bird.style.top = '40px';
      c.el.style.left = '1430px';
      c.el.style.top = '90px';
      await sleep(1300);
      c.el.remove();
      bird.style.transition = 'none';
      bird.style.top = '60px';
      void bird.offsetWidth;
      bird.style.transition = '';
      await say(L.oneOut);
      ring('red');
      await say(pick(L.take, random));
      const a = await again(
        await wait('num'),
        (v) => v === on('red').length,
        () => blink(on('red').map((c) => c.el)),
        'num',
      );
      ring();
      const n = await countOrTick('take', a, on('red'));
      await result(a === n, L.total(n));
      hideCard();
      answered('take', a === n);
      clearMarks();
    },
    async fill5() {
      await fill(5);
    },
    async fill10() {
      await fill(10);
    },
    async hidden5() {
      await hidden(5);
    },
    async hidden10() {
      await hidden(10);
    },
    async share() {
      S.classList.add('sharing');
      await arrange(0, 0);
      const n = cookies.length,
        { each, over } = fairShare(n);
      await sleep(200);
      const ask = pick(L.share, random);
      await say(ask);
      const a = await again(
        await wait('yn'),
        (v) => (v === 'yes') === (over === 0),
        () => say(ask),
        'yn',
      );
      const fits = (a === 'yes') === (over === 0);
      if (quick('share', fits)) {
        await yesMark();
        if (!quiet(fits)) await arrange(each, each);
      } else if (a === 'yes') {
        await say(L.shareYourself);
        allow(['tray', 'red', 'blue'], ['tray', 'red', 'blue']);
        await wait('done');
        lock();
        showPairs();
        await sleep(800);
        clearMarks();
        if (!(on('red').length === each && on('blue').length === each)) await arrange(each, each);
      } else await shareOut(each);
      if (!quick('share', fits)) {
        showPairs();
        await sleep(600);
      }
      if (!quiet(fits)) on('tray').forEach((c) => c.el.classList.add('glow'));
      await result(fits, L.shareResult(each, over));
      answered('share', fits);
      clearMarks();
      S.classList.remove('sharing');
    },
  };

  // In the game the stage lays the cookies out for a question that asks about the plates: all on red for
  // counting; for the same or not about half the time the same on both; for more or fewer never the same.
  // The game says how many go on each plate (task.red, task.blue), so that no question of a visit comes twice.
  const deal = async (step) => {
    const n = cookies.length;
    if (task?.red !== undefined && task?.blue !== undefined && step !== 'match') return arrange(task.red, task.blue);
    if (step === 'count') return arrange(n, 0);
    // One more: some on red, at least one left on the tray to roll under the cover. One less: two or more on red.
    if (step === 'add') return arrange(1 + Math.floor(random() * Math.min(4, n - 1)), 0);
    if (step === 'take') return arrange(Math.max(2, Math.min(n, 2 + Math.floor(random() * (n - 1)))), 0);
    if (step !== 'same' && step !== 'compare') return arrange(0, 0);
    if (step === 'same' && random() < 0.5) return arrange(Math.floor(n / 2), Math.floor(n / 2));
    const r = 1 + Math.floor(random() * (n - 1));
    return arrange(r, r === n - r ? n - r - 1 : n - r);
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
  const run = async () => {
    if (!tasks) {
      for (const step of steps) {
        if (!goesOn(misses)) break;
        await ask[step]();
        lock();
        await sleep(300);
      }
      return;
    }
    // The game's questions are all asked (the game decides how many).
    for (const t of tasks) {
      task = t;
      if (t !== tasks[0] || cookies.length !== t.cookies) restock(t.cookies);
      await deal(t.step);
      taskAt = performance.now();
      await ask[t.step]();
      lock();
      await sleep(300);
    }
  };

  try {
    if ((await Promise.race([run(), stopping])) === 'stopped') return { results, progress, stopped: true };
    progress = finishRun(progress);
    // The goodbye is a little hop of the cookies, not a sentence.
    clearMarks();
    cookies.forEach((c) => c.el.classList.add('hop'));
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
