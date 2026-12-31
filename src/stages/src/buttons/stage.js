// The button box on the screen (docs/stages.md): a table with a tin of buttons, a frame of ten, two rows of
// buttons and a glass jar. The game's voice asks; the stage shows how many there really are. The tasks and the
// progress are pure (src/buttons/plan.js); this file draws, moves and speaks. The common parts are in
// src/practice/kit.js.
//
//   playButtons({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
import { createStage, INK, px, choose } from '../practice/kit.js';
import { animalSvg } from '../practice/animals.js';
import {
  level,
  secure,
  record,
  planRun,
  glanceTask,
  fivesTask,
  keepTask,
  diffTask,
  guessTask,
  DICE,
  inFives,
} from './plan.js';
import { LINES } from './lines.js';
import { SOURCE } from '../core/languages.js';

const RED = '#E5534B',
  BLUE = '#3D7FD9',
  COLOURS = ['#E5534B', '#3D7FD9', '#3FA34D', '#F2C230', '#8E5CC4', '#F28C28'];

const STYLE = `
.bt-stage .btn{border-radius:50%;border:4px solid ${INK};box-sizing:border-box;z-index:4;transition:left .8s ease-in-out,top .8s ease-in-out,opacity .4s;
  background-image:radial-gradient(circle at 38% 38%,${INK} 0 8%,transparent 9%),radial-gradient(circle at 62% 38%,${INK} 0 8%,transparent 9%),radial-gradient(circle at 38% 62%,${INK} 0 8%,transparent 9%),radial-gradient(circle at 62% 62%,${INK} 0 8%,transparent 9%)}
.bt-stage .tin{border-radius:40px;background:#C9D6DF;border:6px solid ${INK};box-sizing:border-box;z-index:2}
.bt-stage .lid{border-radius:40px;background:#8FA7B8;border:6px solid ${INK};box-sizing:border-box;z-index:6;transition:top .6s ease-in-out}
.bt-stage .frame{background:#fff;border:6px solid ${INK};box-sizing:border-box;z-index:2;display:grid;grid-template-columns:repeat(5,90px);grid-auto-rows:90px}
.bt-stage .frame i{border:2px dashed #B8A58A;box-sizing:border-box}
.bt-stage .frame i:nth-child(5n){border-right:0}
.bt-stage .cloth{background:repeating-linear-gradient(45deg,#E5534B 0 24px,#F2F2F2 24px 48px);border:6px solid ${INK};box-sizing:border-box;border-radius:16px;z-index:6;transition:left .6s ease-in-out}
.bt-stage .pair{width:8px;background:${INK};border-radius:4px;z-index:3}
.bt-stage .bear{width:92px;height:92px;z-index:3}
.bt-stage .ice{width:58px;height:96px;z-index:4;transition:left .5s ease-in-out,top .5s ease-in-out}
.bt-stage .jar{border:6px solid ${INK};border-top:0;border-radius:0 0 50px 50px;background:rgba(200,235,255,.55);box-sizing:border-box;z-index:2;transition:opacity .5s}
.bt-stage .jar::before{content:'';position:absolute;left:-18px;right:-18px;top:-20px;height:26px;border-radius:10px;background:#C9D6DF;border:6px solid ${INK}}
`;

// A cone with one scoop.
const ICE = `<svg width="58" height="96" viewBox="0 0 58 96" aria-hidden="true" style="display:block"><path d="M10 40 L29 92 L48 40 Z" fill="#E8B467" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M18 42 L36 70 M40 42 L22 70" stroke="#B97F35" stroke-width="3"/><circle cx="29" cy="25" r="22" fill="#FFF3D9" stroke="${INK}" stroke-width="4"/><path d="M8 32 Q14 46 20 38 Q26 48 32 38 Q40 48 50 32" fill="#FFF3D9" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><ellipse cx="21" cy="17" rx="6" ry="4" fill="#fff"/></svg>`;

