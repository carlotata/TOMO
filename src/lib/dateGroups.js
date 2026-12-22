// Date/time formatting and New/Old bucket helpers shared across Recipes,
// Kitchen and Ask Nib chat.

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function parseTime(iso) {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function dateBucket(iso, now = new Date()) {
  const ms = parseTime(iso);
  if (!ms) return { key: 'earlier', label: 'Earlier' };
  const date = new Date(ms);
  const diffDays = Math.floor((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (diffDays <= 0) return { key: 'today', label: 'Today' };
  if (diffDays === 1) return { key: 'yesterday', label: 'Yesterday' };
  if (diffDays <= 7) return { key: 'week', label: 'This week' };
  return { key: 'earlier', label: 'Earlier' };
}

export function dayKey(iso) {
  const ms = parseTime(iso);
  if (!ms) return '';
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function formatDayHeading(iso, now = new Date()) {
  const ms = parseTime(iso);
  if (!ms) return 'Earlier';
  const date = new Date(ms);
  const diffDays = Math.floor((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function formatTimeOnly(iso) {
  const ms = parseTime(iso);
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatShortDateTime(iso, now = new Date()) {
  const ms = parseTime(iso);
  if (!ms) return '';
  const date = new Date(ms);
  const diffDays = Math.floor((startOfDay(now) - startOfDay(date)) / 86_400_000);
  const time = formatTimeOnly(iso);
  if (diffDays <= 0) return `Today, ${time}`;
  if (diffDays === 1) return `Yesterday, ${time}`;
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function groupByDateBucket(items, getIso) {
  const groups = [];
  const byKey = new Map();
  const now = new Date();
  for (const item of items) {
    const bucket = dateBucket(getIso(item), now);
    let group = byKey.get(bucket.key);
    if (!group) {
      group = { key: bucket.key, label: bucket.label, items: [] };
      byKey.set(bucket.key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}
