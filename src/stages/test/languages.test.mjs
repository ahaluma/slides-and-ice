import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, PARTS } from '../content/lang/index.js';
import { CODES, SOURCE, setLanguage, language, inLanguage, cleanLanguage } from '../src/core/languages.js';
import { Speaker } from '../src/stage/speech.js';
import { choosePlayerVoice } from '../src/stage/voices.js';

test('the language holds until it is set again; inLanguage sets the one before back', () => {
  assert.equal(language(), 'en');
  assert.equal(
    inLanguage('de', () => language()),
    'de',
  );
  assert.equal(language(), 'en');
  assert.throws(() =>
    inLanguage('de', () => {
      throw new Error('x');
    }),
  );
  assert.equal(language(), 'en');
  assert.throws(() => setLanguage('xx'));
});

test('a stored language is taken only when it is one of ours', () => {
  assert.equal(cleanLanguage('de'), 'de');
  assert.equal(cleanLanguage('klingon'), null);
});

test('the speaker takes a device voice in its language', () => {
  const voices = [
    { name: 'Daniel', lang: 'en-GB', localService: true },
    { name: 'Anna', lang: 'de-DE', localService: true },
    { name: 'Markus', lang: 'de-DE', localService: true },
  ];
  const synth = { getVoices: () => voices };
  assert.equal(new Speaker({ synth, language: 'de' }).deviceVoice().lang, 'de-DE');
  assert.equal(new Speaker({ synth, language: 'en' }).deviceVoice().lang, 'en-GB');
  assert.equal(inLanguage('de', () => new Speaker({ synth })).language, 'de');
  assert.equal(choosePlayerVoice(voices, 'girl', 'de')?.name, 'Anna');
  assert.equal(choosePlayerVoice(voices, 'boy', 'de')?.name, 'Markus');
});

// ---------- Ready for many languages: one folder per language, and no language named in the game's code

test('every language brings a complete pack, with the same keys as English', () => {
  const same = (a, b, where) => {
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), where);
    for (const k of Object.keys(a))
      if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && !(a[k] instanceof RegExp))
        same(a[k], b[k], `${where}.${k}`);
  };
  for (const code of CODES) {
    const p = PACKS[code];
    assert.ok(p, `no pack for ${code}`);
    for (const part of PARTS) assert.ok(p[part], `${code}: ${part} missing`);
    same(PACKS[SOURCE].grammar.sentence, p.grammar.sentence, `${code} grammar.sentence`);
    assert.ok(Array.isArray(p.grammar.one), `${code}: grammar.one`);
    assert.equal(p.numbers.length, 21, `${code}: number words from zero to twenty`);
  }
  assert.deepEqual(Object.keys(PACKS).sort(), [...CODES].sort(), 'a pack for every language, and no pack without one');
});

test("the game's code names no language: grammar, names and labels come from the packs", async () => {
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const files = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = `${dir}/${f}`;
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.js')) files.push(p);
    }
  };
  walk('src');
  // The only places that may name one: the list of languages, and a station's one-line-per-language index (lines2
  // for a station's second episode).
  const allowed = (p) => p === 'src/core/languages.js' || /\/(lines|phrasings)\d?(\/[a-z]+)?\.js$/.test(p);
  for (const p of files.filter((f) => !allowed(f))) {
    const code = readFileSync(p, 'utf8')
      .split('\n')
      .filter((l) => !/^\s*\/\//.test(l))
      .join('\n');
    assert.doesNotMatch(code, /lang\/(en|de)\//, `${p} imports one language's files`);
    assert.doesNotMatch(code, /(===|!==) '(en|de)'|\b(en|de): [{'[/]/, `${p} names a language`);
  }
});
