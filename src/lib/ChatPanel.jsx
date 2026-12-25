import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { INGREDIENT_MAP } from './ingredients.js';
import { useFocusTrap } from './useFocusTrap.js';
import { useClosing } from './useClosing.js';
import Nib from './Nib.jsx';
import ChatSettings from './ChatSettings.jsx';
import { nibCharacter, nibVariantFor } from './characters.js';
import { dayKey, formatDayHeading, formatTimeOnly } from './dateGroups.js';
import {
  IconArrow,
  IconCheck,
  IconClose,
  IconSend,
  IconSettings,
  IconStop,
} from './icons.jsx';

function sourceLabel(source, messageChar) {
  if (source === 'local') {
    return `${messageChar.name} · ${messageChar.modelLabel} · on this device`;
  }
  if (source === 'online' || source === 'gemini') return 'Tomo Cloud · online';
  if (source === 'system') return messageChar?.name || 'Nib';
  return 'Tomo Cloud · online';
}

function thinkingText(source, messageName, genState) {
  if (genState === 'INITIALIZING') return 'Preparing local AI…';
  return `${messageName || 'Nib'} is thinking`;
}

function ThinkingBubble({ text }) {
  return (
    <div
      className="inline-flex items-center gap-2 rounded-xl rounded-tl-sm border border-line bg-panel px-3.5 py-2.5 text-sm font-semibold text-ink-soft"
      role="status"
      aria-live="polite"
    >
      <span>{text}</span>
      <span className="thinking-dots" aria-hidden="true">
        <span className="thinking-dot" />
        <span className="thinking-dot" />
        <span className="thinking-dot" />
      </span>
    </div>
  );
}

function accentOf(recipe) {
  return recipe?.accent || '#ffe7da';
}