export async function playButtons({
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
    cls: 'bt-stage',
    style: STYLE,
    wall: '#4C6A85',
    floor: '#E2B98A',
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
  const { add, say, sleep, mark, wait, result, yesMark, answered, quick, count, cards, showCard } = k;
  const close = async (skill, fits, text) => {
    if (quick(skill, fits)) await yesMark();
    await result(fits, text);
    answered(skill, fits);
  };
  const button = (x, y, colour, size = 70) =>
    add('abs btn', x, y, '', `width:${size}px;height:${size}px;background-color:${colour}`);
  // The child's number; a number that fits gets only the tick when the skill is quick.
  const askNumber = async (lines, most, withDots = true) => {
    await say(choose(lines, random));
    cards(most, { withDots });
    const a = await wait('num');
    showCard(a, withDots);
    return a;
  };

  const ask = {
    // At a glance: the lid of the tin opens for a moment and closes again.
    async glance() {
      const task = k.fresh('glance', (s) => glanceTask(s, random));
      k.open();
      const tx = 330,
        ty = 300,
        tw = 620,
        th = 320;
      add('abs tin', tx, ty, '', `width:${tw}px;height:${th}px`);
      const colour = any(COLOURS);
      const list = [];
      const groups = task.groups;
      groups.forEach((g, gi) => {
        const cx = groups.length === 1 ? tx + tw / 2 : tx + (gi === 0 ? tw * 0.28 : tw * 0.72);
        DICE[g].forEach((p) =>
          list.push(button(cx - 135 + (p % 3) * 90 + 10, ty + 25 + Math.floor(p / 3) * 90, colour)),
        );
      });
      const lid = add('abs lid', tx - 10, ty - 10, '', `width:${tw + 20}px;height:${th + 20}px`);
      await sleep(700);
      lid.style.top = '-1400px';
      await sleep(600 + task.ms);
      lid.style.top = `${ty - 10}px`;
      await sleep(700);
      const a = await askNumber(L.glance, 6);
      const fits = a === task.n;
      lid.style.top = '-1400px';
      await sleep(700);
      if (!quick('glance', fits)) await count(list);
      await close('glance', fits, L.glanceResult(task.n));
    },

    // In rows of five: a frame of ten, a cloth slides over it after a moment.
    async fives() {
      const task = k.fresh('fives', (s) => fivesTask(s, random));
      k.open();
      const fx = 415,
        fy = 330;
      add('abs frame', fx, fy, '<i></i>'.repeat(10), 'width:462px;height:192px');
      const list = inFives(task.n).map(([c, r]) => button(fx + 6 + c * 90 + 10, fy + 6 + r * 90 + 10, BLUE));
      const cloth = add('abs cloth', -600, fy - 20, '', 'width:500px;height:232px');
      await sleep(700 + task.ms);
      cloth.style.left = `${fx - 19}px`;
      await sleep(700);
      const a = await askNumber(L.fives, 10, false);
      const fits = a === task.n;
      cloth.style.left = '1400px';
      await sleep(700);
      if (!quick('fives', fits)) await count(list);
      await close('fives', fits, L.fivesResult(task.n));
    },

    // The same after spreading: two rows, pairs one under the other; one row spreads out.
    async keep() {
      const task = k.fresh('keep', (s) => keepTask(s, random));
      k.open();
      const row = (n, gap) => Array.from({ length: n }, (_, i) => Math.round(640 - ((n - 1) * gap) / 2) + i * gap - 35);
      const yr = 320,
        yb = 480;
      const red = row(task.n, 110).map((x) => button(x, yr, RED));
      const blue = row(task.n, 110).map((x) => button(x, yb, BLUE));
      await sleep(1500);
      const wide = row(task.n, task.n > 5 ? 200 : 220),
        tight = row(task.n, 76);
      const [long, other] = task.spread === 'red' ? [red, blue] : [blue, red];
      long.forEach((b, i) => {
        b.style.left = `${wide[i]}px`;
      });
      if (task.squeeze)
        other.forEach((b, i) => {
          b.style.left = `${tight[i]}px`;
        });
      await sleep(1200);
      await say(choose(task.ask === 'same' ? L.keepSame : L.keepMore, random));
      // The hint: each red button lights up together with its blue one, pair by pair.
      const a = await k.again(
        await wait('yesno'),
        (v) => v === task.answer,
        async () => {
          for (let i = 0; i < task.n; i++) {
            red[i].classList.add('glow');
            blue[i].classList.add('glow');
            await sleep(600);
            red[i].classList.remove('glow');
            blue[i].classList.remove('glow');
            await sleep(120);
          }
        },
        'yesno',
      );
      const fits = a === task.answer;
      // The buttons slide back into pairs, one under the other.
      const back = row(task.n, 110);
      [...red, ...blue].forEach((b, i) => {
        b.style.left = `${back[i % task.n]}px`;
      });
      await sleep(1000);
      if (!quick('keep', fits)) {
        back.forEach((x) => add('abs pair', x + 31, yr + 70, '', `height:${yb - yr - 70}px`));
        await sleep(1400);
      }
      await close('keep', fits, L.keepResult(task.n));
    },

    // The difference: a row of bears, and an ice cream for each as long as there are any, handed out one by one.
    // "Who gets none?" asks for the difference in words a child of four knows; "how many more" is too hard.
    async diff() {
      const task = k.fresh('diff', (s) => diffTask(s, random));
      k.open();
      const gap = 118,
        x0 = Math.round(640 - ((task.bears - 1) * gap) / 2);
      const yb = 300,
        yi = 450;
      const bears = Array.from({ length: task.bears }, (_, i) =>
        add('abs bear', x0 + i * gap - 46, yb, animalSvg('bear', 92)),
      );
      const ices = Array.from({ length: task.ices }, (_, i) => add('abs ice', x0 + i * gap - 29, 760, ICE));
      const without = bears.slice(task.ices);
      await sleep(600);
      for (const ice of ices) {
        ice.style.top = `${yi}px`;
        await sleep(300);
      }
      await sleep(500);
      let a = await askNumber(L.diff, Math.max(4, task.answer + 1));
      // Every bear with an ice cream takes it up to its mouth; the others have none.
      const eat = (up) =>
        ices.forEach((ice) => {
          ice.style.top = `${up ? yb + 58 : yi}px`;
        });
      a = await k.again(
        a,
        (v) => v === task.answer,
        async () => {
          await sleep(400);
          k.hideCard();
          eat(true);
          await sleep(900);
          await k.blink(without);
          eat(false);
          await sleep(600);
        },
        'num',
      );
      if (k.hinted) showCard(a);
      const fits = a === task.answer;
      await sleep(400);
      eat(true);
      await sleep(700);
      if (!quick('diff', fits)) {
        without.forEach((b) => b.classList.add('glow'));
        await count(without);
      }
      await close('diff', fits, L.diffResult(task.answer));
    },

    // A guess: a jar of buttons for a moment, then a cloth; cards to choose; the buttons are poured out in fives.
    async guess() {
      const task = k.fresh('guess', (s) => guessTask(s, random));
      k.open();
      const jx = 500,
        jy = 290,
        jw = 280,
        jh = 330;
      const jar = add('abs jar', jx, jy, '', `width:${jw}px;height:${jh}px`);
      const size = 46;
      const list = Array.from({ length: task.n }, (_, i) => {
        const x = jx + 18 + Math.floor(random() * (jw - 36 - size));
        const y = jy + jh - 18 - size - Math.floor(random() * Math.min(jh - 60, 40 + task.n * 12));
        return button(x, y, COLOURS[i % COLOURS.length], size);
      });
      await sleep(task.ms);
      const cloth = add('abs cloth', -600, jy - 40, '', `width:${jw + 60}px;height:${jh + 60}px`);
      await sleep(50);
      cloth.style.left = `${jx - 30}px`;
      await sleep(700);
      await say(choose(L.guess, random));
      const nums = k.$('.nums');
      nums.innerHTML = task.cards
        .map((n) => `<button class="tile plain" data-a="${n}" aria-label="${n}"><b>${n}</b></button>`)
        .join('');
      nums.style.left = `${Math.round((1280 - (task.cards.length * 116 - 16)) / 2)}px`;
      // The hint: the cloth lifts once more for a look.
      const a = await k.again(
        await wait('num'),
        (v) => v === task.answer,
        async () => {
          cloth.style.left = '1400px';
          await sleep(600 + task.ms);
          cloth.style.left = `${jx - 30}px`;
          await sleep(700);
        },
        'num',
      );
      showCard(a, false);
      const fits = a === task.answer;
      cloth.style.left = '1400px';
      await sleep(600);
      // Poured out in rows of five, the rows side by side.
      jar.style.opacity = 0;
      const blocks = Math.ceil(task.n / 5),
        bw = 5 * 50,
        x0 = Math.round(640 - (blocks * (bw + 40) - 40) / 2);
      list.forEach((b, i) => px(b, x0 + Math.floor(i / 5) * (bw + 40) + (i % 5) * 50, 520));
      await sleep(1100);
      if (!quick('guess', fits)) {
        for (let r = 0; r < blocks; r++) {
          const upto = Math.min(task.n, (r + 1) * 5);
          mark('num', x0 + r * (bw + 40) + bw / 2 - 22, 460, upto);
          await say(`${L.number(upto)}${upto < task.n ? ',' : '.'}`);
          await sleep(300);
        }
      }
      await close('guess', fits, L.guessResult(task.n, task.answer));
    },
  };
  const any = (list) => list[Math.floor(random() * list.length)];

  return k.run(ask, random);
}
