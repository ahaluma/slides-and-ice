import { describe, it, expect, beforeAll } from 'vitest';
import { setLanguage, setVariantPicker, t } from '../src/core/i18n.js';
import de from '../src/data/lang/de.json';
import { isSpoken } from './spoken.js';

describe('German sentences', () => {
  beforeAll(() => {
    setLanguage(de);
    setVariantPicker(() => 0); // first variant
  });

  it('builds a line from a word of the language file', () => {
    setLanguage({ ...de, 'test.count': 'Das sind {n}.' });
    expect(t('test.count', { n: { key: 'number.5' } })).toBe('Das sind fünf.');
    setLanguage(de);
  });

  it('keeps plain params such as a name', () => {
    expect(t('piko.helloName', { name: 'Mia' })).toBe('Hallo Mia!');
  });
});

describe('spoken variants', () => {
  const spoken = Object.entries(de).filter(([k]) => isSpoken(k));
  const variants = (v) => (Array.isArray(v) ? v : [v]);
  const placeholders = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(",");

  it('has no sounds that a speech voice spells out letter by letter', () => {
    for (const [k, v] of spoken)
      for (const s of variants(v)) expect(s, k).not.toMatch(/\b(m+h+|h+m+|hm|ps+t|ups|äh+m*|öh+|grr+|brr+)\b/i);
  });

  it('gives every variant the same placeholders', () => {
    for (const [k, v] of spoken) {
      const all = variants(v);
      for (const s of all) expect(placeholders(s), k).toBe(placeholders(all[0]));
    }
  });

  it('picks the variant chosen by the picker', () => {
    // The language files have one text per line now; a list still works, for recorded voices later.
    setLanguage({ ...de, 'test.two': ['eins', 'zwei'] });
    setVariantPicker(() => 1);
    expect(t('test.two')).toBe('zwei');
    setLanguage(de);
    setVariantPicker((n) => Math.floor(Math.random() * n));
  });
});
