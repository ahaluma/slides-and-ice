// The toy room on the screen (docs/stages.md): a table, boxes, baskets, a toy train and little jobs. The
// game's voice asks; the ball (or the teddy, or the duck: THINGS in plan.js) lands where the child puts it, and the world shows whether that is the place
// asked for. The tasks and the progress are pure (src/toyroom/plan.js); this file draws, moves and speaks. The
// common parts are in src/practice/kit.js.
//
//   playToyroom({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
import { createStage, INK, px, choose } from '../practice/kit.js';
import { level, secure, record, planRun, whereTask, frontTask, sideTask, ordinalTask, orderTask, firstWrong, thingFor } from './plan.js';
import { LINES, linesFor } from './lines.js';
import { BALL, wherePlaces, frontPlaces, sidePlaces, ordinalPlaces, ballStart } from './places.js';
import { SOURCE } from '../core/languages.js';

const WOOD = '#C98A4B', COL = { red: '#E5534B', blue: '#3D7FD9', yellow: '#F2C230', green: '#3FA34D', purple: '#8E5CC4' };

// The teddy and the duck, for a change instead of the ball (thingFor in plan.js): as big as the ball, the same dark line.
const TOY = {
  teddy: `<svg viewBox="0 0 90 90" width="${BALL}" height="${BALL}" aria-hidden="true"><g stroke="${INK}" stroke-width="4"><circle cx="22" cy="16" r="10" fill="#B07A4F"/><circle cx="68" cy="16" r="10" fill="#B07A4F"/><ellipse cx="45" cy="66" rx="25" ry="21" fill="#B07A4F"/><circle cx="45" cy="34" r="23" fill="#B07A4F"/><ellipse cx="45" cy="42" rx="10" ry="8" fill="#E8C9A0"/></g><circle cx="37" cy="30" r="3.5" fill="${INK}"/><circle cx="53" cy="30" r="3.5" fill="${INK}"/><ellipse cx="45" cy="39" rx="4" ry="3" fill="${INK}"/><ellipse cx="45" cy="70" rx="12" ry="10" fill="#E8C9A0"/></svg>`,
  duck: `<svg viewBox="0 0 90 90" width="${BALL}" height="${BALL}" aria-hidden="true"><g stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M8 52 C8 80 78 86 82 56 C84 44 72 44 62 50 C54 54 30 52 8 52 Z" fill="#F2C230"/><circle cx="58" cy="30" r="18" fill="#F2C230"/><path d="M74 30 L88 34 L74 40 Z" fill="#F28C28"/></g><circle cx="62" cy="26" r="3.5" fill="${INK}"/><path d="M28 60 Q40 70 54 60" fill="none" stroke="#C99A1A" stroke-width="4" stroke-linecap="round"/></svg>`,
};

const STYLE = `
.tr-stage .ball.teddy,.tr-stage .ball.duck{border:none;background:none;line-height:0}
.tr-stage .ball{width:${BALL}px;height:${BALL}px;border-radius:50%;border:5px solid ${INK};box-sizing:border-box;background:radial-gradient(circle at 35% 35%,#fff 0 12%,transparent 13%),linear-gradient(90deg,#E5534B 0 33%,#F2C230 33% 66%,#3D7FD9 66%);z-index:7;transition:left .8s ease-in-out,top .8s ease-in-out}
.tr-stage .wood{background:${WOOD};border:5px solid ${INK};box-sizing:border-box;border-radius:8px}
.tr-stage .crate{border:6px solid ${INK};box-sizing:border-box;border-radius:10px;z-index:4;background-image:repeating-linear-gradient(0deg,transparent 0 46px,rgba(0,0,0,.18) 46px 52px)}
.tr-stage .spot{border:4px dashed rgba(59,42,26,.45);border-radius:50%;box-sizing:border-box;z-index:1}
.tr-stage .basket{width:170px;height:120px;border:6px solid ${INK};border-top-width:10px;border-radius:0 0 60px 60px;box-sizing:border-box;z-index:4;background-image:repeating-linear-gradient(90deg,transparent 0 24px,rgba(0,0,0,.2) 24px 28px)}
.tr-stage .wagon{width:150px;height:90px;border:6px solid ${INK};box-sizing:border-box;border-radius:10px;z-index:4}
.tr-stage .wheel{width:40px;height:40px;border-radius:50%;background:${INK};z-index:5}
.tr-stage .engine{z-index:4}
.tr-stage .rail{left:0;width:1280px;height:12px;background:#7A5A3A;z-index:2}
.tr-stage .step{width:150px;height:150px;border-radius:22px;background:#fff;border:5px solid ${INK};box-sizing:border-box;box-shadow:0 8px 0 #1C1208;z-index:8;transition:left .6s ease-in-out,top .6s ease-in-out;display:flex;align-items:center;justify-content:center}
.tr-stage .step svg{width:110px;height:110px}
.tr-stage .slot{width:150px;height:150px;border-radius:22px;border:4px dashed rgba(255,255,255,.7);box-sizing:border-box;color:rgba(255,255,255,.85);font:700 44px/142px Fredoka,sans-serif;text-align:center;z-index:2}
.tr-stage .lid{transform-origin:0 100%;transition:transform .7s ease-in-out;z-index:6}
.tr-stage .block{transition:left .8s ease-in-out,top .8s ease-in-out,transform .8s ease-in-out;z-index:5}
.tr-stage .stream{width:14px;border-radius:7px;background:#F28C28;z-index:5}
.tr-stage .juice{background:#F28C28;z-index:6;transition:height 1s ease-in-out}
.tr-stage .puddle{border-radius:50%;background:#F28C28;opacity:.85;z-index:3;transition:opacity .5s}
.tr-stage .jug{transform-origin:0 100%;transition:transform .7s ease-in-out;z-index:6}
`;

