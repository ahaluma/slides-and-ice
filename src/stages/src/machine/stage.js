// The machine on the screen (docs/stages.md): a dark wall, a light floor, a big vending machine. The game's
// voice asks; the machine shows what the numeral or the money does. The tasks and the progress are pure
// (src/machine/plan.js); this file draws, moves and speaks. The common parts are in src/practice/kit.js.
//
//   playMachine({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
import { createStage, INK, px, choose } from '../practice/kit.js';
import { level, secure, record, planRun, numeralTask, moneyTask, pay, coinsFor } from './plan.js';
import { LINES } from './lines.js';
import { SOURCE } from '../core/languages.js';

// The things in the machine, drawn in a box of 100.
const ITEM_SVG = {
  apple:
    '<circle cx="50" cy="56" r="38" fill="#D93B3B" stroke="#3B2A1A" stroke-width="5"/><path d="M50 18 V30" stroke="#3B2A1A" stroke-width="5"/><path d="M52 22 Q66 8 78 16 Q66 28 52 22Z" fill="#5DBB4C" stroke="#3B2A1A" stroke-width="2"/>',
  juice:
    '<rect x="26" y="20" width="48" height="74" rx="8" fill="#F28C28" stroke="#3B2A1A" stroke-width="5"/><rect x="34" y="40" width="32" height="26" fill="#FFE2A8"/><path d="M56 20 L64 4" stroke="#3B2A1A" stroke-width="5"/>',
  ball: '<circle cx="50" cy="52" r="42" fill="#3D7FD9" stroke="#3B2A1A" stroke-width="5"/><path d="M10 52 Q50 30 90 52" fill="none" stroke="#FFF3D6" stroke-width="7"/>',
  star: '<path d="M50 6 L62 38 L96 38 L68 58 L78 92 L50 72 L22 92 L32 58 L4 38 L38 38 Z" fill="#F2C230" stroke="#3B2A1A" stroke-width="5" stroke-linejoin="round"/>',
  duck: '<ellipse cx="50" cy="66" rx="40" ry="24" fill="#F2C230" stroke="#3B2A1A" stroke-width="5"/><circle cx="66" cy="34" r="18" fill="#F2C230" stroke="#3B2A1A" stroke-width="5"/><path d="M82 34 L98 38 L82 44Z" fill="#F28C28" stroke="#3B2A1A" stroke-width="3"/><circle cx="70" cy="30" r="3" fill="#3B2A1A"/>',
  pear: '<path d="M50 10 Q62 30 66 46 Q88 64 74 86 Q50 100 26 86 Q12 64 34 46 Q38 30 50 10Z" fill="#9BC53D" stroke="#3B2A1A" stroke-width="5"/>',
  car: '<rect x="6" y="40" width="88" height="30" rx="10" fill="#E5534B" stroke="#3B2A1A" stroke-width="5"/><path d="M24 40 L34 22 H66 L78 40Z" fill="#9FD8FF" stroke="#3B2A1A" stroke-width="5"/><circle cx="28" cy="74" r="11" fill="#3B2A1A"/><circle cx="74" cy="74" r="11" fill="#3B2A1A"/>',
  cookie:
    '<circle cx="50" cy="50" r="42" fill="#D9A25F" stroke="#3B2A1A" stroke-width="5"/><circle cx="36" cy="38" r="6" fill="#5A3A20"/><circle cx="62" cy="34" r="5" fill="#5A3A20"/><circle cx="56" cy="62" r="6" fill="#5A3A20"/><circle cx="34" cy="64" r="5" fill="#5A3A20"/>',
  flower:
    '<g fill="#E86BA8" stroke="#3B2A1A" stroke-width="4"><circle cx="50" cy="24" r="16"/><circle cx="76" cy="44" r="16"/><circle cx="66" cy="74" r="16"/><circle cx="34" cy="74" r="16"/><circle cx="24" cy="44" r="16"/></g><circle cx="50" cy="50" r="14" fill="#F2C230" stroke="#3B2A1A" stroke-width="4"/>',
  fish: '<path d="M10 50 Q40 14 76 50 Q40 86 10 50Z" fill="#3FA9C4" stroke="#3B2A1A" stroke-width="5"/><path d="M74 50 L96 30 V70Z" fill="#3FA9C4" stroke="#3B2A1A" stroke-width="5" stroke-linejoin="round"/><circle cx="30" cy="44" r="4" fill="#3B2A1A"/>',
};
const itemSvg = (id, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${ITEM_SVG[id]}</svg>`;
const dots = (n) => '<span></span>'.repeat(n);
// A coin: copper, its value written on it; a bigger coin for a bigger value.
const COIN = { 1: 64, 2: 74, 5: 86 };
const coinHtml = (v) => `<b>${v}</b>`;

const STYLE = `
.mc-stage .body{left:330px;top:30px;width:620px;height:620px;border-radius:30px;background:#D94F4F;border:6px solid ${INK};box-sizing:border-box;box-shadow:0 10px 0 rgba(0,0,0,.3);z-index:1}
.mc-stage .comp{width:100px;height:100px;border-radius:14px;background:#DDEFF8;border:4px solid ${INK};box-sizing:border-box;display:flex;align-items:center;justify-content:center;z-index:2}
.mc-stage .key{width:92px;height:92px;border-radius:50%;background:#fff;border:5px solid ${INK};box-sizing:border-box;box-shadow:0 7px 0 #1C1208;color:${INK};text-align:center;z-index:3;transition:transform .15s}
.mc-stage .key b{display:block;font-size:44px;line-height:1;font-weight:700;margin-top:10px}
.mc-stage .key.dots b{font-size:36px;margin-top:6px}
.mc-stage .key i{display:block;width:60px;margin:2px auto 0;line-height:0}
.mc-stage .key i span{display:inline-block;width:9px;height:9px;margin:1px;border-radius:50%;background:#5A3A20}
.mc-stage .key.down{transform:translateY(5px)}
.mc-stage .tray{left:450px;top:540px;width:380px;height:90px;border-radius:16px;background:#3B2A1A;z-index:2}
.mc-stage .item{z-index:5;transition:left .6s ease,top .6s ease-in,opacity .4s}
.mc-stage .coin{border-radius:50%;background:radial-gradient(circle at 35% 35%,#F7C27A,#C77C32 70%);border:4px solid ${INK};box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:#5A3010;z-index:6;transition:left .6s ease,top .6s ease,opacity .4s}
.mc-stage .coin b{font-size:30px;font-weight:700}
.mc-stage .slot{left:840px;top:150px;width:60px;height:140px;border-radius:12px;background:#3B2A1A;z-index:2}
.mc-stage .slot::after{content:'';position:absolute;left:24px;top:20px;width:12px;height:100px;border-radius:6px;background:#000}
.mc-stage .display{left:840px;top:310px;width:80px;height:70px;border-radius:12px;background:#17321F;border:4px solid ${INK};box-sizing:border-box;color:#7CF29A;font:700 44px/62px system-ui,sans-serif;text-align:center;z-index:2}
.mc-stage .label{left:400px;top:330px;width:200px;height:110px;border-radius:16px;background:#fff;border:5px solid ${INK};box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:10px;font:700 64px/1 Fredoka,sans-serif;color:${INK};z-index:3}
.mc-stage .window{left:400px;top:80px;width:400px;height:220px;border-radius:20px;background:#DDEFF8;border:5px solid ${INK};box-sizing:border-box;display:flex;align-items:center;justify-content:center;z-index:2}
`;

export async function playMachine({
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
    cls: 'mc-stage',
    style: STYLE,
    wall: '#3E3A5C',
    floor: '#D8C9A8',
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
  const { add, say, sleep, ring, laserOn, laserAt, wait, result, yesMark, answered, quick } = k;
  const close = async (skill, fits, text) => {
    if (quick(skill, fits)) await yesMark();
    await result(fits, text);
    answered(skill, fits);
  };

  const ask = {
    // Numerals: compartments with a button each. The voice names a number; the button pressed opens its own
    // compartment, and its thing drops into the tray.
    async numeral() {
      const task = k.fresh('numeral', (s) => numeralTask(s, random));
      k.open();
      add('abs body', 330, 30);
      add('abs tray', 450, 540);
      const rows = task.most > 5 ? 2 : 1,
        CX = 112;
      const x0 = 640 - (5 * CX - 12) / 2;
      const yC = rows === 1 ? 110 : 60,
        yK = (r) => yC + r * 230 + 114;
      const comps = [],
        keys = [];
      for (let n = 1; n <= task.most; n++) {
        const r = Math.floor((n - 1) / 5),
          c = (n - 1) % 5;
        const x = x0 + c * CX;
        comps.push(add('abs comp', x, yC + r * 230, itemSvg(task.items[n - 1], 76)));
        const key = add(
          `abs key${task.dots ? ' dots' : ''}`,
          x + 4,
          yK(r),
          `<b>${n}</b>${task.dots ? `<i>${dots(n)}</i>` : ''}`,
        );
        key.dataset.pick = String(n);
        keys.push(key);
      }
      await say(choose(L.press(task.n), random));
      const a = await wait('pick');
      const n = Number(a.pick);
      const fits = n === task.n;
      const drop = async (m, glow) => {
        keys[m - 1].classList.add('down');
        await sleep(250);
        keys[m - 1].classList.remove('down');
        const c = comps[m - 1],
          b = { x: parseFloat(c.style.left), y: parseFloat(c.style.top) };
        c.innerHTML = '';
        const it = add('abs item', b.x + 12, b.y + 12, itemSvg(task.items[m - 1], 76));
        await sleep(50);
        px(it, 600 + (glow ? -90 : 30), 548);
        await sleep(700);
        if (glow) {
          it.classList.add('glow', 'wobble');
          await sleep(1000);
          it.classList.remove('wobble');
        }
        return it;
      };
      if (!fits) {
        await drop(n, true);
        laserOn(keys[task.n - 1]);
        await sleep(800);
        laserAt(null);
      }
      await drop(task.n, false);
      keys[task.n - 1].classList.add('glow');
      await close('numeral', fits, L.pressResult(task.n));
    },

    // Money: a price on the label; coins on the floor go into the slot, the display adds them up. With the
    // tick the machine decides: too little and nothing comes out, too much and the rest rolls back.
    async money() {
      const task = k.fresh('money', (s) => moneyTask(s, random));
      k.open();
      add('abs body', 330, 30);
      add('abs window', 400, 80, itemSvg(task.item, 150));
      add(
        'abs label',
        400,
        330,
        `<span>${task.price}</span><span class="coin" style="position:static;width:54px;height:54px"><b style="font-size:24px">ct</b></span>`,
      );
      add('abs slot', 840, 150);
      const display = add('abs display', 840, 310, '0');
      add('abs tray', 450, 540);
      const slotBox = { x: 820, y: 140, w: 100, h: 160 };
      const xs = task.coins.map((_, i) => 14 + (i % 3) * 100);
      const coins = task.coins.map((v, i) => {
        const s = COIN[v],
          x = xs[i] + (90 - s) / 2,
          y = 300 + Math.floor(i / 3) * 140 + (90 - s) / 2;
        const el = add('abs coin', x, y, coinHtml(v), `width:${s}px;height:${s}px`);
        el.dataset.pick = String(i);
        el.dataset.home = `${x},${y}`;
        return el;
      });
      const label = k.S.querySelector('.label');
      ring({ x: 400, y: 330, w: 200, h: 110 });
      await say(choose(L.money, random));
      ring();
      let paid = 0;
      const inSlot = [];
      const collect = async () => {
        for (;;) {
          const a = await wait('pick', { targets: [slotBox], done: inSlot.length > 0 });
          if (a === 'done') break;
          const i = Number(a.pick);
          const el = coins[i];
          delete el.dataset.pick;
          px(el, 846, 160);
          await sleep(400);
          el.style.opacity = 0;
          paid += task.coins[i];
          inSlot.push(i);
          display.textContent = String(paid);
          if (inSlot.length === coins.length) break;
        }
      };
      await collect();
      // At the gate, a first payment that is not the price: too much comes back out of the slot; then the
      // price and the display light up in turn, and the child pays again.
      await k
        .again(
          paid,
          (v) => v === task.price,
          async () => {
            if (paid > task.price) {
              for (const i of inSlot.splice(0)) {
                const el = coins[i],
                  [hx, hy] = el.dataset.home.split(',').map(Number);
                el.style.opacity = 1;
                px(el, hx, hy);
                el.dataset.pick = String(i);
              }
              paid = 0;
              display.textContent = '0';
              await sleep(700);
            }
            for (let r = 0; r < 2; r++)
              for (const el of [label, display]) {
                el.classList.add('glow');
                await sleep(600);
                el.classList.remove('glow');
                await sleep(150);
              }
          },
          null,
        )
        .then(() => (k.hinted ? collect() : null));
      const { enough, back } = pay(task.price, paid);
      const fits = paid === task.price;
      const item = async () => {
        const it = add('abs item', 560, 120, itemSvg(task.item, 110));
        await sleep(50);
        px(it, 585, 530);
        await sleep(800);
      };
      if (!enough) {
        // Nothing comes out: the display blinks; then the missing coins go in.
        display.classList.add('glow', 'wobble');
        await sleep(1300);
        display.classList.remove('wobble');
        const missing = coinsFor(task.price - paid);
        for (const v of missing) {
          const s = COIN[v],
            c = add('abs coin', 1150, 600, coinHtml(v), `width:${s}px;height:${s}px`);
          laserOn(c);
          await sleep(500);
          laserAt(null);
          px(c, 846, 160);
          await sleep(500);
          c.style.opacity = 0;
          paid += v;
          display.textContent = String(paid);
        }
        display.classList.remove('glow');
        await item();
      } else {
        await item();
        if (back) {
          // The rest rolls back into the tray, glowing.
          display.textContent = String(task.price);
          for (const v of coinsFor(back)) {
            const s = COIN[v],
              c = add('abs coin glow', 760, 470, coinHtml(v), `width:${s}px;height:${s}px`);
            await sleep(50);
            px(c, 700 + inSlot.length * 12, 560);
            await sleep(600);
          }
          await sleep(600);
        }
      }
      await close('money', fits, L.moneyResult(task.price));
    },
  };

  return k.run(ask, random);
}
