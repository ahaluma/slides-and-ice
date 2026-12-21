/**
 * Plays many rounds with simulated children and prints a report (scripts/sim/simulate.js).
 *
 *   npm run simulate                         60 rounds, 2 a day, every kind of child, age 5
 *   npm run simulate -- --rounds 120 --age 6 --per-day 3 --seeds 5 --quiet
 *
 * --seeds n plays n children of each kind (default 10): rates are over all their tasks, the rest is
 * the average child. --quiet plays on a device without speech.
 */
import { createServer } from 'vite';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : Number(args[i + 1]);
};
const rounds = opt('rounds', 60);
const perDay = opt('per-day', 2);
const age = opt('age', 5);
const seeds = opt('seeds', 10);
const sound = !args.includes('--quiet');

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { simulate, measure, report, CHILDREN } = await server.ssrLoadModule('/scripts/sim/simulate.js');
  const { content } = await server.ssrLoadModule('/src/content.js');
  const byKind = {};
  for (const kind of Object.keys(CHILDREN)) {
    const runs = Array.from({ length: seeds }, (_, i) =>
      simulate({ kind, rounds, perDay, seed: i + 1, age, sound, content }),
    );
    byKind[kind] = measure(runs, content.skills);
  }
  console.log(
    `${seeds} children of each kind, ${rounds} rounds, ${perDay} a day, age ${age}${sound ? '' : ', no speech'}\n`,
  );
  console.log(report(byKind));
} finally {
  await server.close();
}
