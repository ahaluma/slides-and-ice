import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAGNET, NEAR, pullOf, targetAt, crossedWays } from '../src/core/targets.js';
import { wherePlaces, frontPlaces, sidePlaces, ordinalPlaces, ballStart, ballMiddle } from '../src/toyroom/places.js';

test('one place pulls from far, several only from close by', () => {
  assert.equal(pullOf([{ x: 0, y: 0, w: 10, h: 10 }]), MAGNET);
  assert.equal(
    pullOf([
      { x: 0, y: 0, w: 10, h: 10 },
      { x: 100, y: 0, w: 10, h: 10 },
    ]),
    NEAR,
  );
  const two = [
    { x: 0, y: 0, w: 100, h: 100 },
    { x: 300, y: 0, w: 100, h: 100 },
  ];
  assert.equal(targetAt(two, { x: 150, y: 50 }, pullOf(two)), null); // let go between: back home, no mistake
  assert.equal(targetAt(two, { x: 110, y: 50 }, pullOf(two)), 0);
});

test('in the toy room no place lies on the way of the ball to another one', () => {
  for (const two of [false, true]) {
    const { places: R } = wherePlaces(two);
    const w = Object.entries(R)
      .filter(([k]) => two || k.startsWith('table'))
      .map(([, r]) => r);
    assert.deepEqual(crossedWays(ballMiddle(ballStart('where', two)), w), [], `table, two=${two}`);
    const f = frontPlaces(two).places;
    const used = two
      ? Object.values(f)
      : Object.entries(f)
          .filter(([k]) => !k.startsWith('both'))
          .map(([, r]) => r);
    assert.deepEqual(crossedWays(ballMiddle(ballStart('front', two)), used), [], `boxes, two=${two}`);
  }
  for (const n of [2, 3, 4])
    assert.deepEqual(crossedWays(ballMiddle(ballStart('side')), sidePlaces(n)), [], `${n} baskets`);
  for (const n of [3, 4, 5])
    for (const left of [true, false]) {
      assert.deepEqual(
        crossedWays(ballMiddle(ballStart('ordinal')), ordinalPlaces(n, left).wagons),
        [],
        `${n} wagons, left=${left}`,
      );
    }
});
