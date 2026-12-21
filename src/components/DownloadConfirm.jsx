import { useEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import {
  getDownloadNotificationPermission,
  openDownloadNotificationSettings,
  requestDownloadNotificationPermission,
} from '../lib/nativeDownloadNotify.js';
import { IconCheckCircle, IconDownload } from '../lib/icons.jsx';

// Confirmation before the offline Tomo Model download starts. On Android it
// shows the real notification permission state (on or off) and lets the cook
// allow notifications or open the Android settings first.
export default function DownloadConfirm({ open, model, onCancel, onConfirm }) {
  const panelRef = useRef(null);
  const cancelRef = useRef(null);
  const [status, setStatus] = useState('checking');
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);
  useFocusTrap(panelRef, open, cancelRef);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setBusy(false);
    setAsked(false);
    setStatus('checking');
    const check = () => {
      getDownloadNotificationPermission().then((next) => {
        if (alive) setStatus(next);
      });
    };
    check();
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [open]);

  if (!open) return null;

  const askPermission = async () => {
    setBusy(true);
    setAsked(true);
    const ok = await requestDownloadNotificationPermission();
    setStatus(ok ? 'granted' : 'denied');
    setBusy(false);
  };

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
          One-time download{size}. It works with no internet after that. The
          Android app (APK) runs the download in the background. Keep
          notifications on to see its progress.
        </p>

        <div
          className={`mt-4 rounded-lg border px-3 py-3 ${
            status === 'granted'
              ? 'border-basil bg-basil-tint'
              : 'border-line-strong bg-panel'
          }`}
          role="status"
          aria-live="polite"
        >
          {status === 'checking' ? (
            <p className="text-sm text-ink-mute">
              Checking your notification setting…
            </p>
          ) : status === 'granted' ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-basil-deep">
                <IconCheckCircle width={16} height={16} />
                Notifications are on
              </p>
              <p className="mt-1 text-sm text-ink-soft text-pretty">
                Tomo will show the download progress and tell you when the model
                is ready.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink">
                {status === 'denied'
                  ? 'Notifications are off'
                  : 'Could not check notifications'}
              </p>
              <p className="mt-1 text-sm text-ink-soft text-pretty">
                Turn notifications on to see the download progress, and to let
                Android keep the download running when you switch to another
                app.
              </p>
              {asked && status === 'denied' && (
                <p className="mt-1.5 text-sm text-tomato-deep text-pretty">
                  Notifications are still off. Allow them in Android Settings
                  &gt; Apps &gt; Tomo &gt; Notifications.
                </p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={askPermission}
                  disabled={busy}
                  className="ui-btn-secondary"
                >
                  {busy ? 'Please wait…' : 'Allow notifications'}
                </button>
                <button
                  type="button"
                  onClick={() => openDownloadNotificationSettings()}
                  className="ui-btn-secondary"
                >
                  Open settings
                </button>
              </div>
            </>
          )}
        </div>

        <p className="mt-3 text-sm text-ink-mute text-pretty">
          On some phones, also allow background activity for Tomo in Android
          settings so the download does not stop.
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
            onClick={onConfirm}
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
