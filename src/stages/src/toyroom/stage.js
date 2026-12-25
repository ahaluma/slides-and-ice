// The toy room on the screen (docs/stages.md): a table, boxes, baskets, a toy train and getting dressed. The
// game's voice asks; the ball lands where the child puts it, and the world shows whether that is the place
// asked for. The tasks and the progress are pure (src/toyroom/plan.js); this file draws, moves and speaks. The
// common parts are in src/practice/kit.js.
//
//   playToyroom({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
import { createStage, INK, px, choose } from '../practice/kit.js';
import {
  level,
  secure,
  record,
  planRun,
  whereTask,
  frontTask,
  sideTask,
  ordinalTask,
  orderTask,
  firstWrong,
} from './plan.js';
import { LINES } from './lines.js';
import { BALL, wherePlaces, frontPlaces, sidePlaces, ordinalPlaces, ballStart } from './places.js';
import { wearer, worn, cardOf } from './clothes.js';
import { SOURCE } from '../core/languages.js';

const WOOD = '#C98A4B',
  COL = { red: '#E5534B', blue: '#3D7FD9', yellow: '#F2C230', green: '#3FA34D', purple: '#8E5CC4' };

const STYLE = `
.tr-stage .ball{width:${BALL}px;height:${BALL}px;border-radius:50%;border:5px solid ${INK};box-sizing:border-box;background:radial-gradient(circle at 35% 35%,#fff 0 12%,transparent 13%),linear-gradient(90deg,#E5534B 0 33%,#F2C230 33% 66%,#3D7FD9 66%);z-index:7;transition:left .8s ease-in-out,top .8s ease-in-out}
.tr-stage .wood{background:${WOOD};border:5px solid ${INK};box-sizing:border-box;border-radius:8px}
.tr-stage .crate{border:6px solid ${INK};box-sizing:border-box;border-radius:10px;z-index:4;background-image:repeating-linear-gradient(0deg,transparent 0 46px,rgba(0,0,0,.18) 46px 52px)}
.tr-stage .spot{border:4px dashed rgba(59,42,26,.45);border-radius:50%;box-sizing:border-box;z-index:1}
.tr-stage .basket{width:170px;height:120px;border:6px solid ${INK};border-top-width:10px;border-radius:0 0 60px 60px;box-sizing:border-box;z-index:4;background-image:repeating-linear-gradient(90deg,transparent 0 24px,rgba(0,0,0,.2) 24px 28px)}
.tr-stage .wagon{width:150px;height:90px;border:6px solid ${INK};box-sizing:border-box;border-radius:10px;z-index:4}
.tr-stage .wheel{width:40px;height:40px;border-radius:50%;background:${INK};z-index:5}
.tr-stage .engine{z-index:4}
.tr-stage .rail{left:0;width:1280px;height:12px;background:#7A5A3A;z-index:2}
.tr-stage .step{width:190px;height:190px;border-radius:22px;background:#fff;border:5px solid ${INK};box-sizing:border-box;box-shadow:0 8px 0 #1C1208;z-index:8;transition:left .6s ease-in-out,top .6s ease-in-out;display:flex;align-items:center;justify-content:center}
.tr-stage .step svg{width:150px;height:150px}
.tr-stage .slot{width:190px;height:190px;border-radius:22px;border:4px dashed rgba(255,255,255,.7);box-sizing:border-box;color:rgba(255,255,255,.85);font:700 56px/182px Fredoka,sans-serif;text-align:center;z-index:2}
.tr-stage .piece{z-index:5;transition:left .8s ease-in-out,top .8s ease-in-out,transform .8s ease-in-out}
`;

