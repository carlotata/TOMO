import { useCallback, useEffect, useRef, useState } from 'react';
import { COUNTRY_STAPLE_MAP, INGREDIENT_MAP } from './ingredients.js';

const STORAGE_KEY = 'cook-from-what-you-have:pantry';
const CUSTOM_ITEMS_KEY = 'cook-from-what-you-have:custom-items';
const ADDED_AT_KEY = 'tomo:pantry-added';
export const MAX_CUSTOM = 80;
const STARTER_STAPLES = [
  'salt',
  'black pepper',
  'cooking oil',
  'vinegar',
  'soy sauce',
  'onion',
  'garlic',
  'rice',
  'egg',
  'sugar',
];

function loadCustomItems() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CUSTOM_ITEMS_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    const seen = new Set();
    const out = [];
    for (const item of saved) {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') continue;
      const id = item.id.trim().toLowerCase().slice(0, 40);
      const name = item.name.trim().slice(0, 40);
      if (!id || !name || INGREDIENT_MAP[id] || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name });
      if (out.length >= MAX_CUSTOM) break;
    }
    return out;
  } catch {
    return [];
  }
}

function loadPantry(customList) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return new Set();
    const customIds = new Set((customList || []).map((item) => item.id));
    return new Set(
      saved.filter(
        (id) =>
          typeof id === 'string' &&
          (INGREDIENT_MAP[id] || COUNTRY_STAPLE_MAP[id] || customIds.has(id))
      )
    );
  } catch {
    return new Set();
  }
}

function loadAddedAt() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(ADDED_AT_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

// The kitchen: the items the cook ticked, plus the cook's own items. Both are
// stored on this device only.
export function usePantry() {
  const [customItems, setCustomItems] = useState(loadCustomItems);
  const [have, setHave] = useState(() => loadPantry(customItems));
  const [addedAt, setAddedAt] = useState(loadAddedAt);
  const customItemsRef = useRef(customItems);
  const haveRef = useRef(have);

  useEffect(() => {
    customItemsRef.current = customItems;
  }, [customItems]);

  useEffect(() => {
    haveRef.current = have;
  }, [have]);

  // Local-first saves for the pantry and custom items.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...have]));
    } catch {
      // Storage can be blocked. The pantry still works for this visit.
    }
  }, [have]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_ITEMS_KEY, JSON.stringify(customItems));
    } catch {
      // Ignore storage failures.
    }
  }, [customItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ADDED_AT_KEY, JSON.stringify(addedAt));
    } catch {
      // Ignore storage failures.
    }
  }, [addedAt]);

  const toggle = useCallback((id) => {
    setHave((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setAddedAt((prev) => ({ ...prev, [id]: new Date().toISOString() }));
      }
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setHave(new Set());
    setAddedAt({});
  }, []);

  const addCustomItem = useCallback((rawName) => {
    const clean = String(rawName || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
    if (!clean) return;
    const id = clean.toLowerCase();
    if (!INGREDIENT_MAP[id] && !customItemsRef.current.some((item) => item.id === id)) {
      const name = clean.charAt(0).toUpperCase() + clean.slice(1);
      setCustomItems((previous) => {
        const next = [{ id, name }, ...previous].slice(0, MAX_CUSTOM);
        customItemsRef.current = next;
        return next;
      });
    }
    setHave((previous) => {
      const next = new Set(previous);
      next.add(id);
      return next;
    });
    setAddedAt((prev) => ({ ...prev, [id]: new Date().toISOString() }));
  }, []);

  const removeCustomItem = useCallback((id) => {
    setCustomItems((previous) => {
      const next = previous.filter((item) => item.id !== id);
      customItemsRef.current = next;
      return next;
    });
    setHave((previous) => {
      if (!previous.has(id)) return previous;
      const next = new Set(previous);
      next.delete(id);
      return next;
    });
  }, []);

  const pickStarterStaples = useCallback(() => {
    const now = new Date().toISOString();
    setHave((previous) => {
      const next = new Set(previous);
      STARTER_STAPLES.forEach((id) => next.add(id));
      return next;
    });
    setAddedAt((prev) => {
      const next = { ...prev };
      STARTER_STAPLES.forEach((id) => {
        if (!next[id]) next[id] = now;
      });
      return next;
    });
  }, []);

  const addItems = useCallback((ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    const now = new Date().toISOString();
    setHave((previous) => {
      const next = new Set(previous);
      ids.forEach((id) => next.add(id));
      return next;
    });
    setAddedAt((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        if (!next[id]) next[id] = now;
      });
      return next;
    });
  }, []);

  return {
    have,
    haveRef,
    customItems,
    customItemsRef,
    addedAt,
    toggle,
    clearAll,
    addCustomItem,
    removeCustomItem,
    pickStarterStaples,
    addItems,
  };
}
