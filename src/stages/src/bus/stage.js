// The bus stop on the screen (docs/stages.md): a sky, a road with numbered stops, a bus, a big clock. The game's
// voice asks; the bus shows where it stops and whether it comes. The tasks and the progress are pure
// (src/bus/plan.js); this file draws, moves and speaks. The common parts are in src/practice/kit.js.
//
//   playBus({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
import { createStage, INK, px, choose } from '../practice/kit.js';
import { level, secure, record, planRun, pathTask, clockTask, handAngle } from './plan.js';
import { LINES } from './lines.js';
import { SOURCE } from '../core/languages.js';

const BUS =
  '<svg viewBox="0 0 170 90" width="170" height="90" aria-hidden="true"><rect x="6" y="8" width="158" height="62" rx="14" fill="#F2C230" stroke="#3B2A1A" stroke-width="5"/><rect x="20" y="18" width="30" height="24" rx="4" fill="#9FD8FF" stroke="#3B2A1A" stroke-width="4"/><rect x="58" y="18" width="30" height="24" rx="4" fill="#9FD8FF" stroke="#3B2A1A" stroke-width="4"/><rect x="96" y="18" width="30" height="24" rx="4" fill="#9FD8FF" stroke="#3B2A1A" stroke-width="4"/><rect x="134" y="18" width="24" height="40" rx="4" fill="#9FD8FF" stroke="#3B2A1A" stroke-width="4"/><circle cx="42" cy="72" r="13" fill="#3B2A1A"/><circle cx="128" cy="72" r="13" fill="#3B2A1A"/><circle cx="42" cy="72" r="5" fill="#ddd"/><circle cx="128" cy="72" r="5" fill="#ddd"/></svg>';

const STYLE = `
.bs-stage .road{left:0;top:470px;width:1280px;height:90px;background:#5B6270;border-top:5px solid ${INK};border-bottom:5px solid ${INK};box-sizing:border-box;z-index:1}
.bs-stage .road::after{content:'';position:absolute;left:0;right:0;top:38px;height:6px;background:repeating-linear-gradient(90deg,#fff 0 40px,transparent 40px 80px)}
.bs-stage .stop{width:70px;height:150px;z-index:3}
.bs-stage .stop .pole{position:absolute;left:31px;top:60px;width:8px;height:90px;background:#6B6B6B;border:2px solid ${INK}}
.bs-stage .stop .sign{position:absolute;left:0;top:0;width:70px;height:70px;border-radius:50%;background:#fff;border:5px solid #2E9B47;box-sizing:border-box;color:${INK};font:700 38px/60px Fredoka,sans-serif;text-align:center}
.bs-stage .bus{width:170px;height:90px;z-index:5;transition:left .9s ease-in-out}
.bs-stage .face{border-radius:50%;background:#fff;border:8px solid ${INK};box-sizing:border-box;z-index:2}
.bs-stage .hn{width:64px;height:64px;border-radius:50%;color:${INK};font:700 40px/64px Fredoka,sans-serif;text-align:center;z-index:4}
.bs-stage .hn.stroke::before{content:'';position:absolute;left:28px;top:16px;width:8px;height:32px;border-radius:4px;background:${INK}}
.bs-stage .hand{transform-origin:50% 100%;border-radius:8px;background:${INK};z-index:5;transition:transform 1.4s ease-in-out}
`;

