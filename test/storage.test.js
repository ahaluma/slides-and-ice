import { describe, it, expect } from 'vitest';
import {
  exportData,
  importData,
  isBackup,
  keepData,
  moveOldKeys,
  PREFIX,
  BACKUP_KIND,
  OLD_PREFIX,
  OLD_BACKUP_KIND,
} from '../src/core/storage.js';

/** A stand-in for localStorage that holds at most `room` characters of values. */
function fakeStore(entries = {}, room = Infinity) {
  const map = new Map(Object.entries(entries));
  const used = () => [...map.values()].reduce((n, v) => n + v.length, 0);
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem(k, v) {
      if (used() - (map.get(k)?.length ?? 0) + String(v).length > room) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem: (k) => map.delete(k),
    map,
  };
}

describe('a copy of the progress as a file', () => {
  it('holds every key of the game and nothing else', () => {
    const store = fakeStore({
      [`${PREFIX}profiles`]: '[{"id":"a"}]',
      [`${PREFIX}learner.a`]: '{"version":4}',
      other: 'x',
    });
    const copy = exportData(store, new Date('2026-12-15T10:00:00Z'));
    expect(copy).toEqual({
      kind: BACKUP_KIND,
      version: 1,
      at: '2026-12-15T10:00:00.000Z',
      data: { profiles: [{ id: 'a' }], 'learner.a': { version: 4 } },
    });
    expect(isBackup(JSON.parse(JSON.stringify(copy)))).toBe(true);
  });

  it('leaves out a value that cannot be read, and still saves the rest', () => {
    const copy = exportData(
      fakeStore({ [`${PREFIX}profiles`]: '[{"id":"a"}]', [`${PREFIX}learner.a`]: '{"version":' }),
    );
    expect(copy.data).toEqual({ profiles: [{ id: 'a' }] });
  });

  it('brings back exactly the copy', () => {
    const copy = exportData(fakeStore({ [`${PREFIX}profiles`]: '[{"id":"a"}]' }));
    const store = fakeStore({ [`${PREFIX}profiles`]: '[]', [`${PREFIX}learner.b`]: '{}', other: 'x' });
    expect(importData(copy, store)).toBe(true);
    expect(Object.fromEntries(store.map)).toEqual({ [`${PREFIX}profiles`]: '[{"id":"a"}]', other: 'x' });
  });

  it('a file that is not a copy changes nothing', () => {
    const store = fakeStore({ [`${PREFIX}profiles`]: '[]' });
    for (const bad of [null, {}, { kind: 'other', data: {} }, { kind: BACKUP_KIND, data: [] }])
      expect(importData(bad, store)).toBe(false);
    expect(Object.fromEntries(store.map)).toEqual({ [`${PREFIX}profiles`]: '[]' });
  });

  it('when there is no room, what was there stays', () => {
    const copy = exportData(
      fakeStore({
        [`${PREFIX}profiles`]: '[{"id":"a"}]',
        [`${PREFIX}learner.a`]: JSON.stringify({ history: 'x'.repeat(50) }),
      }),
    );
    const store = fakeStore({ [`${PREFIX}profiles`]: '[]', [`${PREFIX}learner.b`]: '{}' }, 40);
    expect(importData(copy, store)).toBe(false);
    expect(Object.fromEntries(store.map)).toEqual({ [`${PREFIX}profiles`]: '[]', [`${PREFIX}learner.b`]: '{}' });
  });
});

describe('asking the browser to keep the data', () => {
  it('asks only when it does not keep it already, and copes without the API', async () => {
    let asked = 0;
    expect(await keepData({ persisted: async () => true, persist: async () => (asked++, true) })).toBe(true);
    expect(asked).toBe(0);
    expect(await keepData({ persisted: async () => false, persist: async () => (asked++, false) })).toBe(false);
    expect(asked).toBe(1);
    expect(await keepData(undefined)).toBe(false);
    expect(
      await keepData({
        persist: async () => {
          throw new Error('no');
        },
      }),
    ).toBe(false);
  });
});