export default function ChatPanel({
  messages,
  generating,
  genState,
  onAsk,
  onRetry,
  onContinue,
  onStop,
  onClose,
  onSaveRecipe,
  savedIds,
  onClearChat,
  starters,
  closeRef,
  inputRef,
  scrollRef,
  prefs,
  updatePrefs,
  online,
  modelApi,
  sheet,
  setSheet,
  trapFocus,
  nameOf = (id) => INGREDIENT_MAP[id]?.name || id,
}) {
  const panelRef = useRef(null);
  const sheetRef = useRef(null);
  const sheetCloseRef = useRef(null);
  // The draft lives here so typing does not re-render the whole workspace.
  const [draft, setDraft] = useState('');
  const stickToBottomRef = useRef(true);
  const initialScrollSettledRef = useRef(false);
  const mountedAtRef = useRef(Date.now());

  useFocusTrap(panelRef, trapFocus && !sheet, closeRef);
  useFocusTrap(sheetRef, Boolean(sheet), sheetCloseRef);

  const busy = generating !== null;
  const chatStyle = prefs.chatStyle === 'plain' ? 'plain' : 'bubble';
  const { mounted: sheetMounted, closing: sheetClosing } = useClosing(Boolean(sheet), 200);
  const profileName = prefs.profileName || '';
  const mode = prefs.chatEngine === 'online' ? 'online' : 'offline';
  const offlineChar = nibCharacter('offline');
  const activeVariant = nibVariantFor(prefs);
  const activeChar = nibCharacter(activeVariant);
  const { cached, downloadState: dl, support } = modelApi;
  const downloading = dl.phase === 'downloading';
  const loading = dl.phase === 'loading';
  const busyModel = downloading || loading;
  const pct = Math.round(Math.min(1, Math.max(0, dl.progress || 0)) * 100);

  const modeStatus = loading
    ? { label: `Loading ${offlineChar.name} · ${pct}%`, dot: 'bg-basil animate-pulse' }
    : downloading
      ? { label: `Downloading ${offlineChar.name} · ${pct}%`, dot: 'bg-basil animate-pulse' }
      : mode === 'online'
      ? online
        ? { label: 'TOMO ONLINE · Tomo Cloud', dot: 'bg-basil' }
        : { label: 'TOMO ONLINE · no connection', dot: 'bg-tally' }
      : cached
        ? { label: `TOMO OFFLINE · ${offlineChar.name}`, dot: 'bg-basil' }
        : { label: `TOMO OFFLINE · ${offlineChar.name} · model not downloaded`, dot: 'bg-tally' };

  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return undefined;
    stickToBottomRef.current = true;
    initialScrollSettledRef.current = false;
    const jump = () => {
      node.scrollTop = node.scrollHeight;
    };
    jump();
    const frame = window.requestAnimationFrame(jump);
    const settle = window.setTimeout(() => {
      jump();
      initialScrollSettledRef.current = true;
    }, 120);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [scrollRef]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !stickToBottomRef.current) return undefined;
    // Read layout inside rAF and only follow when the cook is near the end.
    const frame = window.requestAnimationFrame(() => {
      node.scrollTop = node.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, generating, scrollRef]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (generating !== null) return;
    const text = draft.trim();
    if (!text) return;
    stickToBottomRef.current = true;
    onAsk(text);
    setDraft('');
  };

  const isFreshMessage = (message) => {
    const time = Date.parse(message.createdAt || '');
    return Number.isFinite(time) && time >= mountedAtRef.current - 1000;
  };

  const needsDownload = mode === 'offline' && !cached && !busyModel;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-scrim animate-scrim-in"
      onClick={onClose}
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="relative flex h-dvh w-full flex-col bg-paper shadow-drawer animate-drawer-in sm:w-[440px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex flex-none items-center gap-3 border-b border-line bg-panel px-4 py-3 pt-[max(0.75rem,var(--sa-top))] sm:pt-3">
          <span className="ui-avatar size-10">
            <Nib size={32} mood={busy ? 'think' : 'idle'} variant={activeVariant} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="chat-title" className="ui-title text-lg sm:text-title">
              Ask {activeChar.name}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-label font-semibold text-ink-mute">
              <span
                className={`inline-block size-2 flex-none rounded-full ${modeStatus.dot}`}
                aria-hidden="true"
              />
              <span className="truncate">{modeStatus.label}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSheet('settings')}
            aria-label="Chat settings"
            aria-haspopup="dialog"
            className="ui-icon-btn"
          >
            <IconSettings width={18} height={18} />
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="ui-icon-btn"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        {needsDownload && (
          <div className="flex-none border-b border-line bg-basil-tint px-4 py-2.5">
            <p className="text-sm font-semibold text-ink">
              {support.phase === 'unsupported'
                ? support.reason === 'apk-update-needed'
                  ? 'Update the Android app (APK) for offline AI.'
                  : 'Offline Tomo Model runs in the Android app (APK).'
                : 'Download the Tomo Model for offline answers.'}
            </p>
            <p className="mt-0.5 text-sm text-ink-soft text-pretty">
              {support.phase === 'unsupported'
                ? 'Switch to Online mode in Chat settings to chat with Nib.'
                : `It downloads once, then works with no internet. Until then ${activeChar.name} asks you to download it or switch to Online mode.`}
            </p>
            <button
              type="button"
              onClick={() => setSheet('settings')}
              className="ui-link mt-1"
            >
              Open chat settings
            </button>
          </div>
        )}

        <div
          ref={scrollRef}
          onScroll={(event) => {
            if (!initialScrollSettledRef.current) return;
            const node = event.currentTarget;
            stickToBottomRef.current =
              node.scrollHeight - node.scrollTop - node.clientHeight < 80;
          }}
          className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
        >
          {messages.length === 0 && !busy && (
            <div className="flex flex-col gap-4">
              <div className="ui-panel flex flex-col items-center gap-3 text-center">
                <span className="ui-avatar size-20 rounded-2xl">
                  <Nib size={64} mood="happy" variant={activeVariant} />
                </span>
                <div>
                  <p className="ui-title text-lg">
                    {profileName
                      ? `Hi, ${profileName}. I am ${activeChar.name}`
                      : `Hi, I am ${activeChar.name}`}
                  </p>
                  <p className="mx-auto mt-2 max-w-[36ch] text-sm leading-normal text-ink-soft text-pretty">
                    {mode === 'offline'
                      ? 'Your offline kitchen chef on this device. Tell me what you have, or ask me anything about cooking.'
                      : 'Your kitchen helper. Tell me what you have, or ask me anything about cooking. I adapt ideas to your country and your kitchen.'}
                  </p>
                </div>
              </div>

              <div>
                <p className="ui-label mb-2">Try a question</p>
                <div className="flex flex-col gap-1.5">
                  {starters.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => {
                        stickToBottomRef.current = true;
                        onAsk(starter);
                      }}
                      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border border-line-strong bg-paper px-3 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:border-ink"
                    >
                      <span>{starter}</span>
                      <IconArrow width={16} height={16} className="flex-none text-ink-mute" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((message, msgIndex) => {
            const prevDay = msgIndex > 0 ? dayKey(messages[msgIndex - 1]?.createdAt) : '';
            const curDay = dayKey(message.createdAt);
            const showDayDivider = Boolean(curDay && curDay !== prevDay);
            const timeLabel = formatTimeOnly(message.createdAt);

            if (message.role === 'user') {
              return (
                <div key={message.id} className="space-y-2">
                  {showDayDivider && (
                    <div className="flex items-center gap-3 py-1" role="separator">
                      <span className="h-px flex-1 bg-line" aria-hidden="true" />
                      <span className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                        {formatDayHeading(message.createdAt)}
                      </span>
                      <span className="h-px flex-1 bg-line" aria-hidden="true" />
                    </div>
                  )}
                  <div
                    className={`ui-cv-message flex flex-col items-end gap-1 ${
                      isFreshMessage(message) ? 'animate-msg-in' : ''
                    }`}
                  >
                    <p
                      className={
                        chatStyle === 'plain'
                          ? 'chat-text max-w-[88%] border-r-2 border-ink py-1.5 pl-3 pr-3 text-body leading-normal text-ink text-pretty'
                          : 'chat-text max-w-[88%] rounded-xl rounded-br-sm bg-ink px-3.5 py-2.5 text-body leading-normal text-cream text-pretty'
                      }
                    >
                      {message.text}
                    </p>
                    {timeLabel && (
                      <span className="pr-0.5 text-label font-medium tabular text-ink-mute">
                        {timeLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            const paragraphs = Array.isArray(message.paragraphs) ? message.paragraphs : [];
            const hasText = paragraphs.some((part) => part && part.trim());
            const streaming = Boolean(message.streaming);
            const shown = paragraphs;
            const messageVariant =
              message.variant ||
              (message.source === 'local' ? 'offline' : 'online');
            const messageChar = nibCharacter(messageVariant);

            return (
              <div key={message.id} className="space-y-2">
                {showDayDivider && (
                  <div className="flex items-center gap-3 py-1" role="separator">
                    <span className="h-px flex-1 bg-line" aria-hidden="true" />
                    <span className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                      {formatDayHeading(message.createdAt)}
                    </span>
                    <span className="h-px flex-1 bg-line" aria-hidden="true" />
                  </div>
                )}
                <div
                  className={`flex items-start gap-2.5 ${
                    isFreshMessage(message) ? 'animate-msg-in' : ''
                  } ${streaming ? '' : 'ui-cv-message'}`}
                >
                <span className="ui-avatar mt-0.5 size-8 rounded-md">
                  <Nib size={24} mood={streaming ? 'think' : 'idle'} variant={messageVariant} />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  {streaming && !hasText ? (
                    <ThinkingBubble
                      text={thinkingText(message.source, messageChar.name, genState)}
                    />
                  ) : (
                    <div
                      className={
                        chatStyle === 'plain'
                          ? 'chat-text border-l-2 border-line py-1.5 pl-3 text-body leading-normal text-ink'
                          : 'chat-text rounded-xl rounded-tl-sm bg-panel px-3.5 py-2.5 text-body leading-normal text-ink'
                      }
                    >
                      {shown.map((paragraph, index) => (
                        <p
                          key={index}
                          className={
                            index > 0
                              ? 'mt-2.5 whitespace-pre-line text-pretty'
                              : 'whitespace-pre-line text-pretty'
                          }
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  )}

                  {!streaming && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 pl-0.5 text-label font-semibold text-ink-mute">
                      <span>
                        {sourceLabel(message.source, messageChar)}
                        {timeLabel ? ` · ${timeLabel}` : ''}
                      </span>
                      {message.incomplete && onContinue && (
                        <button
                          type="button"
                          onClick={onContinue}
                          disabled={busy}
                          className="ui-btn-primary !min-h-8 !px-2.5 !text-xs disabled:opacity-50"
                        >
                          Continue
                        </button>
                      )}
                      {(message.retryable || message.incomplete) && onRetry && (
                        <button
                          type="button"
                          onClick={() => onRetry(message)}
                          disabled={busy}
                          className="ui-btn-secondary !min-h-8 !px-2.5 !text-xs disabled:opacity-50"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  )}

                  {!streaming && message.notice && (
                    <p
                      className="rounded-lg border border-line bg-paper px-2.5 py-2 text-sm text-ink-soft text-pretty"
                      role="status"
                    >
                      {message.notice}
                    </p>
                  )}

                  {!streaming &&
                    message.generated &&
                    message.generated.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="ui-label">Fresh recipe from {messageChar.name}</p>
                        <ul className="list-none space-y-1.5 p-0">
                          {message.generated.map((recipe) => {
                            const saved = savedIds?.has(recipe.id);
                            return (
                              <li
                                key={recipe.id}
                                className="rounded-lg border border-line bg-paper p-2.5"
                              >
                                <div className="flex items-start gap-2.5">
                                  <span
                                    className="grid size-8 flex-none place-items-center rounded-md font-display text-status font-bold uppercase leading-none text-ink-deep select-none"
                                    aria-hidden="true"
                                    style={{ background: accentOf(recipe) }}
                                  >
                                    {recipe.title.trim().charAt(0) || '?'}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block font-display text-status font-bold uppercase leading-[1.05] tracking-[0.02em] text-ink">
                                      {recipe.title}
                                    </span>
                                    <span className="mt-1 block text-label font-semibold leading-snug text-ink-mute">
                                      {recipe.time} min · Serves {recipe.serves} ·{' '}
                                      {recipe.ingredients.map((id) => nameOf(id)).join(', ')}
                                    </span>
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onSaveRecipe?.(recipe)}
                                  disabled={saved}
                                  className="ui-btn-secondary mt-2 w-full disabled:opacity-60"
                                >
                                  {saved ? (
                                    <>
                                      <IconCheck width={15} height={15} />
                                      In Recipe Book
                                    </>
                                  ) : (
                                    'Add to Recipe Book'
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                </div>
              </div>
              </div>
            );
          })}

          {busy && !messages.some((message) => message.id === generating) && (
            <div className="flex animate-msg-in items-start gap-2.5">
              <span className="ui-avatar mt-0.5 size-8 rounded-md">
                <Nib size={24} mood="think" variant={activeVariant} />
              </span>
              <ThinkingBubble
                text={genState === 'INITIALIZING' ? 'Preparing local AI…' : `${activeChar.name} is thinking`}
              />
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-none items-center gap-2 border-t border-line bg-paper px-4 pt-3 pb-[max(0.75rem,var(--sa-bottom))]"
        >
          <label htmlFor="chat-input" className="sr-only">
            Ask {activeChar.name} about cooking
          </label>
          <input
            ref={inputRef}
            id="chat-input"
            type="text"
            autoComplete="off"
            maxLength={500}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={`Ask ${activeChar.name} about cooking`}
            className="ui-input min-w-0 flex-1"
          />
          {generating !== null ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop answer"
              className="grid size-12 flex-none place-items-center rounded-lg bg-ink text-cream transition-colors hover:bg-ink-deep"
            >
              <IconStop width={16} height={16} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!draft.trim() || busy}
              aria-label="Send message"
              className="grid size-12 flex-none place-items-center rounded-lg bg-tomato text-cream transition-colors hover:bg-tomato-deep disabled:cursor-not-allowed disabled:opacity-40"
            >
              <IconSend width={18} height={18} />
            </button>
          )}
        </form>

        {sheetMounted && (
          <div
            className={`absolute inset-0 z-20 flex flex-col justify-end bg-scrim pb-[var(--sa-bottom)] ${sheetClosing ? 'scrim-out' : 'animate-scrim-in'} sm:justify-center sm:p-4`}
            onClick={() => setSheet(null)}
          >
            <section
              ref={sheetRef}
              tabIndex={-1}
              className={`flex h-[76dvh] max-h-[640px] w-full flex-col overflow-hidden rounded-t-2xl bg-paper ${sheetClosing ? 'sheet-out' : 'animate-sheet-in'} sm:h-[72dvh] sm:rounded-2xl`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="chat-sheet-title"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="flex flex-none items-center justify-between gap-3 border-b border-line px-4 py-3">
                <h3 id="chat-sheet-title" className="ui-title text-lg">
                  Chat settings
                </h3>
                <button
                  ref={sheetCloseRef}
                  type="button"
                  onClick={() => setSheet(null)}
                  aria-label="Close chat settings"
                  className="ui-icon-btn"
                >
                  <IconClose width={18} height={18} />
                </button>
              </header>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                <ChatSettings
                  prefs={prefs}
                  updatePrefs={updatePrefs}
                  online={online}
                  modelApi={modelApi}
                  onClearChat={() => {
                    onClearChat();
                    setSheet(null);
                  }}
                />
              </div>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
