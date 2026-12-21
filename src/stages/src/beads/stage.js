// The bead chain on the screen (docs/stages.md): a dark wall, a light table, chains of big beads on a wire. The
// game's voice asks; the chain shows what really comes. The tasks and the progress are pure
// (src/beads/plan.js); this file draws, moves and speaks. The common parts are in src/practice/kit.js.
//
//   playBeads({ root, lang, mute, fast, progress, random }) resolves to { results, progress }
//
// Choosing a bead: tap it, or drag it to the empty place, which pulls it in from a generous distance. Sorting:
// drag the bead to a box, or tap the box.
import { createStage, INK, px, choose } from '../practice/kit.js';
import {
  level,
  secure,
  record,
  planRun,
  sortTask,
  copyTask,
  nextTask,
  longTask,
  gapTask,
  transferTask,
  patternBreaks,
  coreTask,
  coreBreaks,
} from './plan.js';
import { LINES } from './lines.js';
import { SOURCE } from '../core/languages.js';

const BEAD = 76,
  STEP = 100;
// Moving a pattern to shapes: the game lays this many shapes first, as the example.
const GIVEN = 2;
const FILL = { red: '#E5534B', blue: '#3D7FD9', yellow: '#F2C230', green: '#3FA34D' };
const SHAPE_FILL = '#8E5CC4';
const SHAPE = {
  circle: '<circle cx="50" cy="50" r="44"/>',
  square: '<rect x="8" y="8" width="84" height="84" rx="6"/>',
  triangle: '<path d="M50 5 L96 90 L4 90 Z"/>',
};
// A bead: a coloured ball with a hole, or a purple shape.
export const beadSvg = (kind, size = BEAD) => {
  const body = SHAPE[kind]
    ? `<g fill="${SHAPE_FILL}" stroke="${INK}" stroke-width="5" stroke-linejoin="round">${SHAPE[kind]}</g>`
    : `<circle cx="50" cy="50" r="44" fill="${FILL[kind]}" stroke="${INK}" stroke-width="5"/><ellipse cx="34" cy="32" rx="12" ry="8" fill="rgba(255,255,255,.45)"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true" style="overflow:visible">${body}<circle cx="50" cy="50" r="7" fill="${INK}" opacity=".55"/></svg>`;
};
const holeSvg = (kind) =>
  `<svg width="90" height="90" viewBox="0 0 100 100" aria-hidden="true"><g fill="${INK}">${SHAPE[kind]}</g></svg>`;

const STYLE = `
.bd-stage .bead{width:${BEAD}px;height:${BEAD}px;z-index:4;transition:left .6s ease,top .6s ease,transform .4s ease,opacity .5s}
.bd-stage .wire{height:6px;border-radius:3px;background:${INK};z-index:2}
.bd-stage .slot{width:${BEAD}px;height:${BEAD}px;border:5px dashed #8A6A48;border-radius:50%;box-sizing:border-box;z-index:1}
.bd-stage .box{width:210px;height:150px;border:5px solid ${INK};border-radius:20px;box-sizing:border-box;box-shadow:0 8px 0 rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;z-index:2}
.bd-stage .seg{border:5px solid ${INK};border-radius:20px;background:#FFF8E8;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:6px;padding:0 10px;z-index:4;transition:left .6s ease,top .6s ease}
.bd-stage .fall{transform:translateY(260px) rotate(40deg);opacity:0}
`;

