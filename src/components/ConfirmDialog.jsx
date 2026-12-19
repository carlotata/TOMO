import { useRef } from 'react';
import { useFocusTrap } from '../lib/useFocusTrap.js';

export default function ConfirmDialog({
  title,
  body,
  confirmLabel = 'Confirm',
  busy = false,
  onCancel,
  onConfirm,
}) {
  const panelRef = useRef(null);
  const cancelRef = useRef(null);
  useFocusTrap(panelRef, true, cancelRef);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-scrim p-4 animate-scrim-in"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        className="w-full max-w-[420px] rounded-2xl bg-paper p-5 animate-sheet-in"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title" className="ui-title-lg">
          {title}
        </h2>
        <p id="confirm-body" className="mt-2 text-sm text-ink-soft text-pretty">
          {body}
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="ui-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="ui-btn-primary bg-tomato-deep hover:bg-tomato"
          >
            {busy && <span className="ui-spinner" aria-hidden="true" />}
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
