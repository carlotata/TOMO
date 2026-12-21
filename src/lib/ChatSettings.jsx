import { useState } from 'react';
import { isNativeApp } from './platform.js';
import { IconCheck, IconCloud, IconCpu, IconDownload, IconTrash } from './icons.jsx';
import { MODEL_TIERS } from './localModel.js';
import { nibCharacter, offlineVariantForTier } from './characters.js';

const SUPPORT_COPY = {
  'no-webgpu': 'This browser cannot run the Tomo Model. It needs WebGPU.',
  'no-adapter': 'This browser cannot run the Tomo Model. It needs WebGPU.',
  'low-storage-textures':
    'This device’s graphics chip does not have enough storage textures for the Tomo Model.',
  'low-workgroup-storage':
    'This device’s graphics chip does not have enough workgroup memory for the Tomo Model.',
  error: 'This browser could not start WebGPU for the Tomo Model.',
};

function ModelTierPicker({ value, onChange, options }) {
  return (
    <div role="radiogroup" aria-label="Tomo Model size" className="flex flex-col gap-1.5">
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.id)}
            className={`flex min-h-12 w-full flex-col justify-center rounded-lg border px-3 py-2 text-left transition-colors ${
              active
                ? 'border-ink bg-ink text-cream'
                : 'border-line-strong bg-paper text-ink hover:border-ink'
            }`}
          >
            <span className="flex w-full items-baseline justify-between gap-2">
              <span className="text-sm font-semibold">{option.label}</span>
              <span
                className={`text-label font-semibold tabular ${
                  active ? 'text-cream/80' : 'text-ink-mute'
                }`}
              >
                {option.size}
              </span>
            </span>
            <span
              className={`mt-0.5 text-label leading-snug ${
                active ? 'text-cream/80' : 'text-ink-mute'
              }`}
            >
              {option.hint}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Segmented({ label, value, onChange, options }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-cols-2 gap-1 rounded-lg border border-line-strong bg-paper p-1"
    >
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold transition-colors sm:min-h-11 ${
              active
                ? 'bg-ink text-cream'
                : 'text-ink-soft hover:bg-panel hover:text-ink'
            }`}
          >
            {option.Icon && <option.Icon width={16} height={16} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

// Settings inside Ask Nib: Online mode vs Offline Tomo Model, download and
// delete controls, chat style and clearing the saved chat.
export default function ChatSettings({
  prefs,
  updatePrefs,
  online,
  modelApi,
  onClearChat,
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  const { support, model, cached, downloadState: dl, download, cancel, remove, release } = modelApi;

  const mode = prefs.chatEngine === 'online' ? 'online' : 'offline';
  const activeTier =
    prefs.modelTier === 'full'
      ? 'full'
      : prefs.modelTier === 'balanced'
        ? 'balanced'
        : 'lite';
  const offlineChar = nibCharacter(offlineVariantForTier(activeTier));
  const dlMatchesTier = !dl.tier || dl.tier === activeTier;
  const downloading = dl.phase === 'downloading' && dlMatchesTier;
  const loading = dl.phase === 'loading' && dlMatchesTier;
  const busyModel = downloading || loading;
  const busyOtherTier =
    (dl.phase === 'downloading' || dl.phase === 'loading') && !dlMatchesTier;
  const failed = dl.phase === 'error' && dlMatchesTier && !cached;
  const pct = Math.round(Math.min(1, Math.max(0, dl.progress || 0)) * 100);
  const native = isNativeApp();

  const setMode = (next) => {
    updatePrefs({ chatEngine: next });
    if (next === 'online') release();
  };

  const modeText =
    mode === 'online'
      ? online
        ? 'Uses Tomo Cloud (internet required).'
        : 'No connection. Switch to Offline or reconnect.'
      : cached
        ? `On-device · ${offlineChar.name} · works offline.`
        : `Download ${offlineChar.name} below for offline answers.`;

  return (
    <div className="space-y-5 text-ink">
      <section aria-labelledby="chat-mode-label">
        <h4 id="chat-mode-label" className="text-body font-semibold text-ink">
          Answer mode
        </h4>
        <div className="mt-2">
          <Segmented
            label="Answer mode"
            value={mode}
            onChange={setMode}
            options={[
              { id: 'online', label: 'Online', Icon: IconCloud },
              { id: 'offline', label: 'Offline', Icon: IconCpu },
            ]}
          />
        </div>
        <p className="mt-1.5 text-label font-semibold text-ink-mute" role="status">
          {modeText}
        </p>
      </section>

      <section aria-labelledby="tomo-model-label" className="border-t border-line pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h4 id="tomo-model-label" className="text-body font-semibold text-ink">
            Offline model
          </h4>
          <span
            className={`text-label font-bold uppercase tracking-[0.07em] ${
              cached || busyModel ? 'text-basil' : failed ? 'text-tomato-deep' : 'text-ink-mute'
            }`}
          >
            {loading
              ? `Loading · ${pct}%`
              : downloading
                ? `Downloading · ${pct}%`
                : cached
                  ? 'Downloaded'
                  : failed
                    ? 'Failed'
                    : 'Not downloaded'}
          </span>
        </div>

        <div className="mt-2.5">
          <ModelTierPicker
            value={activeTier}
            onChange={(value) => updatePrefs({ modelTier: value })}
            options={[
              { id: 'lite', label: 'Lite · Pip', size: '~380 MB', hint: 'Fastest · lowest memory' },
              { id: 'balanced', label: 'Balanced · Pod', size: '~640 MB', hint: 'Best everyday mix' },
              { id: 'full', label: 'Full · Pom', size: '~1.6 GB', hint: 'Best quality · more RAM' },
            ]}
          />
          {busyOtherTier && (
            <p className="mt-1.5 text-label font-semibold text-ink-mute" role="status">
              {dl.tier === 'full'
                ? 'Full (Pom)'
                : dl.tier === 'balanced'
                  ? 'Balanced (Pod)'
                  : 'Lite (Pip)'}{' '}
              is {dl.phase}. Switch back to view or cancel.
            </p>
          )}
        </div>

        {support.phase === 'checking' && (
          <p className="mt-2 text-sm text-ink-mute" role="status">
            Checking this browser…
          </p>
        )}

        {support.phase === 'unsupported' && (
          <p className="mt-2 text-sm text-ink-soft text-pretty">
            {SUPPORT_COPY[support.reason] || SUPPORT_COPY.error} Online mode still
            works on this device.
          </p>
        )}

        {support.phase === 'ready' && model && (
          <div className="mt-2 space-y-2.5">
            {busyModel ? (
              <div role="status" aria-live="polite">
                <div className="flex items-baseline justify-between gap-3 text-sm font-semibold text-ink">
                  <span>
                    {loading ? `Loading ${model.label}…` : `Downloading ${model.label}…`}
                  </span>
                  <span className="tabular">{pct}%</span>
                </div>
                <div
                  className="mt-1.5 h-2 overflow-hidden rounded-xs bg-line"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  aria-label="Tomo Model download progress"
                >
                  <div
                    className={`h-full rounded-xs bg-basil transition-[width] duration-300 ${
                      pct === 0 ? 'w-full animate-progress-stripe' : ''
                    }`}
                    style={pct > 0 ? { width: `${pct}%` } : undefined}
                  />
                </div>
                <p className="mt-1.5 text-sm text-ink-mute text-pretty">
                  {String(
                    dl.text ||
                      (loading
                        ? `Loading ${model.label} into memory…`
                        : native
                          ? 'Downloading in the background. You can keep using Tomo.'
                          : 'Keep this tab open while the model downloads. You can use Tomo once it finishes.')
                  ).slice(0, 160)}
                </p>
                <button type="button" onClick={cancel} className="ui-btn-secondary mt-2.5">
                  {loading ? 'Cancel loading' : 'Cancel download'}
                </button>
              </div>
            ) : cached ? (
              <>
                <p className="text-sm text-ink-soft text-pretty">
                  {model.label} is saved on this device ({model.sizeText}). It
                  works with no internet.
                  {mode === 'online'
                    ? ' Switch to Offline mode to use it for answers.'
                    : ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={remove}
                    className="ui-btn-secondary text-tomato-deep hover:border-tomato"
                  >
                    <IconTrash width={16} height={16} />
                    Delete model
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-ink-soft text-pretty">
                  {model.label} · {model.sizeText} one-time download.
                  {native
                    ? ' Keeps downloading in the background.'
                    : ' Keep this tab open.'}
                </p>
                {failed && (
                  <div role="alert" className="rounded-lg border border-tomato bg-tomato/5 px-3 py-2.5">
                    <p className="text-sm font-semibold text-tomato-deep">
                      The model could not finish downloading.
                    </p>
                    <p className="mt-0.5 text-sm text-ink-soft text-pretty">
                      {online
                        ? 'Check your connection and try again.'
                        : 'Connect to the internet and try again.'}
                    </p>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={download}
                    className="ui-btn-primary"
                  >
                    <IconDownload width={16} height={16} />
                    {failed ? 'Try download again' : `Download Tomo Model · ${model.sizeText}`}
                  </button>
                </div>
                {!online && (
                  <p className="text-sm text-ink-mute text-pretty">
                    Connect to the internet for the first download. After that
                    it works offline.
                  </p>
                )}
                <p className="text-sm text-ink-mute text-pretty">
                  The offline model is small and can be wrong. You can cancel or
                  delete it at any time.
                </p>
              </>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="chat-style-label" className="border-t border-line pt-4">
        <h4 id="chat-style-label" className="text-body font-semibold text-ink">
          Chat style
        </h4>
        <p className="mb-2 mt-0.5 text-sm text-ink-mute text-pretty">
          Bubbles use coloured panels. Plain shows text with a simple rule.
        </p>
        <Segmented
          label="Chat style"
          value={prefs.chatStyle === 'plain' ? 'plain' : 'bubble'}
          onChange={(value) => updatePrefs({ chatStyle: value })}
          options={[
            { id: 'bubble', label: 'Bubbles' },
            { id: 'plain', label: 'Plain' },
          ]}
        />
      </section>

      <section aria-labelledby="chat-clear-label" className="border-t border-line pt-4">
        <h4 id="chat-clear-label" className="text-body font-semibold text-ink">
          Chat history
        </h4>
        {confirmClear ? (
          <div className="mt-2 rounded-lg border border-line-strong bg-panel p-3">
            <p className="text-sm text-ink-soft text-pretty">
              Clear every saved message in this chat? This cannot be undone.
            </p>
            <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="ui-btn-secondary"
              >
                Keep messages
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  onClearChat();
                }}
                className="ui-btn-primary bg-tomato-deep hover:bg-tomato"
              >
                <IconCheck width={16} height={16} />
                Clear messages
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-mute text-pretty">
              Messages stay on this device only.
            </p>
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="ui-btn-secondary"
            >
              Clear chat history
            </button>
          </div>
        )}
      </section>

      <p className="border-t border-line pt-3 text-label font-semibold text-ink-mute">
        TOMO — Today&apos;s Original Meal Options
      </p>
    </div>
  );
}
