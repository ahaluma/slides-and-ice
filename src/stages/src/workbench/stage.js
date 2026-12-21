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
import { createStage, W, INK, px, choose as pick } from '../practice/kit.js';
import {
  planRun,
  record,
  secure,
  level,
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

// One block is one unit long: the boards, the gap and the rack are measured in it.
export const UNIT = 80;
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

const CAR =
  '<svg viewBox="0 0 110 64" aria-hidden="true"><rect x="8" y="18" width="94" height="28" rx="10" fill="#E5534B" stroke="#3B2A1A" stroke-width="4"/><path d="M28 18 L38 4 H70 L82 18 Z" fill="#9FD8FF" stroke="#3B2A1A" stroke-width="4" stroke-linejoin="round"/><circle cx="30" cy="50" r="11" fill="#3B2A1A"/><circle cx="80" cy="50" r="11" fill="#3B2A1A"/><circle cx="30" cy="50" r="4" fill="#ddd"/><circle cx="80" cy="50" r="4" fill="#ddd"/></svg>';

// The workbench's own things; the stage itself (wall, floor, cards, ring, laser, ticks) is the practice kit's
// (src/practice/kit.js), in the workbench's colours.
const CSS = `
.wb-stage .wall{background-image:radial-gradient(circle,#3B516B 5px,transparent 6px)}
.wb-stage .floor{box-shadow:inset 0 8px 0 #F6DDB0}
.wb-stage .tap-hint{top:200px}
.wb-stage .yes-mark{top:90px}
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
.wb-stage .row{position:absolute;height:44px;border:4px dashed #8A6A48;border-radius:8px;box-sizing:border-box;z-index:1}
.wb-stage .row b{position:absolute;left:-46px;top:2px;width:34px;height:34px;border-radius:50%;background:#3E2412;color:#C9A27A;font:700 20px/34px system-ui,sans-serif;text-align:center}
.wb-stage .ball{width:36px;height:36px;border-radius:50%;background:#E5534B;border:4px solid ${INK};box-sizing:border-box;z-index:6;transition:left .5s linear,top .35s ease-in}
.wb-stage .vessel{position:absolute;border:5px solid ${INK};border-top:none;border-radius:0 0 18px 18px;box-sizing:content-box;background:rgba(255,255,255,.55);overflow:hidden;transform-origin:50% 0;transition:left .8s ease,top .8s ease,transform .7s ease;z-index:3}
.wb-stage .vessel .water{position:absolute;left:0;right:0;bottom:0;background:#4FA8E8;transition:height 1.2s ease}
.wb-stage .vessel .rim{position:absolute;left:0;right:0;top:0;height:8px}
/* The jar looks like a glass jar, not like one more cup: a glass shine and a rim at its top. */
.wb-stage .jar{background:linear-gradient(90deg,rgba(230,244,255,.8) 0 14%,rgba(255,255,255,.95) 14% 24%,rgba(230,244,255,.8) 24%);z-index:2}
.wb-stage .jarlip{height:14px;border-radius:8px;background:#C9D6DF;border:5px solid ${INK};z-index:4}
.wb-stage .puddle{height:18px;border-radius:50%;background:#4FA8E8;opacity:.85;transition:width 1s ease,left 1s ease;z-index:1}
.wb-stage .stream{width:14px;background:#4FA8E8;border-radius:7px;z-index:2;transition:height .3s}
`;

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
  const kit = createStage({
    root,
    cls: 'wb-stage',
    style: CSS,
    wall: '#2E4057',
    floor: '#EAC98F',
    lines: LINES[lang] ?? LINES[SOURCE],
    mute,
    fast,
    progress,
    levels: { planRun, record, secure, level },
    lang,
    tasks,
    onAnswer,
    silentRight,
    hints,
    signal,
  });
  const {
    $,
    L,
    sleep,
    say,
    add,
    clearMarks,
    ring,
    laserAt,
    laserOn,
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
    // A run never asks the same question twice: a task of the step that this run has not asked yet.
    fresh,
  } = kit;
  // One scene per question, drawn fresh each time; `shown` is the question it shows.
  let scene = null,
    shown = null;
  const open = (id, html) => {
    shown = id;
    scene = kit.open(html);
    return scene;
  };
  // Choosing a board, a block or a cup: tap it, or drag it to the place the question is about (one place, so
  // it pulls from a generous distance). A tap on the place alone chooses nothing: the thing must be chosen.
  const onto = (box) => ({ targets: [box], tapTargets: false });
  // The thing chosen: its data-pick, a number where it is one (the boards, blocks and cups), else a side.
  const pickOf = (a) => (/^\d+$/.test(a.pick) ? Number(a.pick) : a.pick);

  // The board that lies over the gap after the reach question: the measure question uses it when it can.
  let bridge = null;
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
      ring(gapBox);
      await say(pick(L.reach, random));
      ring(gapBox);
      const a = pickOf(await wait('pick', onto(gapBox)));
      ring();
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
      ring(holeBox);
      await say(pick(L.fit, random));
      ring(holeBox);
      const a = pickOf(await wait('pick', onto(holeBox)));
      ring();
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
      const could = shown === 'reach' && bridge && fitsLength(kit.progress, bridge.len);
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
      const both = { x: 640 - ARM - 130, y: PY + 20, w: 2 * ARM + 260, h: 250 };
      ring(both);
      const line = pick(L.weigh, random);
      await say(line);
      ring(both);
      // The hint: only the scale itself could show which side is heavier, and that is the answer; so the
      // question is said once more, and the two things light up in turn.
      const a = pickOf(
        await again(
          await wait('pick'),
          (v) => pickOf(v) === task.down,
          async () => {
            await say(line);
            for (const p of Object.values(pans)) {
              p.classList.add('glow');
              await sleep(600);
              p.classList.remove('glow');
            }
          },
          'pick',
        ),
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
    task.lying.forEach((len, i) => {
      const home = [760 + (i % 2) * 40, 310 + i * 90];
      const b = add('board', ...home, '', `width:${len}px;background-color:${colours[i]}`);
      b.dataset.move = '';
      b.dataset.len = String(len);
      b.dataset.home = home.join(',');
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
      $('.done').classList.toggle('on', rows.every(Boolean));
    };
    const ball = add('abs ball', LEFT + 6, rowAt(n - 1).y - 36);
    const shelf = { x: LEFT - 60, y: rowAt(n - 1).y - 50, w: 470, h: BOTTOM + 44 - (rowAt(n - 1).y - 50) };
    ring(shelf);
    await say(pick(L.order, random));
    ring();
    let a;
    do {
      a = wait('done', { mover: { slots, place } });
      $('.done').classList.toggle('on', rows.every(Boolean));
      await a;
    } while (!rows.every(Boolean));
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
    add('abs jarlip', jx - 9, jy - 12, '', `width:${JAR.w + 18}px`);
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
    const fill = (frac) => {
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
      fill(frac);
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
    ring(jarBox);
    await say(pick(L.pour, random));
    ring(jarBox);
    // The hint: the chosen cup is poured, the jar shows not full or running over, and is emptied again.
    const first = await wait('pick', onto(jarBox));
    const a = pickOf(
      await again(
        first,
        (v) => pickOf(v) === task.right,
        async () => {
          ring();
          const out = await pourIn(pickOf(first));
          (out === 'low' ? jar : puddle).classList.add('glow');
          await sleep(1100);
          (out === 'low' ? jar : puddle).classList.remove('glow');
          fill(0);
          puddle.style.width = '0';
          puddle.style.left = '640px';
          await sleep(1300);
          ring(jarBox);
        },
        'pick',
        onto(jarBox),
      ),
    );
    ring();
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
        fill(0);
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
      ring(holeBox);
      const a = pickOf(await wait('pick', onto(holeBox)));
      ring();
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

  // The goodbye is a little hop of what is on the bench, not a sentence.
  return kit.run(ask, random, { hop: '.board,.blk,.cube,.car,.pan' });
}