const ICON = {
  open: `<svg viewBox="0 0 110 110"><rect x="15" y="50" width="80" height="50" rx="6" fill="${WOOD}" stroke="${INK}" stroke-width="5"/><rect x="10" y="12" width="14" height="44" rx="4" fill="#A86E35" stroke="${INK}" stroke-width="5"/><path d="M60 40 V12 M48 24 L60 12 L72 24" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/></svg>`,
  ball: `<svg viewBox="0 0 110 110"><rect x="15" y="60" width="80" height="40" rx="6" fill="${WOOD}" stroke="${INK}" stroke-width="5"/><circle cx="55" cy="26" r="18" fill="#F2C230" stroke="${INK}" stroke-width="5"/><path d="M55 46 V56" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></svg>`,
  shut: `<svg viewBox="0 0 110 110"><rect x="15" y="50" width="80" height="50" rx="6" fill="${WOOD}" stroke="${INK}" stroke-width="5"/><rect x="10" y="38" width="90" height="14" rx="4" fill="#A86E35" stroke="${INK}" stroke-width="5"/><path d="M55 8 V30 M43 18 L55 30 L67 18" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/></svg>`,
  big: `<svg viewBox="0 0 110 110"><rect x="12" y="40" width="86" height="60" rx="6" fill="#3D7FD9" stroke="${INK}" stroke-width="5"/></svg>`,
  small: `<svg viewBox="0 0 110 110"><rect x="35" y="60" width="40" height="40" rx="5" fill="#F2C230" stroke="${INK}" stroke-width="5"/></svg>`,
  cup: `<svg viewBox="0 0 110 110"><path d="M30 40 H80 L74 100 H36 Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></svg>`,
  pour: `<svg viewBox="0 0 110 110"><path d="M20 30 H62 V92 H20 Z" fill="#F28C28" stroke="${INK}" stroke-width="5" transform="rotate(-30 40 60)"/><path d="M78 56 Q86 76 84 100" stroke="#F28C28" stroke-width="8" fill="none" stroke-linecap="round"/></svg>`,
};

