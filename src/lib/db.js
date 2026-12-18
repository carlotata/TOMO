// Local database (IndexedDB through Dexie): chat messages, chat threads,
// learned recipes and app settings. Everything is written here first so the
// app opens and works with no internet.

import Dexie from 'dexie';

export const db = new Dexie('tomo');
db.version(1).stores({
  messages: 'id, createdAt, synced',
  settings: 'key',
});
// Version 2 adds local chat threads. Old messages with no threadId belong to
// the default thread "main".
db.version(2).stores({
  messages: 'id, createdAt, synced, threadId',
  settings: 'key',
  threads: 'id, updatedAt',
});
// Version 3 adds recipes that Nib learned on this device.
db.version(3).stores({
  messages: 'id, createdAt, synced, threadId',
  settings: 'key',
  threads: 'id, updatedAt',
  learned: 'id, createdAt',
});

export const DEFAULT_PREFS = {
  forceOffline: false, // stay offline even when the internet is on
  aiEnabled: false, // on-device model downloaded and turned on
  chatEngine: 'online', // 'online' | 'local' (native installs use 'local')
  chatStyle: 'bubble', // 'bubble' | 'plain'
  profileName: '',
  learnRecipes: true, // save new recipes Nib writes into the local cookbook
  autoSync: true, // back up chat and kitchen automatically
  mealReminders: false, // notify at breakfast, lunch and dinner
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

export async function loadMessages(threadId = 'main') {
  try {
    const all = await db.messages.orderBy('createdAt').toArray();
    return all.filter((message) => (message.threadId || 'main') === threadId);
  } catch {
    return [];
  }
}

export async function loadThreads() {
  try {
    return await db.threads.orderBy('updatedAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function saveThread(thread) {
  try {
    await db.threads.put(thread);
  } catch {
    // Ignore storage failures.
  }
}

export async function deleteThread(threadId) {
  try {
    await db.messages
      .filter((message) => (message.threadId || 'main') === threadId)
      .delete();
    await db.threads.delete(threadId);
  } catch {
    // Ignore storage failures.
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
    await db.threads.clear();
  } catch {
    // Ignore storage failures.
  }
}

export async function loadLearnedRecipes() {
  try {
    return await db.learned.orderBy('createdAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function saveLearnedRecipe(recipe) {
  try {
    await db.learned.put(recipe);
  } catch {
    // Ignore storage failures.
  }
}

export async function clearLearnedRecipes() {
  try {
    await db.learned.clear();
  } catch {
    // Ignore storage failures.
  }
}

export async function deleteLearnedRecipe(id) {
  try {
    await db.learned.delete(id);
  } catch {
    // Ignore storage failures.
  }
}
