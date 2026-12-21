// The children cannot read yet: no answer is ever a card with a word on it. An answer is a number card, the
// thumbs, a picture card, or a tap on a thing in the scene (decided 9 December 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : [];
  });

test('no episode asks for an answer on word cards', () => {
  const found = files('src').filter((p) => /kind:\s*'words'/.test(readFileSync(p, 'utf8')));
  assert.deepEqual(found, []);
});
