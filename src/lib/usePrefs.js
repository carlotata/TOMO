import { useCallback, useRef, useState } from 'react';
import { DEFAULT_PREFS, setSetting } from './db.js';

// Settings live in IndexedDB and apply only when the cook saves them. The ref
// keeps handoff code (onboarding, settings save) on the newest value.
export function usePrefs() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const prefsRef = useRef(prefs);

  const applyPrefs = useCallback((next) => {
    prefsRef.current = next;
    setPrefs(next);
  }, []);

  const updatePrefs = useCallback(
    (patch) => {
      const base = prefsRef.current;
      const next = typeof patch === 'function' ? patch(base) : { ...base, ...patch };
      applyPrefs(next);
      setSetting('prefs', next);
    },
    [applyPrefs]
  );

  return { prefs, prefsRef, applyPrefs, updatePrefs };
}
