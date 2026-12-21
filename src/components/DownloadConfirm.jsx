import { useRef } from 'react';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import { requestNotificationPermission } from '../lib/reminders.js';
import { IconDownload } from '../lib/icons.jsx';

// Confirmation before the offline Tomo Model GGUF download starts on Android.
export default function DownloadConfirm({ open, model, onCancel, onConfirm }) {
  const panelRef = useRef(null);
  const cancelRef = useRef(null);
  useFocusTrap(panelRef, open, cancelRef);

  if (!open) return null;

  const label = model?.label || 'Tomo Model';
  const size = model?.sizeText ? ` (${model.sizeText})` : '';

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-scrim p-4 animate-scrim-in"
      onClick={onCancel}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-confirm-title"
        className="w-full max-w-[440px] rounded-2xl bg-paper p-5 animate-sheet-in"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="download-confirm-title" className="ui-title-lg">
          Download {label}?
        </h2>
        <p className="mt-2 text-sm text-ink-soft text-pretty">
          One-time download{size}. Once saved on this device, Ask Nib works with
          no internet.
        </p>
        <p className="mt-2 text-sm text-ink-mute text-pretty">
          Tomo shows a live progress notification while it downloads. You can
          switch modes, cancel, or delete the model any time in Menu or Chat
          settings.
        </p>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="ui-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              await requestNotificationPermission().catch(() => {});
              onConfirm();
            }}
            className="ui-btn-primary"
          >
            <IconDownload width={16} height={16} />
            Start download
          </button>
        </div>
      </div>
    </div>
  );
}
