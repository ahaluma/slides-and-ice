import { describe, it, expect, afterAll } from 'vitest';
import { setLanguage, digits } from '../src/core/i18n.js';
import { languages, matchLanguage, files, GERMAN_ONLY } from '../src/data/lang/index.js';
import { validateProfile, newProfile } from '../src/core/profiles.js';
import { isSpoken } from './spoken.js';

const de = languages.de;
const variants = (v) => (Array.isArray(v) ? v : [v]);
const placeholders = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(',');

describe.each(Object.entries(languages))('language %s', (code, lang) => {
  afterAll(() => setLanguage(de));

  it('has every key of the German file and no other', () => {
    expect(Object.keys(lang).sort()).toEqual(Object.keys(de).sort());
  });

  it('is written out except for the keys that are German only so far', () => {
    const own = files[code];
    for (const k of Object.keys(de)) {
      if (code !== 'de' && GERMAN_ONLY.includes(k))
        expect(own[k], `${code} ${k}: translated, remove it from GERMAN_ONLY`).toBeUndefined();
      else expect(own[k], `${code} ${k}`).toBeDefined();
    }
  });

  it('has a voice, a name and number words 1 to 10', () => {
    expect(lang.meta.voice).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    expect(lang.meta.name).toBeTruthy();
    for (let n = 1; n <= 10; n++) expect(lang[`number.${n}`]).toBeTruthy();
  });

  it('uses the same placeholders as German in every variant', () => {
    for (const [key, value] of Object.entries(lang)) {
      if (key === 'meta') continue;
      const want = placeholders(variants(de[key])[0]);
      for (const v of variants(value)) expect(placeholders(v), `${code} ${key}: ${v}`).toBe(want);
    }
  });

  it('says every spoken line in one way: one clear sentence, no variants to pick from', () => {
    for (const key of Object.keys(lang).filter(isSpoken))
      expect(typeof lang[key], `${code} ${key}: one text, not a list`).toBe('string');
  });
});

describe('language details', () => {
  afterAll(() => setLanguage(de));

  it('writes Nepali digits in Devanagari, the others in Latin digits', () => {
    setLanguage(languages.ne);
    expect(digits(7)).toBe('७');
    expect(digits(10)).toBe('१०');
    setLanguage(languages.en);
    expect(digits(10)).toBe('10');
  });

  it('picks the page language from the browser', () => {
    expect(matchLanguage(['ne-NP', 'en-US'])).toBe('ne');
    expect(matchLanguage(['en-GB'])).toBe('en');
    expect(matchLanguage(['fr-FR'])).toBe('de');
  });

  it('a profile keeps its language and only known languages are valid', () => {
    const p = { ...newProfile('a', 'ne'), name: 'Asha', friend: { animal: 'sheep', name: 'Lolo' } };
    expect(p.lang).toBe('ne');
    expect(validateProfile(p)).toEqual([]);
    expect(validateProfile({ ...p, lang: 'xx' })).toContain('parent.error.lang');
    expect(validateProfile({ ...p, lang: undefined })).toEqual([]);
  });
});
