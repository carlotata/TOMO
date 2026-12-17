// Meal-time reminders. Uses the browser Notification API. Works while the app
// is open (and as a best-effort in installed PWAs). Times are local.

const MEALS = [
  { hour: 8, minute: 0, title: 'Breakfast time', body: 'Open Tomo for quick breakfast ideas from your kitchen.' },
  { hour: 12, minute: 30, title: 'Lunch time', body: 'Open Tomo for lunch ideas from what you have.' },
  { hour: 18, minute: 30, title: 'Dinner time', body: 'Open Tomo for dinner ideas from your kitchen.' },
];

let timers = [];

export function clearMealReminders() {
  timers.forEach((id) => clearTimeout(id));
  timers = [];
}

export async function requestNotificationPermission() {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

function nextOccurrence(hour, minute) {
  const now = new Date();
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}

export function scheduleMealReminders(enabled) {
  clearMealReminders();
  if (!enabled) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  MEALS.forEach((meal) => {
    const delay = nextOccurrence(meal.hour, meal.minute);
    const id = setTimeout(() => {
      try {
        new Notification(meal.title, { body: meal.body, icon: '/icon-192.png' });
      } catch {
        // Notification blocked at runtime.
      }
      // Re-schedule for the next day.
      scheduleMealReminders(true);
    }, delay);
    timers.push(id);
  });
}
