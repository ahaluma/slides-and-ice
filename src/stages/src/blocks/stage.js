// The building corner on the screen (docs/stages.md): a dark wall, a light table, blocks, a ramp, a tower, a
// mosaic with a mirror line and a marble run. The game's voice asks; the things show what happens. The tasks and
// the progress are pure (src/blocks/plan.js); this file draws, moves and speaks. The common parts are in
// src/practice/kit.js.
//
//   playBlocks({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
import { createStage, INK, px, choose } from '../practice/kit.js';
import { level, secure, record, planRun, mirrorTask, mirrorBreaks, solidsTask, ROLLS, chanceTask } from './plan.js';
import { LINES } from './lines.js';
import { SOURCE } from '../core/languages.js';

const SOLID = 110;
// The solids, seen from the side, in a box of 100.
const SOLID_SVG = {
  ball: '<circle cx="50" cy="52" r="44" fill="#E5534B" stroke="#3B2A1A" stroke-width="5"/><ellipse cx="34" cy="34" rx="13" ry="9" fill="rgba(255,255,255,.45)"/>',
  cube: '<path d="M10 30 L30 10 H92 V72 L72 92 H10 Z" fill="#2F6DB8" stroke="#3B2A1A" stroke-width="5" stroke-linejoin="round"/><path d="M10 30 H72 V92" fill="none" stroke="#3B2A1A" stroke-width="5"/><path d="M72 30 L92 10" stroke="#3B2A1A" stroke-width="5"/><rect x="12" y="32" width="58" height="58" fill="#3D7FD9"/>',
  pyramid:
    '<path d="M50 6 L94 92 H6 Z" fill="#F2C230" stroke="#3B2A1A" stroke-width="5" stroke-linejoin="round"/><path d="M50 6 L62 92" stroke="#3B2A1A" stroke-width="4"/>',
  roll: '<rect x="20" y="22" width="62" height="70" fill="#3FA34D" stroke="#3B2A1A" stroke-width="5"/><ellipse cx="82" cy="57" rx="12" ry="35" fill="#62C46E" stroke="#3B2A1A" stroke-width="5"/><ellipse cx="20" cy="57" rx="12" ry="35" fill="#3FA34D" stroke="#3B2A1A" stroke-width="5"/>',
};
const solidSvg = (id, size = SOLID) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" style="overflow:visible">${SOLID_SVG[id]}</svg>`;
const CUP_FILL = { red: '#E5534B', blue: '#3D7FD9', yellow: '#F2C230' };

const STYLE = `
.bk-stage .solid{width:${SOLID}px;height:${SOLID}px;z-index:4;transition:left .7s ease,top .7s ease,transform .7s ease}
.bk-stage .solid.roll-away{transition:left 1.6s ease-in,top 1.6s ease-in,transform 1.6s ease-in}
.bk-stage .cell{border:2px solid rgba(59,42,26,.25);box-sizing:border-box;background:#FFF8E8}
.bk-stage .mcard{border:5px solid ${INK};border-radius:16px;background:#FFF8E8;padding:8px;box-sizing:content-box;z-index:4;transition:left .6s ease,top .6s ease}
.bk-stage .marble{width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#9AA4B5 45%,#5D6778);border:3px solid ${INK};box-sizing:border-box;z-index:6;transition:left .32s linear,top .32s linear}
.bk-stage .cup{width:150px;height:100px;border:5px solid ${INK};border-top:none;border-radius:0 0 30px 30px;box-sizing:border-box;z-index:3}
`;

