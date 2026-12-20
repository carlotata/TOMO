// Keeps a sheet mounted long enough to play its exit animation before it
// unmounts. `open` comes from the parent; when it flips to false the sheet
// stays mounted in a "closing" state for `duration` ms, then unmounts.
import { useEffect, useRef, useState } from 'react';

export function useClosing(open, duration = 200) {
  const [mounted, setMounted] = useState(Boolean(open));
  const [closing, setClosing] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    if (open) {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    timer.current = setTimeout(() => {
      setMounted(false);
      setClosing(false);
      timer.current = null;
    }, duration);
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [open]);

  return { mounted, closing };
}