export async function playBeads({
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
    cls: 'bd-stage',
    style: STYLE,
    wall: '#3A3355',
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
  const ask1 = (key) => choose(L[key], random);

  // Where place i of a chain of n lies, centred, the beads' tops at y.
  const left = (n) => Math.round(640 - (n * STEP) / 2 + (STEP - BEAD) / 2);
  const at = (n, i, y) => [left(n) + i * STEP, y];
  const wire = (n, y) => add('abs wire', left(n) - 30, y + BEAD / 2 - 3, '', `width:${(n - 1) * STEP + BEAD + 60}px`);
  const bead = (kind, x, y, size = BEAD) =>
    add('abs bead', x, y, beadSvg(kind, size), `width:${size}px;height:${size}px`);
  const drawChain = (list, y, n = list.length) => {
    wire(n, y);
    return list.map((b, i) => bead(b, ...at(n, i, y)));
  };
  const slot = (x, y) => add('abs slot', x, y);
  const boxOf = (x, y, w = BEAD, h = BEAD) => ({ x, y, w, h });
  // The beads to choose from, on the table, far apart.
  const choices = (list, y = 560) => {
    const gap = 230,
      x0 = Math.round(640 - ((list.length - 1) * gap) / 2 - BEAD / 2);
    return list.map((b, i) => {
      const el = bead(b, x0 + i * gap, y);
      el.dataset.pick = String(i);
      el.dataset.home = `${x0 + i * gap},${y}`;
      return el;
    });
  };
  const home = (el) => px(el, ...el.dataset.home.split(',').map(Number));
  // The end of a question: the green tick when the answer is quick to confirm, then the result.
  const close = async (skill, fits, text) => {
    if (quick(skill, fits)) await yesMark();
    await result(fits, text);
    answered(skill, fits);
  };

  const ask = {
    // Sort: the beads come one by one; each goes into its box. A bead in the wrong box jumps out and goes to its
    // own box.
    async sort() {
      const task = k.fresh('sort', (s) => sortTask(s, random));
      k.open();
      const n = task.kinds.length,
        bw = 210,
        gap = n === 3 ? 90 : 200,
        x0 = Math.round(640 - (n * bw + (n - 1) * gap) / 2),
        by = 480;
      const boxes = task.kinds.map((kind, i) => {
        const x = x0 + i * (bw + gap);
        const inner = task.by === 'shape' ? holeSvg(kind) : '';
        const bg = task.by === 'shape' ? '#C9A27A' : FILL[kind];
        add('abs box', x, by, inner, `background:${bg}`);
        return { x, y: by, w: bw, h: 150 };
      });
      let fits = true;
      for (let j = 0; j < task.beads.length; j++) {
        const kind = task.beads[j];
        const b = bead(kind, 640 - BEAD / 2, 290);
        b.dataset.pick = '0';
        b.dataset.home = `${640 - BEAD / 2},290`;
        if (j === 0) {
          ring(boxOf(640 - BEAD / 2, 290));
          await say(ask1('sort'));
          ring();
        }
        const a = await wait('pick', { targets: boxes });
        delete b.dataset.pick;
        const into = (i, slot) => px(b, boxes[i].x + 20 + (slot % 4) * 44, boxes[i].y + 30 + Math.floor(slot / 4) * 30);
        const right = task.kinds.indexOf(kind);
        const inBox = task.beads.slice(0, j);
        into(a.to, inBox.length);
        await sleep(700);
        if (a.to !== right) {
          fits = false;
          b.classList.add('glow', 'wobble');
          px(b, boxes[a.to].x + bw / 2 - BEAD / 2, boxes[a.to].y - 90);
          await sleep(1100);
          b.classList.remove('glow', 'wobble');
          laserOn(b);
          await sleep(500);
          laserAt(null);
          into(right, inBox.length);
          await sleep(700);
        }
        b.style.transform = 'scale(.6)';
      }
      await close('sort', fits, L.sortResult);
    },

    // Copy: the chain on top, an empty wire below; each bead chosen goes on the next place. Then both chains
    // are compared place by place: a bead that differs glows and is changed.
    async copy() {
      const task = k.fresh('copy', (s) => copyTask(s, random));
      k.open();
      const n = task.model.length;
      const model = drawChain(task.model, 280);
      wire(n, 410);
      const slots = task.model.map((_, i) => slot(...at(n, i, 410)));
      const pal = choices(task.palette);
      const wireBox = boxOf(left(n), 410, (n - 1) * STEP + BEAD, BEAD);
      ring(wireBox);
      await say(ask1('copy'));
      ring();
      const built = [];
      for (let i = 0; i < n; i++) {
        const a = await wait('pick', { targets: [wireBox] });
        const kind = task.palette[Number(a.pick)];
        home(pal[Number(a.pick)]);
        built.push(bead(kind, ...at(n, i, 410)));
        built[i].dataset.kind = kind;
        slots[i].style.opacity = 0;
      }
      await sleep(500);
      const wrong = () => task.model.map((m, i) => (built[i].dataset.kind === m ? -1 : i)).filter((i) => i >= 0);
      // At the gate, the hint: the beads that do not match fall off, the bead above each place lights up, and the
      // child threads those places again.
      await k.again(
        wrong(),
        (v) => v.length === 0,
        async () => {
          for (const i of wrong()) {
            built[i].classList.add('wobble');
            await sleep(700);
            built[i].remove();
            slots[i].style.opacity = 1;
            model[i].classList.add('glow');
            await sleep(700);
            model[i].classList.remove('glow');
          }
        },
        null,
      );
      if (k.hinted) {
        for (const i of wrong()) {
          const a = await wait('pick', { targets: [wireBox] });
          const kind = task.palette[Number(a.pick)];
          home(pal[Number(a.pick)]);
          built[i] = bead(kind, ...at(n, i, 410));
          built[i].dataset.kind = kind;
          slots[i].style.opacity = 0;
        }
        await sleep(500);
      }
      const bad = wrong();
      const fits = bad.length === 0;
      for (const i of bad) {
        built[i].classList.add('glow', 'wobble');
        await sleep(900);
        built[i].classList.add('fall');
        await sleep(500);
        built[i] = bead(task.model[i], ...at(n, i, 410));
        built[i].classList.add('glow');
        await sleep(500);
      }
      await close('copy', fits, L.copyResult);
    },

    next: () =>
      nextLike(
        'next',
        k.fresh('next', (s) => nextTask(s, random)),
      ),
    long: () =>
      nextLike(
        'long',
        k.fresh('long', (s) => longTask(s, random)),
      ),

    // What is missing: one empty place in the chain.
    async gap() {
      const task = k.fresh('gap', (s) => gapTask(s, random));
      k.open();
      const n = task.full.length,
        y = 330;
      wire(n, y);
      task.full.forEach((b, i) => {
        if (i !== task.at) bead(b, ...at(n, i, y));
      });
      const [sx, sy] = at(n, task.at, y);
      slot(sx, sy);
      const place = boxOf(sx, sy);
      const opts = choices(task.choices);
      ring(place);
      await say(ask1('gap'));
      ring();
      const a = await wait('pick', { targets: [place] });
      const fits = await putIn(opts[Number(a.pick)], task.choices[Number(a.pick)], task.right, sx, sy);
      await close('gap', fits, L.chain(task.full));
    },

    // The same pattern with shapes: the chain of colours on top, the shapes below. The game lays the first two
    // shapes, each under its colour, so the child sees how colours become shapes, and goes on from there. Then
    // the chain of colours lies over the shapes: where the pattern breaks, the shapes glow and are changed.
    async transfer() {
      const task = k.fresh('transfer', (s) => transferTask(s, random));
      k.open();
      const n = task.model.length;
      const model = drawChain(task.model, 280);
      wire(n, 410);
      const slots = task.model.map((_, i) => slot(...at(n, i, 410)));
      const pal = choices(task.palette);
      const wireBox = boxOf(left(n), 410, (n - 1) * STEP + BEAD, BEAD);
      const kinds = [],
        built = [];
      // The example: the first two places (two different colours in every pattern here) get two shapes.
      for (let i = 0; i < GIVEN; i++) {
        await sleep(400);
        kinds.push(task.palette[i]);
        model[i].classList.add('glow');
        built.push(bead(kinds[i], ...at(n, i, 410)));
        built[i].classList.add('glow');
        slots[i].style.opacity = 0;
        await sleep(700);
        model[i].classList.remove('glow');
        built[i].classList.remove('glow');
      }
      ring(wireBox);
      await say(ask1('transfer'));
      ring();
      for (let i = GIVEN; i < n; i++) {
        const a = await wait('pick', { targets: [wireBox] });
        kinds.push(task.palette[Number(a.pick)]);
        home(pal[Number(a.pick)]);
        built.push(bead(kinds[i], ...at(n, i, 410)));
        slots[i].style.opacity = 0;
      }
      await sleep(500);
      // At the gate, the hint: the shapes where the pattern breaks fall off, the colour above each place lights
      // up, and the child lays those places again.
      await k.again(
        patternBreaks(task.model, kinds),
        (v) => v.length === 0,
        async () => {
          for (const i of patternBreaks(task.model, kinds)) {
            built[i].classList.add('wobble');
            await sleep(700);
            built[i].remove();
            slots[i].style.opacity = 1;
            model[i].classList.add('glow');
            await sleep(700);
            model[i].classList.remove('glow');
          }
        },
        null,
      );
      if (k.hinted) {
        for (const i of patternBreaks(task.model, kinds)) {
          const a = await wait('pick', { targets: [wireBox] });
          kinds[i] = task.palette[Number(a.pick)];
          home(pal[Number(a.pick)]);
          built[i] = bead(kinds[i], ...at(n, i, 410));
          slots[i].style.opacity = 0;
        }
        await sleep(500);
      }
      const bad = patternBreaks(task.model, kinds);
      const fits = bad.length === 0;
      if (!fits) {
        // The shapes that fit: each colour keeps the shape the child gave it first, unless another colour has
        // it already; then it gets a shape still free.
        const map = new Map(),
          used = new Set();
        task.model.forEach((m, i) => {
          if (!map.has(m) && !used.has(kinds[i])) {
            map.set(m, kinds[i]);
            used.add(kinds[i]);
          }
        });
        task.model.forEach((m) => {
          if (!map.has(m)) {
            const s = task.palette.find((p) => !used.has(p));
            map.set(m, s);
            used.add(s);
          }
        });
        for (let i = 0; i < n; i++) {
          if (kinds[i] === map.get(task.model[i])) continue;
          built[i].classList.add('glow', 'wobble');
          await sleep(900);
          built[i].classList.add('fall');
          await sleep(500);
          built[i] = bead(map.get(task.model[i]), ...at(n, i, 410));
          built[i].classList.add('glow');
          await sleep(500);
        }
      }
      await close('transfer', fits, L.transferResult);
    },

    // The part that repeats: three cards with a short chain each. The chosen card is laid again and again under
    // the chain; where it does not match, the beads glow.
    async core() {
      const task = k.fresh('core', (s) => coreTask(s, random));
      k.open();
      const n = task.shown.length,
        y = 290;
      drawChain(task.shown, y);
      const small = 46;
      const cardW = (c) => c.length * (small + 6) + 26;
      const gap = 60,
        total = task.cards.reduce((s, c) => s + cardW(c), 0) + gap * 2;
      let x = Math.round(640 - total / 2);
      const cards = task.cards.map((c, i) => {
        const el = add('abs seg', x, 540, c.map((b) => beadSvg(b, small)).join(''), `width:${cardW(c)}px;height:90px`);
        el.dataset.pick = String(i);
        el.dataset.home = `${x},540`;
        x += cardW(c) + gap;
        return el;
      });
      const chainBox = boxOf(left(n), y, (n - 1) * STEP + BEAD, BEAD);
      ring(chainBox);
      await say(ask1('core'));
      ring();
      const a = await wait('pick', { targets: [chainBox] });
      const lay = async (card) => {
        const marks = task.shown.map((_, i) =>
          bead(card[i % card.length], at(n, i, y)[0] + (BEAD - small) / 2, y + BEAD + 24, small),
        );
        await sleep(700);
        const bad = coreBreaks(task.shown, card);
        for (const i of bad) marks[i].classList.add('glow', 'wobble');
        await sleep(bad.length ? 1400 : 600);
        return { marks, bad };
      };
      home(cards[Number(a.pick)]);
      const first = await lay(task.cards[Number(a.pick)]);
      const fits = first.bad.length === 0;
      if (!fits) {
        first.marks.forEach((m) => m.remove());
        laserOn(cards[task.right]);
        await sleep(700);
        laserAt(null);
        await lay(task.unit);
      }
      await close('core', fits, L.groups(task.shown, task.unit.length));
    },
  };

  // A chosen bead goes into the empty place. When it is not the one that comes, it glows, falls off, and the
  // right bead comes in. Returns whether it fitted.
  async function putIn(el, kind, right, x, y) {
    px(el, x, y);
    delete el.dataset.pick;
    await sleep(700);
    if (kind === right) return true;
    el.classList.add('glow', 'wobble');
    await sleep(1000);
    el.classList.add('fall');
    await sleep(500);
    const r = bead(right, x, y - 120);
    r.style.opacity = 0;
    await sleep(50);
    r.style.opacity = 1;
    px(r, x, y);
    await sleep(700);
    return false;
  }

  // What comes next: the chain with an empty place at its end. The chosen bead goes there; when it is not the
  // one that comes, the right one takes its place. Then the chain goes on by itself to the end of the part.
  async function nextLike(skill, task) {
    k.open();
    const more = task.unit.length - (task.shown.length % task.unit.length);
    const n = task.shown.length + more,
      y = 330;
    wire(n, y);
    task.shown.forEach((b, i) => bead(b, ...at(n, i, y)));
    const [sx, sy] = at(n, task.shown.length, y);
    slot(sx, sy);
    const place = boxOf(sx, sy);
    const opts = choices(task.choices);
    ring(place);
    await say(ask1('next'));
    ring();
    const a = await wait('pick', { targets: [place] });
    const fits = await putIn(opts[Number(a.pick)], task.choices[Number(a.pick)], task.right, sx, sy);
    const all = [...task.shown, task.right];
    // The chain goes on to the end of its part, so the pattern stands whole.
    for (let i = task.shown.length + 1; i < n; i++) {
      const kind = task.unit[i % task.unit.length];
      all.push(kind);
      const [x, yy] = at(n, i, y);
      const b = bead(kind, x, yy - 120);
      b.style.opacity = 0;
      await sleep(50);
      b.style.opacity = 1;
      px(b, x, yy);
      await sleep(500);
    }
    await close(skill, fits, L.chain(all));
  }

  return k.run(ask, random);
}
