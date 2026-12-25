import { useState } from 'react';
import { IconCheck, IconCloud, IconCpu, IconDownload, IconTrash } from './icons.jsx';
import { nibCharacter } from './characters.js';

const SUPPORT_COPY = {
  'android-only': 'Offline Tomo Model (Pom) runs natively in the Android app (APK).',
  'apk-update-needed': 'Update to the latest Android app (APK) to run the offline Tomo Model (Pom).',
  error: 'Offline Tomo Model (Pom) is not available on this device.',
};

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

// Settings inside Ask Nib: Online mode (Nib) vs Offline mode (Pom), download
// and delete controls, chat style and clearing the saved chat.
export default function ChatSettings({
  prefs,
  updatePrefs,
  online,
  modelApi,
  onClearChat,
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState('');
  const memoryList = Array.isArray(prefs.memory) ? prefs.memory : [];

  const addMemoryNote = (event) => {
    event.preventDefault();
    const note = memoryDraft.trim().slice(0, 80);
    if (!note) return;
    if (!memoryList.some((item) => item.toLowerCase() === note.toLowerCase())) {
      updatePrefs({ memory: [...memoryList, note].slice(-15) });
    }
    setMemoryDraft('');
  };

  const removeMemoryNote = (index) => {
    updatePrefs({ memory: memoryList.filter((_, i) => i !== index) });
  };
  const { support, model, cached, downloadState: dl, download, cancel, remove, release } = modelApi;

  const mode = prefs.chatEngine === 'online' ? 'online' : 'offline';
  const offlineChar = nibCharacter('offline');
  const downloading = dl.phase === 'downloading';
  const loading = dl.phase === 'loading';
  const busyModel = downloading || loading;
  const failed = dl.phase === 'error' && !cached;
  const pct = Math.round(Math.min(1, Math.max(0, dl.progress || 0)) * 100);

  const setMode = (next) => {
    updatePrefs({ chatEngine: next });
    if (next === 'online') release();
  };

  const unsupported = support.phase === 'unsupported';
  const modeText =
    mode === 'online'
      ? online
        ? 'Nib · Uses Tomo Cloud (internet required).'
        : unsupported
          ? 'No connection. Reconnect for Online mode (offline AI runs in the Android APK).'
          : 'No connection. Switch to Offline or reconnect.'
      : unsupported
        ? 'Offline AI runs natively in the Android app (APK). Switch to Online mode above.'
        : cached
          ? `${offlineChar.name} · On-device model · works offline.`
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
              { id: 'online', label: 'Online · Nib', Icon: IconCloud },
              { id: 'offline', label: 'Offline · Pom', Icon: IconCpu },
            ]}
          />
        </div>
        <p className="mt-1.5 text-label font-semibold text-ink-mute" role="status">
          {modeText}
        </p>
      </section>

      {mode === 'offline' && (
      <section aria-labelledby="tomo-model-label" className="border-t border-line pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h4 id="tomo-model-label" className="text-body font-semibold text-ink">
            Offline model · Pom
          </h4>
          <span
            className={`text-label font-bold uppercase tracking-[0.07em] ${
              cached || busyModel ? 'text-basil' : failed ? 'text-tomato-deep' : 'text-ink-mute'
            }`}
          >
            {unsupported
              ? support.reason === 'apk-update-needed'
                ? 'APK update needed'
                : 'Android APK only'
              : loading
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

        {support.phase === 'checking' && (
          <p className="mt-2 text-sm text-ink-mute" role="status">
            Checking this device…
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
                        : 'Keep Tomo open while the model downloads. You can use Tomo once it finishes.')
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
                {confirmDelete ? (
                  <div className="rounded-lg border border-line-strong bg-panel p-3">
                    <p className="text-sm text-ink-soft text-pretty">
                      Delete {model.label} ({model.sizeText}) from this device?
                      You will need to download it again to chat offline.
                    </p>
                    <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="ui-btn-secondary"
                      >
                        Keep model
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDelete(false);
                          remove();
                        }}
                        className="ui-btn-primary bg-tomato-deep hover:bg-tomato"
                      >
                        <IconTrash width={16} height={16} />
                        Delete model
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="ui-btn-secondary text-tomato-deep hover:border-tomato"
                    >
                      <IconTrash width={16} height={16} />
                      Delete model
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="text-sm text-ink-soft text-pretty">
                  {model.label} · {model.sizeText} one-time download. Keep Tomo
                  open while it downloads.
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
                    {failed ? 'Try download again' : `Download Pom · ${model.sizeText}`}
                  </button>
                </div>
                {!online && (
                  <p className="text-sm text-ink-mute text-pretty">
                    Connect to the internet for the first download. After that
                    it works offline.
                  </p>
                )}
                <p className="text-sm text-ink-mute text-pretty">
                  On-device model — can make mistakes. Cancel or delete any time.
                </p>
              </>
            )}
          </div>
        )}
      </section>
      )}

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

      <section aria-labelledby="chat-memory-label" className="border-t border-line pt-4">
        <h4 id="chat-memory-label" className="text-body font-semibold text-ink">
          Cook memory
        </h4>
        <p className="mt-0.5 text-sm text-ink-mute text-pretty">
          Remembered across chats even if you clear history (dislikes, tools like air fryer, spice level).
        </p>
        {memoryList.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5 list-none p-0">
            {memoryList.map((note, index) => (
              <li
                key={`${note}-${index}`}
                className="inline-flex items-center gap-1.5 rounded border border-line-strong bg-paper px-2.5 py-1 text-xs font-semibold text-ink"
              >
                <span>{note}</span>
                <button
                  type="button"
                  onClick={() => removeMemoryNote(index)}
                  aria-label={`Remove memory: ${note}`}
                  className="text-ink-mute hover:text-tomato-deep"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addMemoryNote} className="mt-2.5 flex gap-2">
          <input
            type="text"
            value={memoryDraft}
            onChange={(event) => setMemoryDraft(event.target.value)}
            maxLength={80}
            placeholder="e.g. Has an air fryer, prefers spicy"
            aria-label="Add a cook memory note"
            className="ui-input min-w-0 flex-1 !min-h-10 !text-sm"
          />
          <button
            type="submit"
            disabled={!memoryDraft.trim()}
            className="ui-btn-secondary !min-h-10 !px-3 !text-sm disabled:opacity-50"
          >
            Add
          </button>
        </form>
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
