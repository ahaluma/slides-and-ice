import { describe, it, expect } from 'vitest';
import { pierAt } from '../src/obstacles/pier/layout.js';

const layouts = import.meta.glob('../src/obstacles/*/layout.js', { eager: true });
const places = Object.entries(layouts).flatMap(([file, m]) =>
  Object.entries(m)
    .filter(([, at]) => at?.piko && at?.child)
    .map(([name, at]) => [`${file.split('/').at(-2)} ${name}`, at]),
);
places.push(['pier', pierAt({ total: 5, parts: [2, 3] })]);

describe('the child and the friend, who are equally big', () => {
  const HEAD = 82; // radius of the head with its ring, in the figure's own measure (view/paint.js)

  it.each(places)('%s: the friend is whole on the stage, its face free beside the child', (_, at) => {
    const size = at.figures ?? 0.7; // CHILD in scenes/CloseUp.js
    expect(at.piko.x - HEAD * size).toBeGreaterThan(-1);
    // The child stands in front: the edge of its head stays right of the friend's eyes (35 from its middle).
    expect(at.child.x - HEAD * size).toBeGreaterThan(at.piko.x + 35 * size);
  });
});
