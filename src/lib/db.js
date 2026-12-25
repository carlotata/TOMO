// Local database (IndexedDB through Dexie): chat messages, learned recipes
// and app settings. Everything is written here first so the app opens and
// works with no internet.

import Dexie from 'dexie';
import { clampServings, DEFAULT_SERVINGS } from './servings.js';

export const db = new Dexie('tomo');

// The schema versions stay stable so existing local data keeps loading.
db.version(1).stores({
  messages: 'id, createdAt, synced',
  settings: 'key',
});
db.version(2).stores({
  messages: 'id, createdAt, synced, threadId',
  settings: 'key',
  threads: 'id, updatedAt',
});
db.version(3).stores({
  messages: 'id, createdAt, synced, threadId',
  settings: 'key',
  threads: 'id, updatedAt',
  learned: 'id, createdAt',
});

// Bump this when the onboarding flow changes so returning cooks see it once.
export const ONBOARDING_VERSION = 3;

export const DEFAULT_PREFS = {
  chatEngine: 'offline', // 'offline' (default) | 'online'
  chatStyle: 'bubble', // 'bubble' | 'plain'
  kitchenStyle: 'accordion', // 'accordion' | 'images'
  country: '',
  profileName: '',
  servings: DEFAULT_SERVINGS, // usual number of people the cook feeds; 1 to 12
  dietary: [], // e.g. ['Vegetarian', 'Halal', 'No pork', 'Dairy-free', 'Nut-free', 'Gluten-free']
  memory: [], // persistent cook notes remembered across chats (e.g. "Has an air fryer", "No cilantro")
  learnRecipes: true, // save recipes Nib writes into the local cookbook
  mealReminders: false, // notify at breakfast, lunch and dinner
  onboarded: false,
  onboardingVersion: 0,
};

// Reads old settings safely and drops keys that no longer exist.
export function normalizePrefs(stored) {
  const base = { ...DEFAULT_PREFS };
  if (!stored || typeof stored !== 'object') return base;
  const legacyOnboarded =
    stored.onboarded === true ||
    Boolean(stored.profileName) ||
    stored.chatEngine === 'local' ||
    stored.aiEnabled === true ||
    stored.forceOffline === true;
  return {
    chatEngine:
      stored.chatEngine === 'online' ? 'online' : 'offline',
    chatStyle: stored.chatStyle === 'plain' ? 'plain' : 'bubble',
    kitchenStyle: stored.kitchenStyle === 'images' ? 'images' : 'accordion',
    country:
      typeof stored.country === 'string' ? stored.country.slice(0, 60) : '',
    profileName:
      typeof stored.profileName === 'string'
        ? stored.profileName.slice(0, 30)
        : '',
    servings: clampServings(stored.servings),
    dietary: Array.isArray(stored.dietary)
      ? stored.dietary
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim().slice(0, 30))
          .slice(0, 10)
      : [],
    memory: Array.isArray(stored.memory)
      ? stored.memory
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim().slice(0, 80))
          .slice(0, 15)
      : [],
    learnRecipes: stored.learnRecipes !== false,
    mealReminders: stored.mealReminders === true,
    onboarded: legacyOnboarded,
    onboardingVersion:
      typeof stored.onboardingVersion === 'number' &&
      Number.isFinite(stored.onboardingVersion)
        ? stored.onboardingVersion
        : 0,
  };
}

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
    return true;
  } catch {
    // Storage blocked or full. The app still works for this visit.
    return false;
  }
}

export async function loadMessages(threadId = 'main') {
  try {
    const all = await db.messages.orderBy('createdAt').toArray();
    return all.filter((message) => (message.threadId || 'main') === threadId);
  } catch {
    return [];
  }
}

export async function saveMessage(message) {
  try {
    await db.messages.put(message);
    return true;
  } catch {
    return false;
  }
}

export async function clearMessages() {
  try {
    await db.messages.clear();
    return true;
  } catch {
    return false;
  }
}

export async function loadLearnedRecipes() {
  try {
    const list = await db.learned.orderBy('createdAt').reverse().toArray();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function saveLearnedRecipe(recipe) {
  try {
    await db.learned.put(recipe);
    return true;
  } catch {
    return false;
  }
}

export async function deleteLearnedRecipe(id) {
  try {
    await db.learned.delete(id);
    return true;
  } catch {
    return false;
  }
}