describe('isBackup checks the profiles of a copy', () => {
  const copy = (data) => ({ kind: BACKUP_KIND, version: 1, at: 'x', data });
  it('takes profiles with an id, an older one without the newer fields too', () => {
    expect(
      isBackup(
        copy({
          profiles: [{ id: 'a', name: 'Mia', avatar: { type: 'animal', id: 'fox' } }, { id: 'b' }],
          'learner.a': {},
        }),
      ),
    ).toBe(true);
  });
  it('turns down a list that the game cannot read', () => {
    expect(isBackup(copy({ profiles: {} }))).toBe(false);
    expect(isBackup(copy({ profiles: [null] }))).toBe(false);
    expect(isBackup(copy({ profiles: [{ name: 'no id' }] }))).toBe(false);
    expect(isBackup(copy({ profiles: [{ id: 'a', name: 7 }] }))).toBe(false);
    expect(isBackup(copy({ profiles: [{ id: 'a', name: 'x'.repeat(31) }] }))).toBe(false);
    expect(isBackup(copy({ profiles: [{ id: 'a', avatar: { type: 'photo', data: 'javascript:alert(1)' } }] }))).toBe(
      false,
    );
    expect(isBackup(copy({ profiles: [{ id: 'a', avatar: 'fox' }] }))).toBe(false);
  });
  it('turns down what is kept per child when it is not an object', () => {
    expect(isBackup(copy({ profiles: [{ id: 'a' }], 'learner.a': 5 }))).toBe(false);
    expect(isBackup(copy({ profiles: [{ id: 'a' }], 'playtime.a': [] }))).toBe(false);
  });
});

describe('the keys and copies from before the name slides&ice', () => {
  it('moves every piko. key to the new prefix and leaves other keys alone', () => {
    const store = fakeStore({
      [`${OLD_PREFIX}profiles`]: '[{"id":"a"}]',
      [`${OLD_PREFIX}learner.a`]: '{"version":4}',
      [`${OLD_PREFIX}autoRotateSeen`]: '123',
      other: 'x',
    });
    expect(moveOldKeys(store)).toBe(3);
    expect(Object.fromEntries(store.map)).toEqual({
      [`${PREFIX}profiles`]: '[{"id":"a"}]',
      [`${PREFIX}learner.a`]: '{"version":4}',
      [`${PREFIX}autoRotateSeen`]: '123',
      other: 'x',
    });
    expect(moveOldKeys(store)).toBe(0);
  });

  it('takes the piko. value when both are there (an older tab wrote it after the move)', () => {
    const store = fakeStore({ [`${OLD_PREFIX}learner.a`]: '{"v":2}', [`${PREFIX}learner.a`]: '{"v":1}' });
    moveOldKeys(store);
    expect(Object.fromEntries(store.map)).toEqual({ [`${PREFIX}learner.a`]: '{"v":2}' });
  });

  it('needs no extra room, and keeps the old key when a write still fails', () => {
    const full = fakeStore({ [`${OLD_PREFIX}profiles`]: '[{"id":"a"}]' }, 12);
    expect(moveOldKeys(full)).toBe(1);
    expect(Object.fromEntries(full.map)).toEqual({ [`${PREFIX}profiles`]: '[{"id":"a"}]' });

    const store = fakeStore({ [`${OLD_PREFIX}profiles`]: '[]' });
    store.setItem = (k, v) => {
      if (k.startsWith(PREFIX)) throw new Error('QuotaExceededError');
      store.map.set(k, v);
    };
    expect(moveOldKeys(store)).toBe(0);
    expect(Object.fromEntries(store.map)).toEqual({ [`${OLD_PREFIX}profiles`]: '[]' });
  });

  it('does nothing without storage', () => {
    expect(moveOldKeys(undefined)).toBe(0);
    expect(
      moveOldKeys({
        get length() {
          throw new Error('blocked');
        },
      }),
    ).toBe(0);
  });

  it('still loads a copy saved as piko-backup', () => {
    const store = fakeStore({ [`${PREFIX}profiles`]: '[]' });
    const old = {
      kind: OLD_BACKUP_KIND,
      version: 1,
      at: '2026-12-01T10:00:00.000Z',
      data: { profiles: [{ id: 'a' }] },
    };
    expect(isBackup(old)).toBe(true);
    expect(importData(old, store)).toBe(true);
    expect(Object.fromEntries(store.map)).toEqual({ [`${PREFIX}profiles`]: '[{"id":"a"}]' });
    expect(exportData(store).kind).toBe(BACKUP_KIND);
  });
});
