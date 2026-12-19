import { useEffect, useMemo, useState } from 'react';

const COOKED_LOG_KEY = 'tomo:cooked-log';
const COOKED_IDS_KEY = 'tomo:cooked-ids';

function loadCookedLog() {
  const log = {};
  try {
    const saved = JSON.parse(window.localStorage.getItem(COOKED_LOG_KEY) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const [id, value] of Object.entries(saved)) {
        if (typeof id !== 'string') continue;
        const time = new Date(value).getTime();
        if (!Number.isNaN(time)) log[id] = new Date(time).toISOString();
      }
    }
  } catch {
    // Ignore broken saved data.
  }
  // Old versions stored only ids. Give them today's timestamp once.
  try {
    const legacy = JSON.parse(window.localStorage.getItem(COOKED_IDS_KEY) || '[]');
    if (Array.isArray(legacy)) {
      const now = new Date().toISOString();
      legacy.forEach((id) => {
        if (typeof id === 'string' && !log[id]) log[id] = now;
      });
    }
  } catch {
    // Ignore missing legacy data.
  }
  return log;
}

// Which saved recipes the cook finished, and when. Kept on this device.
export function useCookedLog() {
  const [cookedLog, setCookedLog] = useState(loadCookedLog);

  useEffect(() => {
    try {
      window.localStorage.setItem(COOKED_LOG_KEY, JSON.stringify(cookedLog));
      window.localStorage.removeItem(COOKED_IDS_KEY);
    } catch {
      // Ignore storage failures.
    }
  }, [cookedLog]);

  const cookedIds = useMemo(() => new Set(Object.keys(cookedLog)), [cookedLog]);

  const markRecipeCooked = (id) => {
    if (!id) return;
    setCookedLog((previous) => {
      if (previous[id]) return previous;
      return { ...previous, [id]: new Date().toISOString() };
    });
  };

  const dropCooked = (id) => {
    setCookedLog((previous) => {
      if (!previous[id]) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
  };

  return { cookedLog, cookedIds, markRecipeCooked, dropCooked };
}
