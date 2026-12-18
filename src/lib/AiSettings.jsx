import { useEffect, useState } from 'react';
import {
  checkWebGpu,
  deleteLocalModel,
  ensureEngine,
  getDownloadState,
  modelCached,
  pickModel,
  subscribeModelState,
  unloadEngine,
} from './localModel.js';

const PRIMARY = 'ui-btn-primary';
const SECONDARY = 'ui-btn-secondary';

// AI settings inside Ask Nib: chat mode, on-device model and clearing chat.
// The model never downloads until the cook presses the download button.
export default function AiSettings({
  prefs,
  onPrefsChange,
  online,
  isNative,
  onClearChat,
}) {
  const [supportPhase, setSupportPhase] = useState('checking'); // 'checking' | 'unsupported' | 'ready'
  const [supportReason, setSupportReason] = useState('');
  const [model, setModel] = useState(null);
  const [cached, setCached] = useState(false);
  const [dlState, setDlState] = useState(() => getDownloadState());

  useEffect(() => {
    const unsubscribe = subscribeModelState((next) => {
      setDlState(next);
      if (next.phase === 'ready') {
        setCached(true);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const support = await checkWebGpu();
      if (!alive) return;
      if (!support.ok) {
        setSupportReason(support.reason || 'error');
        setSupportPhase('unsupported');
        return;
      }
      const nextModel = pickModel(support);
      setModel(nextModel);
      const isCached = await modelCached(nextModel);
      if (!alive) return;
      setCached(isCached);
      setSupportPhase('ready');
      if (prefs.aiEnabled && !isCached && getDownloadState().phase !== 'downloading') {
        onPrefsChange({ ...prefs, aiEnabled: false });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const download = async () => {
    if (!model) return;
    try {
      await ensureEngine(model);
      setCached(true);
      onPrefsChange({ ...prefs, aiEnabled: true, chatEngine: 'local' });
    } catch (error) {
      // Error state is tracked in localModel.js via dlState.
      console.error('Model download failed:', error);
    }
  };

  const turnOn = () => onPrefsChange({ ...prefs, aiEnabled: true, chatEngine: 'local' });

  const turnOff = () => {
    unloadEngine();
    onPrefsChange({ ...prefs, aiEnabled: false, chatEngine: 'online' });
  };

  const remove = async () => {
    await deleteLocalModel();
    setCached(false);
    onPrefsChange({ ...prefs, aiEnabled: false, chatEngine: 'online' });
  };

  const isDownloading = dlState.phase === 'downloading';
  const phase =
    supportPhase !== 'ready'
      ? supportPhase
      : isDownloading
        ? 'downloading'
        : dlState.phase === 'error' && !cached
          ? 'error'
          : 'idle';

  const chatMode = prefs.chatEngine || (isNative ? 'local' : 'online');
  const aiOn = prefs.aiEnabled && cached && !isDownloading;
  const pct = Math.round(Math.min(1, Math.max(0, dlState.progress || 0)) * 100);
  const statusBadge = isDownloading
    ? `Downloading · ${pct}%`
    : aiOn
      ? 'On'
      : cached
        ? 'Downloaded · off'
        : 'Not downloaded';
  const modeText =
    chatMode === 'local'
      ? aiOn
        ? 'Active: Tomo Model on this device (offline ready).'
        : 'Active: Tomo recipes on this device. Download the Tomo Model below for richer offline wording.'
      : online
        ? 'Active: Tomo Cloud (online). When offline, Nib falls back to the Tomo Model or Tomo recipes.'
        : 'Active: offline. Using Tomo recipes on this device.';

  return (
    <div className="space-y-4 text-ink">
      <div>
        <h3 className="ui-title-sm">AI settings</h3>
        <p className="mt-1 text-sm text-ink-soft text-pretty">
          Recipe cards always come from the Tomo recipes. The wording can come
          from Tomo Cloud when online, or a small Tomo Model on this device.
        </p>
      </div>

      {!isNative && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink">Chat mode</p>
            <p className="mt-0.5 text-sm text-ink-mute text-pretty">
              Choose Tomo Cloud (online) or the Tomo Model (on this device).
            </p>
          </div>
          <div className="inline-flex gap-1 rounded-lg border border-line-strong bg-paper p-1">
            <button
              type="button"
              onClick={() => onPrefsChange({ ...prefs, chatEngine: 'online' })}
              className={
                chatMode === 'online'
                  ? 'rounded-md bg-ink px-3 py-1.5 text-sm font-semibold text-cream'
                  : 'rounded-md px-3 py-1.5 text-sm font-semibold text-ink'
              }
            >
              Online
            </button>
            <button
              type="button"
              onClick={() => onPrefsChange({ ...prefs, chatEngine: 'local' })}
              className={
                chatMode === 'local'
                  ? 'rounded-md bg-ink px-3 py-1.5 text-sm font-semibold text-cream'
                  : 'rounded-md px-3 py-1.5 text-sm font-semibold text-ink'
              }
            >
              On-device
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div className="min-w-0">
          <p className="text-body font-semibold text-ink">Stay offline only</p>
          <p className="mt-0.5 text-sm text-ink-mute text-pretty">
            Skip Tomo Cloud even when the internet is on.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.forceOffline}
          onClick={() =>
            onPrefsChange({ ...prefs, forceOffline: !prefs.forceOffline })
          }
          className="inline-flex min-h-10 flex-none items-center gap-2 rounded-md border border-line-strong bg-paper px-3 text-sm font-semibold text-ink transition-colors hover:border-ink"
        >
          <span
            className={`inline-block size-3 rounded-xs border-2 ${
              prefs.forceOffline
                ? 'border-basil bg-basil'
                : 'border-tally bg-transparent'
            }`}
            aria-hidden="true"
          />
          {prefs.forceOffline ? 'On' : 'Off'}
        </button>
      </div>

      <div className="border-t border-line pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="text-body font-semibold text-ink">Tomo Model</p>
          <span
            className={`text-label font-bold uppercase tracking-[0.07em] ${
              aiOn || isDownloading ? 'text-basil' : 'text-ink-mute'
            }`}
          >
            {statusBadge}
          </span>
        </div>

        {phase === 'checking' && (
          <p className="mt-1.5 text-sm text-ink-mute">Checking this browser…</p>
        )}

        {phase === 'unsupported' && (
          <p className="mt-1.5 text-sm text-ink-mute text-pretty">
            {supportReason === 'no-webgpu' || supportReason === 'no-adapter'
              ? 'This browser cannot run the Tomo Model. It needs WebGPU (Safari 26 or iOS 26+, or Chrome 121+ on Android 12+). Nib still works offline with the Tomo recipes.'
              : supportReason === 'low-storage-textures'
                ? 'This device\u2019s graphics chip does not expose enough storage textures for the Tomo Model. Nib still works offline with the Tomo recipes.'
                : supportReason === 'low-workgroup-storage'
                  ? 'This device\u2019s graphics chip does not expose enough workgroup storage for the Tomo Model. Nib still works offline with the Tomo recipes.'
                  : 'This browser could not start WebGPU for the Tomo Model. Nib still works offline with the Tomo recipes.'}
          </p>
        )}

        {phase === 'downloading' && (
          <div className="mt-2" role="status" aria-live="polite">
            <div className="flex items-baseline justify-between gap-3 text-sm font-semibold text-ink">
              <span>Downloading {model?.label}…</span>
              <span className="tabular">{pct}%</span>
            </div>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-xs bg-line"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-xs bg-basil transition-[width] duration-300"
                style={{ width: pct > 0 ? `${pct}%` : '100%' }}
              >
                {pct === 0 && (
                  <div className="h-full w-full animate-progress-stripe bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.4)_50%,transparent_100%)] bg-[length:200%_100%]" />
                )}
              </div>
            </div>
            <p className="mt-1.5 text-sm text-ink-mute text-pretty">
              {dlState.text || 'Downloading in the background. You can close this panel — just keep the browser tab open.'}
            </p>
          </div>
        )}

        {phase === 'error' && (
          <div className="mt-2" role="alert">
            <p className="text-sm text-tomato-deep text-pretty">
              The model could not start on this device. Nib will use the Tomo
              recipes. {online ? '' : ' Connect to the internet and try again.'}
              {dlState.error ? ` (${dlState.error.slice(0, 200)})` : ''}
            </p>
            <button
              type="button"
              onClick={download}
              disabled={!online}
              className={`mt-2 ${SECONDARY}`}
            >
              Try again
            </button>
          </div>
        )}

        {phase === 'idle' && model && (
          <div className="mt-2 space-y-2">
            <p className="text-sm text-ink-mute text-pretty">
              {model.label} · {model.sizeText} download, once. Saved in this
              browser for offline use.
            </p>
            {aiOn ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={turnOff} className={SECONDARY}>
                  Turn off
                </button>
                <button type="button" onClick={remove} className={SECONDARY}>
                  Delete model
                </button>
              </div>
            ) : cached ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={turnOn} className={PRIMARY}>
                  Turn on
                </button>
                <button type="button" onClick={remove} className={SECONDARY}>
                  Delete model
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={download}
                  disabled={!online}
                  className={PRIMARY}
                >
                  Download Tomo Model · {model.sizeText}
                </button>
                <p className="text-sm text-ink-mute text-pretty">
                  This only downloads the on-device model. Tomo Cloud online
                  answers still work when you are online.
                </p>
                {!online && (
                  <p className="text-sm text-ink-mute text-pretty">
                    Connect to the internet for the first download. After that it
                    works offline.
                  </p>
                )}
                <p className="text-sm text-ink-mute text-pretty">
                  A small model for short answers. It can be wrong, so the plain
                  answer stays one tap away.
                </p>
              </>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-line pt-3">
        <p className="text-sm text-ink-soft text-pretty">{modeText}</p>
        <button
          type="button"
          onClick={onClearChat}
          className="ui-link mt-2"
        >
          Clear chat history
        </button>
        <p className="mt-3 text-label text-ink-mute">
          TOMO — Today's Original Meal Options
        </p>
      </div>
    </div>
  );
}