export async function playBus({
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
    cls: 'bs-stage',
    style: STYLE,
    wall: '#7EC3EA',
    floor: '#9BC98A',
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
  const { add, say, sleep, ring, mark, wait, result, yesMark, answered, quick } = k;
  const close = async (skill, fits, text) => {
    if (quick(skill, fits)) await yesMark();
    await result(fits, text);
    answered(skill, fits);
  };

  const ask = {
    // The number path: numbered stops along the road, the bus at one of them. The child taps the stop where it
    // will stop; the bus drives stop by stop, and the stops it passes are counted.
    async path() {
      const task = k.fresh('path', (s) => pathTask(s, random));
      k.open();
      add('abs road', 0, 470);
      const n = task.last + 1,
        gap = task.last === 5 ? 200 : 108,
        x0 = Math.round(640 - ((n - 1) * gap) / 2);
      const sx = (s) => x0 + s * gap;
      const stops = Array.from({ length: n }, (_, s) => {
        const el = add('abs stop', sx(s) - 35, 320, `<div class="sign">${s}</div><div class="pole"></div>`);
        el.dataset.pick = String(s);
        return el;
      });
      const busAt = (s) => sx(s) - 85;
      const bus = add('abs bus', busAt(task.from), 470, BUS);
      if (task.dir < 0) bus.firstChild.style.transform = 'scaleX(-1)';
      await say(choose(task.dir > 0 ? L.on(task.by) : L.back(task.by), random));
      const a = await wait('pick');
      const chosen = Number(a.pick);
      const fits = chosen === task.to;
      stops.forEach((s) => delete s.dataset.pick);
      ring({ x: sx(chosen) - 35, y: 320, w: 70, h: 150 });
      await sleep(400);
      // The bus drives; each stop it reaches gets its count of stops over it, and the voice counts on (or
      // back) from the stop where it started: "drei, vier, fünf" (counting on, N18).
      for (let i = 1; i <= task.by; i++) {
        const s = task.from + task.dir * i;
        px(bus, busAt(s), 470);
        await sleep(900);
        mark('num', sx(s) - 22, 262, i);
        await say(`${L.number(s)}${i < task.by ? ',' : '.'}`);
      }
      ring();
      if (!fits) {
        stops[chosen].classList.add('glow', 'wobble');
        await sleep(1100);
      }
      await close(
        'path',
        fits,
        task.dir > 0 ? L.onResult(task.from, task.by, task.to) : L.backResult(task.from, task.by, task.to),
      );
    },

    // The clock: a big clock face with the hour hand at some hour. The child taps the hour the bus comes; the
    // hand turns there. At the bus's hour the bus comes; at another hour the stop stays empty, and the hand
    // turns on to the bus's hour.
    async clock() {
      const task = k.fresh('clock', (s) => clockTask(s, random));
      k.open();
      add('abs road', 0, 470);
      const cx = 470,
        cy = 400,
        R = 190;
      add('abs face', cx - R, cy - R, '', `width:${2 * R}px;height:${2 * R}px`);
      const hours = [];
      for (let h = 1; h <= 12; h++) {
        const ang = ((h * 30 - 90) * Math.PI) / 180,
          r = R - 42;
        const shown = task.all || h % 3 === 0;
        const el = add(
          `abs hn${shown ? '' : ' stroke'}`,
          cx + r * Math.cos(ang) - 32,
          cy + r * Math.sin(ang) - 32,
          shown ? String(h) : '',
        );
        if (!shown) el.style.transform = `rotate(${h * 30}deg)`;
        el.dataset.pick = String(h);
        hours.push(el);
      }
      add('abs hand', cx - 6, cy - 100, '', 'width:12px;height:100px;opacity:.85');
      const hand = add(
        'abs hand',
        cx - 9,
        cy - 80,
        '',
        `width:18px;height:80px;transform:rotate(${handAngle(task.start)}deg)`,
      );
      add('abs', cx - 16, cy - 16, '', `width:32px;height:32px;border-radius:50%;background:${INK};z-index:6`);
      add(
        'abs stop',
        1060,
        320,
        '<div class="sign" style="background:#F2C230;border-color:#2E9B47">H</div><div class="pole"></div>',
      );
      const bus = add('abs bus', 1300, 470, BUS);
      const line = choose(L.clock(task.hour), random);
      await say(line);
      // The hint: only the words name the hour, so the question is said once more.
      const a = await k.again(
        await wait('pick'),
        (v) => Number(v.pick) === task.hour,
        () => say(line),
        'pick',
      );
      const chosen = Number(a.pick);
      hours.forEach((h) => delete h.dataset.pick);
      const fits = chosen === task.hour;
      // The hand goes on round the clock, never back.
      let turned = handAngle(task.start);
      const turnTo = async (h) => {
        let to = handAngle(h);
        while (to <= turned) to += 360;
        turned = to;
        hand.style.transform = `rotate(${to}deg)`;
        await sleep(1500);
      };
      await turnTo(chosen);
      if (!fits) {
        // The bus does not come: the stop stays empty and glows.
        ring({ x: 1040, y: 300, w: 220, h: 260 });
        await sleep(1400);
        ring();
        hours[chosen - 1].classList.add('glow');
        await turnTo(task.hour);
      }
      px(bus, 1000, 470);
      await sleep(1000);
      await close('clock', fits, L.clockResult(task.hour));
    },
  };

  return k.run(ask, random);
}
