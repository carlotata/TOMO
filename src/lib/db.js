// Local database (IndexedDB through Dexie): chat messages and app settings.
// Everything is written here first so the app opens and works with no internet.

import Dexie from 'dexie';

export const db = new Dexie('tomo');
db.version(1).stores({
  messages: 'id, createdAt, synced',
  settings: 'key',
});

export const DEFAULT_PREFS = {
  forceOffline: false, // stay offline even when the internet is on
  aiEnabled: false, // on-device model downloaded and turned on
};

export function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function getSetting(key, fallback) {
  try {
    const row = await db.settings.get(key);
    return row ? row.value : fallback;
  } catch {
    return fallback;
  }
}

export async function setSetting(key, value) {
  try {
    await db.settings.put({ key, value });
  } catch {
    // Storage blocked or full. The app still works for this visit.
  }
}

export async function ensureDeviceId() {
  let id = await getSetting('deviceId', null);
  if (!id) {
    id = newId();
    await setSetting('deviceId', id);
  }
  return id;
}

export async function loadMessages() {
  try {
    return await db.messages.orderBy('createdAt').toArray();
  } catch {
    return [];
  }
}

export async function saveMessage(message) {
  try {
    await db.messages.put(message);
  } catch {
    // Ignore storage failures.
  }
}

export async function getUnsyncedMessages() {
  try {
    return await db.messages.filter((message) => !message.synced).toArray();
  } catch {
    return [];
  }
}

export async function markSynced(ids) {
  if (ids.length === 0) return;
  try {
    await db.messages.where('id').anyOf(ids).modify({ synced: true });
  } catch {
    // Ignore storage failures.
  }
}

export async function clearMessages() {
  try {
    await db.messages.clear();
  } catch {
    // Ignore storage failures.
  }
}
