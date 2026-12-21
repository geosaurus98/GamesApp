// Save everything to one file, and restore it. localStorage is shared by every
// site on the same address (all of one person's GitHub Pages), so only keys
// belonging to this app are ever read or written.
import { GAMES } from './games.js';

const PREFIXES = GAMES.map((g) => g.prefix);
const APP_KEYS = /^app\.(settings|stats|recent|favourites)\.v\d+$/;
export const UNDO_KEY = 'app.before-restore.v1'; // what the last restore replaced
export const RESTORED_KEY = 'app.restored.v1'; // when saves were last swapped (see shell.js)
export const BACKUP_KEY = 'app.backup.v1'; // when the last backup was saved

export const isOurs = (key) => APP_KEYS.test(key) || (/\.v\d+$/.test(key) && PREFIXES.some((p) => key.startsWith(p)));

const ourKeys = (storage) => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(isOurs);

export function makeBackup(storage, now) {
  const data = Object.fromEntries(ourKeys(storage).sort().map((k) => [k, storage.getItem(k)]));
  return { app: 'gamesapp', version: 1, savedAt: new Date(now).toISOString(), data };
}

// Check a file's text before touching anything.
// Returns { ok, backup, games } or { ok: false, message }.
export function readBackup(text) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    return { ok: false, message: "That file isn't a backup from this app." };
  }
  if (backup?.app !== 'gamesapp' || !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) {
    return { ok: false, message: "That file isn't a backup from this app." };
  }
  if (backup.version !== 1) return { ok: false, message: 'That backup is from a newer version of the app. Update first.' };
  const data = {};
  for (const [key, value] of Object.entries(backup.data)) {
    if (!isOurs(key)) continue;
    try {
      JSON.parse(value);
    } catch {
      return { ok: false, message: 'That backup is damaged, so nothing was changed.' };
    }
    data[key] = value;
  }
  if (!Object.keys(data).length) return { ok: false, message: 'That backup is empty.' };
  const games = GAMES.filter((g) => Object.keys(data).some((k) => k.startsWith(g.prefix))).map((g) => g.name);
  return { ok: true, backup: { ...backup, data }, games };
}

function replaceAll(storage, data) {
  for (const key of ourKeys(storage)) storage.removeItem(key);
  for (const [key, value] of Object.entries(data)) storage.setItem(key, value);
}

// Swap in a checked backup, keeping what it replaced. If the phone runs out of
// room part-way, everything is put back as it was. Returns true if it worked.
export function restore(storage, backup, now) {
  const before = makeBackup(storage, now);
  try {
    replaceAll(storage, backup.data);
    storage.setItem(UNDO_KEY, JSON.stringify(before));
    storage.setItem(RESTORED_KEY, String(now));
    return true;
  } catch {
    storage.removeItem(UNDO_KEY);
    replaceAll(storage, before.data);
    return false;
  }
}

export function undoRestore(storage, now) {
  const before = JSON.parse(storage.getItem(UNDO_KEY));
  if (!before) return false;
  storage.removeItem(UNDO_KEY);
  replaceAll(storage, before.data);
  storage.setItem(RESTORED_KEY, String(now));
  return true;
}
