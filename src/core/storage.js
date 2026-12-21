/**
 * Tiny localStorage wrapper. Everything stays on the device, so the game works offline.
 * In memory mode (a parent trying the game) nothing is written to the device.
 *
 * Progress must not get lost without anyone noticing:
 * - `keepData()` asks the browser to keep this site's data even when space runs low, and Safari
 *   not to delete it after days without a visit (navigator.storage.persist). Browsers decide by
 *   themselves; an installed app usually gets it.
 * - When writing fails (storage full or blocked), the game still works, but `failedSave()` says
 *   so, and the parent page shows a note.
 * - `exportData()` and `importData()` make a copy of everything as a file and bring it back, on
 *   this device or another one (the parent page).
 */
export const PREFIX = 'slides-and-ice.';
export const BACKUP_KIND = 'slides-and-ice-backup';
/**
 * The names before the game was called slides&ice: its keys began with `piko.` and its copies
 * were `piko-backup`. `moveOldKeys()` renames the keys on this device, and `importData()` still
 * takes the old copies, so no progress and no saved file gets lost.
 */
export const OLD_PREFIX = 'piko.';
export const OLD_BACKUP_KIND = 'piko-backup';
let memory = null;
let failed = null; // the key of the last write that failed, while it still fails

export function useMemoryStorage(on) {
  memory = on ? new Map() : null;
}

export function load(key, fallback = null) {
  try {
    const raw = memory ? memory.get(key) : localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    if (memory) memory.set(key, JSON.stringify(value));
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
    if (failed === key) failed = null;
    return true;
  } catch {
    // Storage full or blocked: the game still works, but the parent page says so.
    failed = key;
    return false;
  }
}

/** The key of the last write that failed and has not worked since, or null. */
export function failedSave() {
  return failed;
}

/** Asks the browser to keep the data (see above). Resolves with true when it will. */
export async function keepData(storage = globalThis.navigator?.storage) {
  try {
    if (!storage?.persist) return false;
    if (await storage.persisted?.()) return true;
    return Boolean(await storage.persist());
  } catch {
    return false;
  }
}

/**
 * Renames every `piko.` key on this device to the new prefix. Called first thing at every start
 * (boot.js), before anything reads the storage; afterwards there is no `piko.` key left. A `piko.`
 * key that is still there is always the newer value (an open tab of an older build wrote it after
 * the last move), so it wins over the new key. Each key is removed before its value is written
 * under the new name, so the move needs no extra room; if a write still fails, the old key is put
 * back and the move goes on at the next start. Returns how many keys were moved.
 */
export function moveOldKeys(store = globalThis.localStorage) {
  let moved = 0;
  try {
    if (!store) return 0;
    const old = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key?.startsWith(OLD_PREFIX)) old.push(key);
    }
    for (const key of old) {
      const value = store.getItem(key);
      const name = PREFIX + key.slice(OLD_PREFIX.length);
      const before = store.getItem(name);
      store.removeItem(key);
      try {
        if (before !== null) store.removeItem(name);
        store.setItem(name, value);
        moved++;
      } catch {
        // Not enough room: put both back as they were, and try again at the next start.
        try {
          store.setItem(key, value);
          if (before !== null) store.setItem(name, before);
        } catch {
          // ignore: nothing more can be done here
        }
      }
    }
  } catch {
    // No storage here (blocked, or a sandboxed frame): nothing to move.
  }
  return moved;
}

/** Everything the game keeps on this device, as one object to save as a file. A damaged value is left out. */
export function exportData(store = localStorage, now = new Date()) {
  const data = {};
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    try {
      data[key.slice(PREFIX.length)] = JSON.parse(store.getItem(key));
    } catch {
      // A value that cannot be read is left out (the game cannot read it either): the rest is still saved.
    }
  }
  return { kind: BACKUP_KIND, version: 1, at: now.toISOString(), data };
}

/**
 * Brings a copy back: every key of the copy is written, and the game's keys that the copy does
 * not have are removed, so the device holds exactly the copy. Returns true when it worked; a
 * file that is not a copy of the game changes nothing. A copy from before the new name
 * (`piko-backup`) is taken too: its data has the same shape.
 */
export function importData(backup, store = localStorage) {
  if (!isBackup(backup)) return false;
  const before = exportData(store).data;
  const written = [];
  try {
    for (const [key, value] of Object.entries(backup.data)) {
      written.push(key);
      store.setItem(PREFIX + key, JSON.stringify(value));
    }
  } catch {
    // Not enough room: put back what was there before (removing the new value frees its room).
    for (const key of written) {
      store.removeItem(PREFIX + key);
      try {
        if (key in before) store.setItem(PREFIX + key, JSON.stringify(before[key]));
      } catch {
        // ignore: nothing more can be done here
      }
    }
    return false;
  }
  for (const key of Object.keys(before)) if (!(key in backup.data)) store.removeItem(PREFIX + key);
  failed = null;
  return true;
}

/** Is this a copy made by `exportData`, with a list of profiles the game can read? */
export function isBackup(backup) {
  const data = backup?.data;
  if (![BACKUP_KIND, OLD_BACKUP_KIND].includes(backup?.kind) || !isObject(data)) return false;
  if ('profiles' in data && !(Array.isArray(data.profiles) && data.profiles.every(isStoredProfile))) return false;
  // What is kept per child (learner, playtime, ...) is an object, never a number or a text.
  return Object.entries(data).every(([key, value]) => key === 'profiles' || !key.includes('.') || isObject(value));
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * A profile as a copy may hold it: an id, and where they are there, a name that is text and a
 * picture that is one of the animals or an image. Older copies may lack fields the game fills
 * in itself (profiles.js, friendOf), so only what is there is checked.
 */
function isStoredProfile(p) {
  if (!isObject(p) || !['string', 'number'].includes(typeof p.id)) return false;
  if ('name' in p && (typeof p.name !== 'string' || p.name.length > 30)) return false;
  if ('avatar' in p) {
    const a = p.avatar;
    if (!isObject(a)) return false;
    if (a.type === 'photo' && !(typeof a.data === 'string' && a.data.startsWith('data:image/'))) return false;
    if (a.type !== 'photo' && typeof a.id !== 'string') return false;
  }
  return true;
}

export function remove(key) {
  try {
    if (memory) memory.delete(key);
    else localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

/** Always the device, also in memory mode (profiles themselves). */
export const device = {
  load(key, fallback = null) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  save(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      if (failed === key) failed = null;
      return true;
    } catch {
      failed = key;
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      // ignore
    }
  },
};
