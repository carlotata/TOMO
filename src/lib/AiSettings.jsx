import { useEffect, useState } from 'react';
import {
  checkWebGpu,
  deleteLocalModel,
  ensureEngine,
  modelCached,
  onModelProgress,
  pickModel,
  unloadEngine,
} from './localModel.js';

const PRIMARY =
  'inline-flex min-h-10 items-center justify-center rounded-lg bg-ink px-3 text-sm font-semibold text-cream transition-colors hover:bg-ink-deep disabled:cursor-not-allowed disabled:opacity-50';
const SECONDARY =
  'inline-flex min-h-10 items-center justify-center rounded-lg border border-line-strong bg-paper px-3 text-sm font-semibold text-ink transition-colors hover:border-ink';

// Answer settings inside Ask Nib: online mode, on-device model and chat history.
// The model never downloads until the cook presses the download button.
export default function AiSettings({ prefs, onPrefsChange, online, onClearChat }) {
  const [phase, setPhase] = useState('checking');
  const [model, setModel] = useState(null);
  const [cached, setCached] = useState(false);
  const [progress, setProgress] = useState({ value: 0, text: '' });

  useEffect(() => {
    let alive = true;
    (async () => {
      const support = await checkWebGpu();
      if (!alive) return;
      if (!support.ok) {
        setPhase('unsupported');
        return;
      }
      const nextModel = pickModel(support);
      setModel(nextModel);
      const isCached = await modelCached(nextModel);
      if (!alive) return;
      setCached(isCached);
      setPhase('idle');
      if (prefs.aiEnabled && !isCached) {
        // The browser cleared the saved files. Ask for a download again.
        onPrefsChange({ ...prefs, aiEnabled: false });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const download = async () => {
    if (!model) return;
    setPhase('downloading');
    setProgress({ value: 0, text: '' });
    onModelProgress((report) => setProgress(report));
    try {
      await ensureEngine(model);
      setCached(true);
      setPhase('idle');
      onPrefsChange({ ...prefs, aiEnabled: true });
    } catch {
      setPhase('error');
    }
  };

  const turnOn = () => onPrefsChange({ ...prefs, aiEnabled: true });

  const turnOff = () => {
    unloadEngine();
    onPrefsChange({ ...prefs, aiEnabled: false });
  };

  const remove = async () => {
    await deleteLocalModel();
    setCached(false);
    setPhase('idle');
    onPrefsChange({ ...prefs, aiEnabled: false });
  };

  const aiOn = prefs.aiEnabled && cached;
  const pct = Math.round(Math.min(1, Math.max(0, progress.value || 0)) * 100);
  const modeText =
    !online || prefs.forceOffline
      ? aiOn
        ? `Now: ${model.label} on this device, with plain answers as fallback.`
        : 'Now: plain recipe answers on this device.'
      : 'Now: Gemini 3.5 Flash-Lite (online). Offline, Nib uses the on-device model or plain answers.';

  return (
    <div className="space-y-4 text-ink">
      <div>
        <h3 className="font-display text-status font-bold uppercase tracking-[0.015em] text-ink">
          Answer settings
        </h3>
        <p className="mt-1 text-sm text-ink-soft text-pretty">
          Recipe cards always come from the 40 local recipes. The wording can
          come from Gemini when online, or a small model on this device.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div className="min-w-0">
          <p className="text-body font-semibold text-ink">Stay offline only</p>
          <p className="mt-0.5 text-sm text-ink-mute text-pretty">
            Skip Gemini even when the internet is on.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.forceOffline}
          onClick={() =>
            onPrefsChange({ ...prefs, forceOffline: !prefs.forceOffline })
          }
          className="inline-flex min-h-9 flex-none items-center gap-2 rounded-md border border-line-strong bg-paper px-2.5 text-sm font-semibold text-ink transition-colors hover:border-ink"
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
          <p className="text-body font-semibold text-ink">On-device AI</p>
          <span
            className={`text-label font-bold uppercase tracking-[0.07em] ${
              aiOn ? 'text-basil' : 'text-ink-mute'
            }`}
          >
            {aiOn ? 'On' : cached ? 'Downloaded · off' : 'Not downloaded'}
          </span>
        </div>

        {phase === 'checking' && (
          <p className="mt-1.5 text-sm text-ink-mute">Checking this browser…</p>
        )}

        {phase === 'unsupported' && (
          <p className="mt-1.5 text-sm text-ink-mute text-pretty">
            This browser cannot run the on-device model. It needs WebGPU (Safari
            26 or iOS 26+, or Chrome 121+ on Android 12+). Nib still works
            offline with the plain recipe answers.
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
              <span
                className="block h-full rounded-xs bg-basil transition-[width] duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1.5 text-sm text-ink-mute text-pretty">
              Keep this tab open. The files are saved for offline use.
            </p>
          </div>
        )}

        {phase === 'error' && (
          <div className="mt-2" role="alert">
            <p className="text-sm text-tomato-deep text-pretty">
              The model could not start on this device. Nib will use the plain
              recipe answers.
              {online ? '' : ' Connect to the internet and try again.'}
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
                  Download &amp; turn on · {model.sizeText}
                </button>
                {!online && (
                  <p className="text-sm text-ink-mute text-pretty">
                    Connect to the internet for the first download. After that
                    it works offline.
                  </p>
                )}
                <p className="text-sm text-ink-mute text-pretty">
                  A small model for short answers. It can be wrong, so the
                  plain answer stays one tap away.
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
          className="mt-2 text-meta font-semibold text-tomato-deep underline underline-offset-[3px] transition-colors hover:text-ink"
        >
          Clear chat history
        </button>
      </div>
    </div>
  );
}
