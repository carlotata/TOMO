// Meal-time reminders and cooking timers.
// Web/PWA: browser Notification API (through the service worker when present)
// while Tomo is open, plus a minute checker that survives tab sleep.
// Android app: native TomoReminders plugin uses AlarmManager, so breakfast,
// lunch and dinner alerts still fire when the app is closed.

import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoReminders = registerPlugin('TomoReminders');

export const MEALS = [
  {
    hour: 8,
    minute: 0,
    title: 'Breakfast time',
    body: 'Open Tomo for quick breakfast ideas from your kitchen.',
  },
  {
    hour: 12,
    minute: 30,
    title: 'Lunch time',
    body: 'Open Tomo for lunch ideas from what you have.',
  },
  {
    hour: 18,
    minute: 30,
    title: 'Dinner time',
    body: 'Open Tomo for dinner ideas from your kitchen.',
  },
];

const FIRED_KEY = 'tomo:meal-reminder-fired';
let mealTimer = null;

function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function readFired() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(FIRED_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

function writeFired(value) {
  try {
    window.localStorage.setItem(FIRED_KEY, JSON.stringify(value));
  } catch {
    // Storage blocked; the reminder still works while the page stays open.
  }
}

export async function notifyNow(title, body, tag = 'tomo-reminder') {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration?.showNotification) {
          await registration.showNotification(title, {
            body,
            tag,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
          });
          return true;
        }
      }
      new Notification(title, { body, tag, icon: '/icon-192.png' });
      return true;
    }
  } catch {
    // Notification blocked at runtime; the in-app alert still works.
  }
  return false;
}

export async function requestNotificationPermission() {
  if (isNativeApp()) {
    try {
      const result = await TomoReminders.requestPermission();
      return result?.granted ? 'granted' : 'denied';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function notificationPermission() {
  if (isNativeApp()) return 'granted';
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

// Checks the real native permission state (Android 13+ requires a runtime
// grant). Use this instead of notificationPermission() when the actual state
// matters, such as on the Menu mount.
export async function checkNativeNotificationPermission() {
  if (!isNativeApp()) return notificationPermission();
  try {
    const result = await TomoReminders.checkPermission();
    return result?.granted ? 'granted' : 'denied';
  } catch {
    return 'granted';
  }
}

function checkMeals() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    stopWebTimer();
    return;
  }
  const now = new Date();
  const today = dateKey(now);
  const fired = readFired();
  let changed = false;
  MEALS.forEach((meal, index) => {
    if (now.getHours() !== meal.hour || now.getMinutes() !== meal.minute) return;
    const key = `${today}:${index}`;
    if (fired[key]) return;
    fired[key] = true;
    changed = true;
    notifyNow(meal.title, meal.body, `meal-${index}`);
  });
  if (changed) {
    // Keep only today's keys.
    const next = {};
    Object.keys(fired).forEach((key) => {
      if (key.startsWith(`${today}:`)) next[key] = true;
    });
    writeFired(next);
  }
}

function stopWebTimer() {
  if (mealTimer) {
    window.clearInterval(mealTimer);
    mealTimer = null;
  }
}

function startWebTimer() {
  stopWebTimer();
  checkMeals();
  mealTimer = window.setInterval(checkMeals, 20_000);
  window.addEventListener('focus', checkMeals);
  document.addEventListener('visibilitychange', checkMeals);
}

export async function canScheduleExactAlarms() {
  if (!isNativeApp()) return true;
  try {
    const result = await TomoReminders.canScheduleExact();
    return Boolean(result?.granted);
  } catch {
    return true;
  }
}

export async function openExactAlarmSettings() {
  if (!isNativeApp()) return;
  try {
    await TomoReminders.openExactAlarmSettings();
  } catch {
    // Older APK without the method: nothing to open.
  }
}

export async function scheduleMealReminders(enabled) {
  stopWebTimer();
  if (isNativeApp()) {
    if (enabled) {
      const granted = await checkNativeNotificationPermission();
      if (granted !== 'granted') {
        // Do not schedule alarms the system will suppress.
        enabled = false;
      }
    }
    try {
      await TomoReminders.scheduleMeals({ enabled: Boolean(enabled) });
    } catch {
      // Older APK without the plugin: nothing else to schedule.
    }
    return;
  }
  if (!enabled) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  startWebTimer();
}

export async function clearMealReminders() {
  await scheduleMealReminders(false);
}

// Native timer alarms (Android). On web the cook timer uses a page timer and
// notifyNow when the countdown ends.
export async function scheduleNativeTimer({ id, seconds, title, body }) {
  if (!isNativeApp()) return false;
  try {
    await TomoReminders.scheduleTimer({
      id: String(id || 'cook'),
      seconds: Math.max(1, Math.round(seconds)),
      title: title || 'Timer finished',
      body: body || 'Your food is ready.',
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelNativeTimer(id) {
  if (!isNativeApp()) return false;
  try {
    await TomoReminders.cancelTimer({ id: String(id || 'cook') });
    return true;
  } catch {
    return false;
  }
}