export async function playToyroom({ root, lang = SOURCE, mute = false, fast = false, progress = {}, random = Math.random, tasks = null, onAnswer, silentRight = false, hints = false, signal = null, thing = thingFor(random) }) {
  const L = linesFor(lang, thing) ?? linesFor(SOURCE, thing) ?? LINES[SOURCE];
  const k = createStage({ root, cls: 'tr-stage', style: STYLE, wall: '#7A9E7E', floor: '#E8C9A0', lines: L, mute, fast, progress, lang, levels: { level, secure, record, planRun }, tasks, onAnswer, silentRight, hints, signal });
  const { add, say, sleep, mark, wait, result, yesMark, answered, quick, laserAt } = k;
  const close = async (skill, fits, text) => {
    if (quick(skill, fits)) await yesMark();
    await result(fits, text);
    answered(skill, fits);
  };
  const centre = (r) => [r.x + r.w / 2 - BALL / 2, r.y + r.h / 2 - BALL / 2];
  // The ball waits up in the corner; the child drags it to a place, or taps the place.
  const ballAt = (x = 1120, y = 60) => { const b = add(`abs ball ${thing}`, x, y, TOY[thing] ?? ''); b.dataset.pick = 'ball'; b.dataset.thing = thing; return b; };
  // Put the ball where the child chose; when it is not the place asked for, it glows, the laser dot shows the
  // right place, and the ball goes there.
  const place = async (ball, places, chosen, right, z = () => 7) => {
    delete ball.dataset.pick;
    ball.style.zIndex = z(chosen);
    px(ball, ...centre(places[chosen]));
    await sleep(1000);
    if (chosen === right) return true;
    ball.classList.add('glow', 'wobble');
    await sleep(1100);
    const r = places[right];
    laserAt(r.x + r.w / 2, r.y + r.h / 2);
    await sleep(900);
    ball.classList.remove('glow', 'wobble');
    ball.style.zIndex = z(right);
    px(ball, ...centre(r));
    await sleep(1000);
    laserAt(null);
    return false;
  };
  const spots = (places) => places.forEach((r) => add('abs spot', r.x, r.y, '', `width:${r.w}px;height:${r.h}px`));

  const table = (x) => {
    add('abs wood', x, 340, '', 'width:340px;height:34px;z-index:4');
    add('abs wood', x + 20, 370, '', 'width:28px;height:250px;z-index:4');
    add('abs wood', x + 292, 370, '', 'width:28px;height:250px;z-index:4');
  };
  const crate = (x, y, colour, w = 200, h = 200) => add('abs crate', x, y, '', `width:${w}px;height:${h}px;background-color:${colour}`);

  const ask = {
    // Where: a table (and a box at the top level).
    async where() {
      const task = k.fresh('where', (s) => whereTask(s, random));
      k.open();
      const two = task.furniture.includes('box');
      const { tx, places: R } = wherePlaces(two);
      table(tx);
      if (two) crate(820, 420, WOOD);
      const keys = task.places.map((p) => p.join('.'));
      const places = keys.map((p) => R[p]);
      spots(places);
      const start = ballStart('where', two);
      const ball = ballAt(start.x, start.y);
      await say(choose(L.where(keys[task.answer], !two), random));
      const a = await wait('pick', { targets: places });
      const fits = await place(ball, places, a.to, task.answer);
      await close('where', fits, L.whereResult(keys[task.answer], !two));
    },

    // In front, behind, between: the ball behind a box is half hidden by it.
    async front() {
      const task = k.fresh('front', (s) => frontTask(s, random));
      k.open();
      const two = task.boxes.length > 1;
      const { boxes: bx, places: R } = frontPlaces(two);
      Object.entries(bx).forEach(([c, x]) => crate(x, 400, COL[c]));
      const keys = task.places.map((p) => p.join('.'));
      const places = keys.map((p) => R[p]);
      spots(places);
      const start = ballStart('front', two);
      const ball = ballAt(start.x, start.y);
      const single = task.boxes.length === 1;
      await say(choose(L.where(keys[task.answer], single), random));
      const a = await wait('pick', { targets: places });
      const fits = await place(ball, places, a.to, task.answer, (i) => (keys[i].endsWith('behind') ? 3 : 7));
      await close('front', fits, L.whereResult(keys[task.answer], single));
    },

    // Left and right: baskets in a row.
    async side() {
      const task = k.fresh('side', (s) => sideTask(s, random));
      k.open();
      const places = sidePlaces(task.n);
      task.colours.forEach((c, i) => add('abs basket', places[i].x, 480, '', `background-color:${COL[c]}`));
      const start = ballStart('side');
      const ball = ballAt(start.x, start.y);
      await say(choose(L.side(task), random));
      const a = await wait('pick', { targets: places });
      const fits = await place(ball, places, a.to, task.answer, () => 3);
      await close('side', fits, L.sideResult(task));
    },

    // The order in a row: a toy train; the wagons are counted from the engine.
    async ordinal() {
      const task = k.fresh('ordinal', (s) => ordinalTask(s, random));
      k.open();
      const left = task.engine === 'left';
      add('abs rail', 0, 600);
      const { engineX, wagons } = ordinalPlaces(task.n, left);
      const flip = left ? '' : 'transform:scaleX(-1);';
      add('abs engine', engineX, 432, `<svg viewBox="0 0 150 180" width="150" height="180"><rect x="10" y="80" width="130" height="80" rx="10" fill="#3FA34D" stroke="${INK}" stroke-width="6"/><rect x="70" y="30" width="70" height="60" rx="8" fill="#3FA34D" stroke="${INK}" stroke-width="6"/><rect x="82" y="42" width="44" height="30" rx="4" fill="#9FD8FF" stroke="${INK}" stroke-width="5"/><rect x="22" y="40" width="26" height="44" fill="${INK}"/><circle cx="40" cy="166" r="16" fill="${INK}"/><circle cx="110" cy="166" r="16" fill="${INK}"/></svg>`, `width:150px;height:180px;${flip}`);
      const places = wagons.map((r, at) => {
        add('abs wagon', r.x, 490, '', `background-color:${['#E5534B', '#3D7FD9', '#F2C230', '#8E5CC4', '#F28C28'][at]}`);
        add('abs wheel', r.x + 18, 572);
        add('abs wheel', r.x + 92, 572);
        return r;
      });
      const start = ballStart('ordinal');
      const ball = ballAt(start.x, start.y);
      await say(choose(L.ordinal(task.nth), random));
      const a = await wait('pick', { targets: places });
      delete ball.dataset.pick;
      const fits = a.to === task.answer;
      ball.style.zIndex = 3;
      px(ball, ...centre({ ...places[a.to], y: 440, h: 100 }));
      await sleep(1000);
      if (!quick('ordinal', fits)) {
        // Counted from the engine, up to the wagon asked for.
        for (let i = 1; i <= task.nth; i++) {
          const at = left ? i - 1 : task.n - i;
          mark('num', wagonX(at) + 53, 420, `${i}.`);
          await say(`${L.ordinalWord(i)}${i < task.nth ? ',' : '.'}`);
        }
      }
      if (!fits) {
        ball.classList.add('glow', 'wobble');
        await sleep(1100);
        ball.classList.remove('glow', 'wobble');
        px(ball, ...centre({ ...places[task.answer], y: 440, h: 100 }));
        await sleep(1000);
      }
      await close('ordinal', fits, L.ordinalResult(task.nth));
    },

    // First and then: picture cards of the steps; the child chooses the order, the stage does the steps in it.
    async order() {
      const task = k.fresh('order', (s) => orderTask(s, random));
      k.open();
      const n = task.steps.length;
      const slotX = (i) => Math.round(640 - (n * 170 - 20) / 2) + i * 170;
      for (let i = 0; i < n; i++) add('abs slot', slotX(i), 40, String(i + 1));
      const cardX = (i) => Math.round(640 - (n * 190 - 40) / 2) + i * 190;
      const cards = task.cards.map((s, i) => { const c = add('abs step', cardX(i), 230, ICON[s]); c.dataset.pick = s; c.dataset.step = s; return c; });
      let chosen = [];
      const lay = async () => {
        chosen = [];
        for (let i = 0; i < n - 1; i++) {
          await say(choose(i === 0 ? L.first : L.then, random));
          const a = await wait('pick');
          const c = cards.find((x) => x.dataset.pick === a.pick);
          chosen.push(a.pick);
          delete c.dataset.pick;
          px(c, slotX(i), 40);
          await sleep(600);
        }
        const last = cards.find((c) => c.dataset.pick);
        chosen.push(last.dataset.pick);
        delete last.dataset.pick;
        px(last, slotX(n - 1), 40);
        await sleep(700);
      };
      // The stage does the job in the chosen order; it stops at the first step that does not work.
      const job = JOB[task.job.replace('3', '')](add, sleep);
      const play = async () => {
        for (let i = 0; i < n; i++) {
          const ok = await job.do(chosen[i]);
          if (!ok) {
            cards.find((c) => c.dataset.step === chosen[i]).classList.add('glow', 'wobble');
            await sleep(1300);
            break;
          }
        }
      };
      await lay();
      // At the gate the first try is the hint: the job is done in the chosen order and stops where it does not
      // work; then the cards go back to the table and the child lays them again.
      await k.again(chosen, (v) => firstWrong(task.job, v) === null, async () => {
        await play();
        cards.forEach((c) => { c.classList.remove('glow', 'wobble'); c.dataset.pick = c.dataset.step; });
        task.cards.forEach((st, i) => px(cards.find((c) => c.dataset.step === st), cardX(i), 230));
        await job.reset();
        await sleep(700);
      }, null);
      if (k.hinted) await lay();
      const wrong = firstWrong(task.job, chosen);
      const fits = wrong === null;
      await play();
      if (!fits) {
        // Again, in the right order, with the cards in their places.
        cards.forEach((c) => c.classList.remove('glow', 'wobble'));
        task.steps.forEach((s, i) => px(cards.find((c) => c.dataset.step === s), slotX(i), 40));
        await job.reset();
        for (const s of task.steps) await job.do(s);
      }
      await close('order', fits, L.orderResult[task.job]);
    },
  };

  // The little jobs: each step does what it would really do, and answers whether it worked.
  const JOB = {
    box(add, sleep) {
      let body, lid, ball, open, inside;
      const draw = () => {
        k.S.querySelectorAll('.job').forEach((e) => e.remove());
        body = add('abs job wood', 500, 470, '', 'width:280px;height:150px;z-index:5');
        lid = add('abs job wood lid', 490, 450, '', 'width:300px;height:26px;background:#A86E35');
        ball = add('abs job ball', 180, 520);
        open = false; inside = false;
      };
      draw();
      return {
        async reset() { draw(); await sleep(500); },
        async do(s) {
          if (s === 'open') { lid.style.transform = 'rotate(-100deg)'; open = true; await sleep(900); return true; }
          if (s === 'shut') { lid.style.transform = 'rotate(0deg)'; open = false; await sleep(900); return inside; }
          // The ball: into the open box, or it bounces off the lid.
          px(ball, 595, open ? 470 : 362);
          await sleep(900);
          if (open) { ball.style.zIndex = 4; inside = true; return true; }
          px(ball, 180, 520);
          await sleep(900);
          return false;
        },
      };
    },
    tower(add, sleep) {
      let big, small, down;
      const draw = () => {
        k.S.querySelectorAll('.job').forEach((e) => e.remove());
        big = add('abs job block', 160, 500, ICON.big.replace('viewBox="0 0 110 110"', 'viewBox="12 40 86 60" width="220" height="150" preserveAspectRatio="none"'), 'width:220px;height:150px');
        small = add('abs job block', 980, 530, ICON.small.replace('viewBox="0 0 110 110"', 'viewBox="35 60 40 40" width="100" height="100"'), 'width:100px;height:100px');
        down = [];
      };
      draw();
      return {
        async reset() { draw(); await sleep(500); },
        async do(s) {
          const el = s === 'big' ? big : small;
          const w = s === 'big' ? 220 : 100, h = s === 'big' ? 150 : 100;
          const top = down.length ? (down[0] === 'big' ? 620 - 150 : 620 - 100) - h : 620 - h;
          px(el, 640 - w / 2, top);
          await sleep(900);
          down.push(s);
          if (down.length === 2 && s === 'big') {
            // The big block does not hold on the small one: it tips off.
            el.style.transform = 'rotate(28deg)';
            px(el, 700, 620 - h);
            await sleep(900);
            return false;
          }
          return true;
        },
      };
    },
    cup(add, sleep) {
      let cup, juice, jug, puddle, placed;
      const draw = () => {
        k.S.querySelectorAll('.job').forEach((e) => e.remove());
        cup = add('abs job', 1000, 500, ICON.cup.replace('viewBox="0 0 110 110"', 'viewBox="28 38 54 64" width="120" height="140"'), 'width:120px;height:140px;z-index:5;transition:left .8s ease-in-out');
        jug = add('abs job jug', 660, 280, `<svg viewBox="0 0 120 150" width="120" height="150"><path d="M10 20 H90 V140 H10 Z" fill="#F28C28" stroke="${INK}" stroke-width="6"/><path d="M90 40 Q118 70 90 110" stroke="${INK}" stroke-width="6" fill="none"/></svg>`, 'width:120px;height:150px');
        juice = null; puddle = null; placed = false;
      };
      draw();
      return {
        async reset() { draw(); await sleep(500); },
        async do(s) {
          if (s === 'cup') { px(cup, 520, 480); placed = true; await sleep(900); return true; }
          jug.style.transform = 'rotate(-60deg)';
          await sleep(800);
          const stream = add('abs job stream', 578, 410, '', `height:${placed ? 80 : 200}px`);
          if (placed) {
            juice = add('abs job juice', 542, 610, '', 'width:76px;height:0');
            await sleep(50);
            juice.style.height = '70px'; juice.style.top = '540px';
            await sleep(1100);
            stream.remove();
            jug.style.transform = 'rotate(0deg)';
            await sleep(600);
            return true;
          }
          puddle = add('abs job puddle', 475, 595, '', 'width:220px;height:40px');
          await sleep(1000);
          stream.remove();
          jug.style.transform = 'rotate(0deg)';
          await sleep(600);
          return false;
        },
      };
    },
  };

  return k.run(ask, random);
}