export async function playToyroom({
  root,
  lang = SOURCE,
  mute = false,
  fast = false,
  progress = {},
  random = Math.random,
  tasks = null,
  onAnswer,
  silentRight = false,
  hints = false,
  signal = null,
}) {
  const L = LINES[lang] ?? LINES[SOURCE];
  const k = createStage({
    root,
    cls: 'tr-stage',
    style: STYLE,
    wall: '#7A9E7E',
    floor: '#E8C9A0',
    lines: L,
    mute,
    fast,
    progress,
    lang,
    levels: { level, secure, record, planRun },
    tasks,
    onAnswer,
    silentRight,
    hints,
    signal,
  });
  const { add, say, sleep, mark, wait, result, yesMark, answered, quick, laserAt } = k;
  const close = async (skill, fits, text) => {
    if (quick(skill, fits)) await yesMark();
    await result(fits, text);
    answered(skill, fits);
  };
  const centre = (r) => [r.x + r.w / 2 - BALL / 2, r.y + r.h / 2 - BALL / 2];
  // The ball waits up in the corner; the child drags it to a place, or taps the place.
  const ballAt = (x = 1120, y = 60) => {
    const b = add('abs ball', x, y);
    b.dataset.pick = 'ball';
    return b;
  };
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
  const crate = (x, y, colour, w = 200, h = 200) =>
    add('abs crate', x, y, '', `width:${w}px;height:${h}px;background-color:${colour}`);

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
      add(
        'abs engine',
        engineX,
        432,
        `<svg viewBox="0 0 150 180" width="150" height="180"><rect x="10" y="80" width="130" height="80" rx="10" fill="#3FA34D" stroke="${INK}" stroke-width="6"/><rect x="70" y="30" width="70" height="60" rx="8" fill="#3FA34D" stroke="${INK}" stroke-width="6"/><rect x="82" y="42" width="44" height="30" rx="4" fill="#9FD8FF" stroke="${INK}" stroke-width="5"/><rect x="22" y="40" width="26" height="44" fill="${INK}"/><circle cx="40" cy="166" r="16" fill="${INK}"/><circle cx="110" cy="166" r="16" fill="${INK}"/></svg>`,
        `width:150px;height:180px;${flip}`,
      );
      const places = wagons.map((r, at) => {
        add(
          'abs wagon',
          r.x,
          490,
          '',
          `background-color:${['#E5534B', '#3D7FD9', '#F2C230', '#8E5CC4', '#F28C28'][at]}`,
        );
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
          mark('num', wagons[at].x + 53, 420, `${i}.`);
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

    // First and then: getting dressed. The child chooses the order of the clothes on the cards, and the
    // foot or the bear beside them puts them on in it.
    async order() {
      const task = k.fresh('order', (s) => orderTask(s, random));
      k.open();
      const n = task.steps.length;
      const SLOT_Y = 36,
        CARD_Y = 380;
      const slotX = (i) => Math.round(860 - (n * 220 - 30) / 2) + i * 220;
      for (let i = 0; i < n; i++) add('abs slot', slotX(i), SLOT_Y, String(i + 1));
      const cards = task.cards.map((s, i) => {
        const c = add('abs step', slotX(i), CARD_Y, cardOf(s));
        c.dataset.pick = s;
        c.dataset.step = s;
        return c;
      });
      let chosen = [];
      const lay = async () => {
        chosen = [];
        for (let i = 0; i < n - 1; i++) {
          await say(choose(i === 0 ? L.first : L.then, random));
          const a = await wait('pick');
          const c = cards.find((x) => x.dataset.pick === a.pick);
          chosen.push(a.pick);
          delete c.dataset.pick;
          px(c, slotX(i), SLOT_Y);
          await sleep(600);
        }
        const last = cards.find((c) => c.dataset.pick);
        chosen.push(last.dataset.pick);
        delete last.dataset.pick;
        px(last, slotX(n - 1), SLOT_Y);
        await sleep(700);
      };
      // The clothes go on in the chosen order; it stops at the first piece that does not go on.
      const job = dressing(task);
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
      // At the gate the first try is the hint: the clothes go on in the chosen order until one does
      // not; then the cards go back to the table and the child lays them again.
      await k.again(
        chosen,
        (v) => firstWrong(task.job, v) === null,
        async () => {
          await play();
          cards.forEach((c) => {
            c.classList.remove('glow', 'wobble');
            c.dataset.pick = c.dataset.step;
          });
          task.cards.forEach((st, i) =>
            px(
              cards.find((c) => c.dataset.step === st),
              slotX(i),
              CARD_Y,
            ),
          );
          await job.reset();
          await sleep(700);
        },
        null,
      );
      if (k.hinted) await lay();
      const wrong = firstWrong(task.job, chosen);
      const fits = wrong === null;
      await play();
      if (!fits) {
        // Again, in the right order, with the cards in their places.
        cards.forEach((c) => c.classList.remove('glow', 'wobble'));
        task.steps.forEach((s, i) =>
          px(
            cards.find((c) => c.dataset.step === s),
            slotX(i),
            SLOT_Y,
          ),
        );
        await job.reset();
        for (const s of task.steps) await job.do(s);
      }
      await close('order', fits, L.orderResult[task.job]);
    },
  };

  // Getting dressed: each piece goes on over what is worn already. A piece that belongs under something worn
  // does not go on: it stops at it and falls to the floor. `do` answers whether the piece went on.
  const dressing = (task) => {
    const at = { x: 110, y: 215 };
    let on;
    const draw = () => {
      k.S.querySelectorAll('.job').forEach((e) => e.remove());
      add('abs job', at.x, at.y, wearer(task.job === 'shoe' ? 'foot' : 'bear'), 'z-index:3');
      on = [];
    };
    draw();
    return {
      async reset() {
        draw();
        await sleep(500);
      },
      async do(piece) {
        const el = add('abs job piece', at.x + 420, at.y, worn(piece));
        el.dataset.piece = piece;
        await sleep(60);
        const rank = task.steps.indexOf(piece);
        if (on.every((p) => task.steps.indexOf(p) < rank)) {
          px(el, at.x, at.y);
          on.push(piece);
          await sleep(1000);
          return true;
        }
        px(el, at.x + 110, at.y);
        await sleep(900);
        el.classList.add('wobble');
        await sleep(1000);
        el.classList.remove('wobble');
        el.style.transform = 'rotate(50deg)';
        px(el, at.x + 270, at.y + 50);
        await sleep(900);
        return false;
      },
    };
  };

  return k.run(ask, random);
}