export async function playBlocks({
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
    cls: 'bk-stage',
    style: STYLE,
    wall: '#2E4A3F',
    floor: '#EAC98F',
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
    // Solids: a ramp or a tower, and blocks on the table. The chosen block goes on top: one that rolls, rolls
    // away; one that does not, stays.
    async solids() {
      const task = k.fresh('solids', (s) => solidsTask(s, random));
      k.open();
      let place, top;
      if (task.where === 'slope') {
        add(
          'abs',
          0,
          0,
          `<svg width="1280" height="720" aria-hidden="true"><path d="M260 330 L1020 520 H260 Z" fill="#B7793F" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></svg>`,
          'z-index:2',
        );
        top = [300, 236];
        place = { x: 280, y: 230, w: 160, h: 130 };
      } else {
        // A tower of three wooden blocks, its top flat.
        for (let i = 0; i < 3; i++)
          add(
            'abs',
            570,
            520 - (i + 1) * 90,
            '',
            `width:140px;height:90px;background:${['#B7793F', '#C98B4E', '#B7793F'][i]};border:5px solid ${INK};box-sizing:border-box;border-radius:6px;z-index:2`,
          );
        top = [585, 140];
        place = { x: 560, y: 130, w: 160, h: 130 };
      }
      const gap = 260,
        x0 = Math.round(640 - ((task.blocks.length - 1) * gap) / 2 - SOLID / 2);
      const els = task.blocks.map((b, i) => {
        const el = add('abs solid', x0 + i * gap, 560, solidSvg(b));
        el.dataset.pick = String(i);
        return el;
      });
      // On the slope, the blocks wait on the right, away from the top of the ramp.
      if (task.where === 'slope') els.forEach((el, i) => px(el, 620 + i * 220, 560));
      else els.forEach((el, i) => px(el, 120 + i * 230, 560));
      ring(place);
      await say(choose(task.where === 'slope' ? L.slope : L.tower, random));
      ring();
      let a = await wait('pick', { targets: [place] });
      const tryOn = async (el, id) => {
        delete el.dataset.pick;
        px(el, ...top);
        await sleep(800);
        if (ROLLS[id]) {
          el.classList.add('roll-away');
          if (task.where === 'slope') {
            px(el, 1060, 430);
            el.style.transform = 'rotate(540deg)';
          } else {
            px(el, 1000, 560);
            el.style.transform = 'rotate(360deg)';
          }
          await sleep(1700);
        } else {
          el.classList.add('wobble');
          await sleep(1000);
          el.classList.remove('wobble');
        }
      };
      // At the gate the first try is the hint: the chosen block is tried on the ramp or the tower and comes back
      // (a block that rolled away comes back too), then the child chooses again.
      a = await k.again(
        a,
        (v) => Number(v.pick) === task.answer,
        async () => {
          const j = Number(a.pick),
            el = els[j],
            back = task.where === 'slope' ? [620 + j * 220, 560] : [120 + j * 230, 560];
          await tryOn(el, task.blocks[j]);
          el.classList.remove('roll-away');
          el.style.transform = '';
          px(el, ...back);
          el.dataset.pick = String(j);
          await sleep(800);
        },
        'pick',
        { targets: [place] },
      );
      const i = Number(a.pick);
      const fits = i === task.answer;
      await tryOn(els[i], task.blocks[i]);
      if (!fits) {
        els[i].classList.add('glow');
        await sleep(600);
        els[i].classList.remove('glow');
        if (!ROLLS[task.blocks[i]]) {
          px(els[i], ...(task.where === 'slope' ? [900, 560] : [120 + i * 230, 560]));
          await sleep(700);
        }
        laserOn(els[task.answer]);
        await sleep(700);
        laserAt(null);
        await tryOn(els[task.answer], task.blocks[task.answer]);
      }
      const right = L.solid[task.blocks[task.answer]];
      await close('solids', fits, task.where === 'slope' ? L.rolls(right) : L.stays(right));
    },

    // Symmetry: half a mosaic left of the mirror line; the other half to choose. The chosen half is laid on the
    // right: where it does not meet the left half in the mirror, its cells glow.
    async mirror() {
      const task = k.fresh('mirror', (s) => mirrorTask(s, random));
      k.open();
      const rows = task.half.length,
        cols = task.half[0].length,
        C = 64,
        y0 = 280;
      const grid = (cells, x, y, size, dashed = false) => {
        const out = [];
        cells.forEach((row, r) =>
          row.forEach((v, c) => {
            out.push(
              add(
                'abs cell',
                x + c * size,
                y + r * size,
                '',
                `width:${size}px;height:${size}px;${v ? `background:${v}` : dashed ? 'background:transparent;border-style:dashed' : ''}`,
              ),
            );
          }),
        );
        return out;
      };
      grid(task.half, 640 - cols * C, y0, C);
      grid(
        task.half.map((r) => r.map(() => null)),
        640,
        y0,
        C,
        true,
      );
      add(
        'abs',
        637,
        y0 - 20,
        '',
        `width:6px;height:${rows * C + 40}px;background:repeating-linear-gradient(${INK} 0 12px,transparent 12px 22px);z-index:5`,
      );
      const S = 26,
        cw = cols * S + 16,
        gap = 70,
        n = task.cards.length;
      const x0 = Math.round(640 - (n * cw + (n - 1) * gap) / 2),
        cy = y0 + rows * C + 30;
      const cards = task.cards.map((cells, i) => {
        const el = add('abs mcard', x0 + i * (cw + gap), cy, '', `width:${cols * S}px;height:${rows * S}px`);
        cells.forEach((row, r) =>
          row.forEach((v, c) => {
            const d = document.createElement('div');
            d.className = 'abs cell';
            d.style.cssText = `left:${8 + c * S}px;top:${8 + r * S}px;width:${S}px;height:${S}px;${v ? `background:${v}` : ''}`;
            el.appendChild(d);
          }),
        );
        el.dataset.pick = String(i);
        return el;
      });
      const place = { x: 640, y: y0, w: cols * C, h: rows * C };
      ring(place);
      await say(choose(L.mirror, random));
      ring();
      const a = await wait('pick', { targets: [place] });
      const lay = async (cells) => {
        const els = grid(cells, 640, y0, C);
        els.forEach((e) => {
          e.style.zIndex = 4;
        });
        await sleep(700);
        const bad = mirrorBreaks(task.half, cells);
        for (const [r, c] of bad) els[r * cols + c].classList.add('glow', 'wobble');
        await sleep(bad.length ? 1500 : 500);
        return { els, bad };
      };
      const i = Number(a.pick);
      cards[i].style.visibility = 'hidden';
      const first = await lay(task.cards[i]);
      const fits = first.bad.length === 0;
      if (!fits) {
        first.els.forEach((e) => e.remove());
        cards[i].style.visibility = '';
        laserOn(cards[task.answer]);
        await sleep(700);
        laserAt(null);
        cards[task.answer].style.visibility = 'hidden';
        await lay(task.right);
      }
      await close('mirror', fits, L.mirrorResult);
    },

    // Chance: a marble run that splits into channels; cups at the ends. The marbles roll one after another.
    async chance() {
      const task = k.fresh('chance', (s) => chanceTask(s, random));
      k.open();
      const n = task.channels.length;
      const chx = n === 2 ? [460, 820] : [380, 640, 900];
      const cupx = task.kind === 'more' ? [820, 460] : chx;
      // Where each channel ends: in its cup.
      const end = (i) => cupx[task.kind === 'more' ? task.channels[i] : i];
      const path = (i) => [
        [640, 262],
        [640, 340],
        [chx[i], 420],
        [chx[i], 470],
        [end(i), 540],
      ];
      const lines = task.channels
        .map(
          (_, i) =>
            `<polyline points="${path(i)
              .map((p) => p.join(','))
              .join(
                ' ',
              )}" fill="none" stroke="#7A4A26" stroke-width="44" stroke-linejoin="round" stroke-linecap="round"/>`,
        )
        .join('');
      const inner = task.channels
        .map(
          (_, i) =>
            `<polyline points="${path(i)
              .map((p) => p.join(','))
              .join(
                ' ',
              )}" fill="none" stroke="#C99A62" stroke-width="30" stroke-linejoin="round" stroke-linecap="round"/>`,
        )
        .join('');
      add('abs', 0, 0, `<svg width="1280" height="720" aria-hidden="true">${lines}${inner}</svg>`, 'z-index:2');
      const cups = task.cups.map((c, i) => {
        const el = add('abs cup', cupx[i] - 75, 540, '', `background:${CUP_FILL[c]}`);
        return el;
      });
      if (task.kind === 'can')
        add(
          'abs',
          chx[task.shut] - 40,
          438,
          '',
          `width:80px;height:22px;background:#5E3719;border:4px solid ${INK};border-radius:6px;z-index:5`,
        );
      const cupBox = (i) => ({ x: cupx[i] - 75, y: 540, w: 150, h: 100 });
      const inCup = task.cups.map(() => 0);
      const roll = async (ch) => {
        const m = add('abs marble', 623, 230);
        for (const [x, y] of path(ch)) {
          px(m, x - 17, y - 17);
          await sleep(330);
        }
        const c = task.kind === 'more' ? task.channels[ch] : ch;
        px(m, cupx[c] - 60 + (inCup[c] % 4) * 30, 600 - Math.floor(inCup[c] / 4) * 30);
        inCup[c]++;
        await sleep(330);
      };
      let fits;
      if (task.kind === 'can') {
        const cup = L.cupName[task.cups[task.asked]];
        ring(cupBox(task.asked));
        await say(choose(L.can(cup), random));
        const a = await wait('yesno');
        ring();
        fits = a === task.answer;
        for (const ch of task.marbles) await roll(ch);
        if (!fits) {
          cups[task.asked].classList.add('glow');
          await sleep(900);
        }
        await close('chance', fits, task.answer === 'yes' ? L.canYes(cup) : L.canNo(cup));
      } else {
        cups.forEach((el, i) => {
          el.dataset.pick = task.cups[i];
        });
        ring(cupBox(0), cupBox(1));
        await say(choose(L.more, random));
        ring();
        const a = await wait('pick');
        cups.forEach((el) => delete el.dataset.pick);
        fits = a.pick === task.answer;
        ring(cupBox(task.cups.indexOf(a.pick)));
        for (const ch of task.marbles) await roll(ch);
        ring();
        if (!fits) {
          cups[task.cups.indexOf(task.answer)].classList.add('glow');
          await sleep(900);
        }
        await close('chance', fits, L.moreResult(L.cupName[task.answer]));
      }
    },
  };

  return k.run(ask, random);
}
