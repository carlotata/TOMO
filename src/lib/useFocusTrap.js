import { useEffect } from 'react';

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function visibleFocusable(root) {
  return [...root.querySelectorAll(FOCUSABLE)].filter((node) => {
    if (node.hasAttribute('disabled') || node.getAttribute('aria-hidden') === 'true') {
      return false;
    }
    return node.getClientRects().length > 0;
  });
}

// Keeps keyboard focus inside one dialog or drawer. Restores focus to the
// control that opened it when the layer closes.
export function useFocusTrap(ref, active, initialFocusRef) {
  useEffect(() => {
    if (!active || !ref.current) return undefined;
    const root = ref.current;
    const previous = document.activeElement;

    const focusInitial = () => {
      const preferred = initialFocusRef?.current;
      const target =
        preferred && root.contains(preferred) && preferred.getClientRects().length > 0
          ? preferred
          : visibleFocusable(root)[0] || root;
      if (target && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
      }
    };

    const timer = window.setTimeout(focusInitial, 30);

    const onKeyDown = (event) => {
      if (event.key !== 'Tab') return;
      const nodes = visibleFocusable(root);
      if (nodes.length === 0) {
        event.preventDefault();
        root.focus?.({ preventScroll: true });
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const current = document.activeElement;
      if (event.shiftKey) {
        if (current === first || !root.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !root.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };

    root.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      root.removeEventListener('keydown', onKeyDown);
      if (
        previous &&
        typeof previous.focus === 'function' &&
        document.contains(previous) &&
        previous !== document.body
      ) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [active, ref, initialFocusRef]);
}
