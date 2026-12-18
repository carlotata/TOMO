import { useEffect, useRef, useState } from 'react';
import { INGREDIENT_MAP } from './ingredients.js';
import { getDownloadState, subscribeModelState } from './localModel.js';
import Nib from './Nib.jsx';
import AiSettings from './AiSettings.jsx';
import {
  IconArrow,
  IconClose,
  IconMenu,
  IconPlus,
  IconSend,
  IconSettings,
  IconStop,
  IconUser,
} from './icons.jsx';

function ingredientName(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

function sourceLabel(source) {
  if (source === 'gemini') return 'Tomo Cloud · online';
  if (source === 'local') return 'Tomo Model · on this device';
  return 'Tomo recipes · offline';
}

function thinkingText(source) {
  if (source === 'gemini') return 'Nib is asking the Tomo model…';
  if (source === 'local') return 'Nib is waking the Tomo model…';
  return 'Nib is searching the Tomo recipes…';
}

export default function ChatPanel({
  messages,
  thinking,
  generating,
  input,
  setInput,
  onAsk,
  onStop,
  onClose,
  onOpenRecipe,
  onSaveRecipe,
  onClearChat,
  starters,
  closeRef,
  inputRef,
  scrollRef,
  prefs,
  onPrefsChange,
  online,
  isNative,
  authUser,
  guestMode,
}) {
  const accountLabel = authUser
    ? 'Signed in · chat memory on'
    : guestMode
      ? 'Guest · no cross-device memory'
      : 'Signed out · no memory';
  const [sheet, setSheet] = useState(null);
  const [plainId, setPlainId] = useState(null);
  const [dlState, setDlState] = useState(() => getDownloadState());
  const sheetCloseRef = useRef(null);

  useEffect(() => subscribeModelState(setDlState), []);

  const busy = thinking || generating !== null;
  const thinkingMood = busy;
  const chatStyle = prefs?.chatStyle || 'bubble';
  const profileName = prefs?.profileName || '';
  const chatEngine = prefs?.chatEngine || (isNative ? 'local' : 'online');
  const dlPct = Math.round(Math.min(1, Math.max(0, dlState.progress || 0)) * 100);
  const modeStatus =
    dlState.phase === 'downloading'
      ? { label: `Downloading Tomo Model · ${dlPct}%`, dot: 'bg-basil animate-pulse' }
      : !isNative && chatEngine === 'online' && online && !prefs?.forceOffline
        ? { label: 'Tomo Cloud · online', dot: 'bg-basil' }
        : prefs?.aiEnabled
          ? { label: 'Tomo Model · on-device', dot: 'bg-basil' }
          : { label: 'Tomo recipes · offline', dot: 'bg-tally' };

  useEffect(() => {
    if (!sheet) return undefined;
    sheetCloseRef.current?.focus();
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopImmediatePropagation();
      setSheet(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [sheet]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (generating !== null) return;
    onAsk(input);
  };

  const updatePref = (key, value) => {
    onPrefsChange({ ...prefs, [key]: value });
  };

  const openMenu = () => setSheet('menu');
  const closeSheet = () => setSheet(null);

  const needsModel = Boolean(isNative) && !(prefs?.aiEnabled === true);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-scrim animate-scrim-in"
      onClick={onClose}
    >
      <aside
        className="relative flex h-full w-full flex-col bg-paper shadow-drawer animate-drawer-in sm:w-[430px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-line bg-panel px-4 py-3">
          <span className="ui-avatar size-10">
            <Nib size={32} mood={thinkingMood ? 'think' : 'idle'} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="chat-title" className="ui-title text-lg sm:text-title">
              Ask Nib
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-label font-semibold text-ink-mute">
              <span
                className={`inline-block size-2 flex-none rounded-full ${modeStatus.dot}`}
                aria-hidden="true"
              />
              {modeStatus.label}
            </p>
            <p className="mt-0.5 text-label font-semibold text-ink-mute">
              {accountLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={openMenu}
            aria-label="Chat settings menu"
            aria-haspopup="dialog"
            className="ui-icon-btn"
          >
            <IconMenu width={18} height={18} />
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

        {needsModel && (
          <div className="border-b border-line bg-basil-tint px-4 py-2.5">
            <p className="text-sm font-semibold text-ink">
              Offline chat needs the Tomo Model.
            </p>
            <p className="mt-0.5 text-sm text-ink-soft text-pretty">
              Download it once (about 210 MB). It then works with no internet.
            </p>
            <button
              type="button"
              onClick={openMenu}
              className="ui-link mt-1"
            >
              Open settings to download
            </button>
          </div>
        )}

        <div
          ref={scrollRef}
          className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
          aria-live="polite"
        >
          {messages.length === 0 && !thinking && (
            <div className="flex flex-col gap-4">
              <div className="ui-panel flex flex-col items-center gap-3 text-center">
                <span className="ui-avatar size-20 rounded-2xl">
                  <img
                    src="/nib.png"
                    alt="Nib, the Tomo kitchen sprite"
                    width="112"
                    height="112"
                    className="size-16 object-contain"
                  />
                </span>
                <div>
                  <p className="ui-title text-lg sm:text-title">
                    {profileName ? `Hi, ${profileName}. I am Nib` : 'Hi, I am Nib'}
                  </p>
                  <p className="mx-auto mt-2 max-w-[34ch] text-sm leading-normal text-ink-soft text-pretty">
                    Your kitchen helper. Answers come from the Tomo recipes on
                    this device. You can also use Tomo Cloud or a small Tomo
                    Model for the wording.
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
                      onClick={() => onAsk(starter)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg border border-line-strong bg-paper px-3 py-2.5 text-left text-sm font-semibold text-ink transition-colors hover:border-ink"
                    >
                      <span>{starter}</span>
                      <IconArrow
                        width={16}
                        height={16}
                        className="flex-none text-ink-mute"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((message) => {
            if (message.role === 'user') {
              return (
                <div key={message.id} className="flex animate-msg-in justify-end">
                  <p
                    className={
                      chatStyle === 'plain'
                        ? 'max-w-[85%] border-r-2 border-ink pr-3 py-1.5 text-body leading-normal text-ink text-pretty'
                        : 'max-w-[85%] rounded-xl rounded-br-sm bg-ink px-3.5 py-2.5 text-body leading-normal text-cream text-pretty'
                    }
                  >
                    {message.text}
                  </p>
                </div>
              );
            }

            const paragraphs = message.paragraphs || [];
            const hasText = paragraphs.some((part) => part && part.trim());
            const streaming = !!message.streaming;
            const canShowPlain =
              message.source !== 'rag' &&
              Array.isArray(message.plain) &&
              message.plain.length > 0;
            const showPlain = canShowPlain && plainId === message.id;
            const shown = showPlain ? message.plain : paragraphs;

            return (
              <div
                key={message.id}
                className="flex animate-msg-in items-start gap-2.5"
              >
                <span className="ui-avatar mt-0.5 size-8 rounded-md">
                  <Nib size={24} mood={streaming ? 'think' : 'idle'} />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  {streaming && !hasText ? (
                    <p
                      className="rounded-xl rounded-tl-sm border border-line bg-panel px-3.5 py-2.5 text-sm font-semibold text-ink-soft"
                      role="status"
                    >
                      {thinkingText(message.source)}
                    </p>
                  ) : (
                    <div
                      className={
                        chatStyle === 'plain'
                          ? 'border-l-2 border-line pl-3 py-1.5 text-body leading-normal text-ink'
                          : 'rounded-xl rounded-tl-sm bg-panel px-3.5 py-2.5 text-body leading-normal text-ink'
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
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-0.5 text-label font-semibold text-ink-mute">
                      <span>{sourceLabel(message.source)}</span>
                      {canShowPlain && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPlainId(showPlain ? null : message.id)
                            }
                            aria-expanded={showPlain}
                            className="text-tomato-deep underline underline-offset-[3px] transition-colors hover:text-ink"
                          >
                            {showPlain ? 'Hide plain answer' : 'Plain answer'}
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {!streaming && !busy && message.generated && message.generated.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="ui-label">Fresh recipe from Nib</p>
                      <ul className="list-none space-y-1.5 p-0">
                        {message.generated.map((recipe) => (
                          <li key={recipe.id} className="rounded-lg border border-line bg-paper p-2.5">
                            <div className="flex items-start gap-2.5">
                              <span
                                className="grid size-8 flex-none place-items-center rounded-md font-display text-status font-bold uppercase leading-none text-ink-deep select-none"
                                aria-hidden="true"
                                style={{ background: recipe.accent }}
                              >
                                {recipe.title.trim().charAt(0)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block font-display text-status font-bold uppercase leading-[1.05] tracking-[0.02em] text-ink">
                                  {recipe.title}
                                </span>
                                <span className="mt-1 block text-label font-semibold leading-snug text-ink-mute">
                                  {recipe.ingredients.map((id) => INGREDIENT_MAP[id]?.name || id).join(', ')}
                                </span>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onSaveRecipe?.(recipe)}
                              className="ui-btn-secondary mt-2 w-full"
                            >
                              Add to Recipe Book
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!streaming && !busy && message.suggestions && message.suggestions.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="ui-label">Recipes from your kitchen</p>
                      <ul className="list-none space-y-1.5 p-0">
                        {message.suggestions.map((item) => {
                          const ready = item.missing.length === 0;
                          return (
                            <li key={item.recipe.id}>
                              <button
                                type="button"
                                onClick={() => onOpenRecipe(item.recipe.id)}
                                className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-paper px-2.5 py-2 text-left transition-colors hover:border-ink"
                              >
                                <span
                                  className="grid size-8 flex-none place-items-center rounded-md font-display text-status font-bold uppercase leading-none text-ink-deep select-none"
                                  aria-hidden="true"
                                  style={{ background: item.recipe.accent }}
                                >
                                  {item.recipe.title.trim().charAt(0)}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-display text-status font-bold uppercase leading-[1.05] tracking-[0.02em] text-ink">
                                    {item.recipe.title}
                                  </span>
                                  <span className="mt-1 block text-label font-semibold leading-snug text-ink-mute">
                                    {ready
                                      ? `Ready now · ${item.recipe.time} min`
                                      : `Missing ${item.missing
                                          .map(ingredientName)
                                          .join(', ')}`}
                                  </span>
                                </span>
                                <span className="flex-none font-display text-status font-extrabold tabular leading-none text-ink">
                                  {item.haveCount}
                                  <span className="text-label font-bold text-ink-mute">
                                    /{item.total}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {thinking && (
            <div
              className="flex animate-msg-in items-start gap-2.5"
              role="status"
            >
              <span className="ui-avatar mt-0.5 size-8 rounded-md">
                <Nib size={24} mood="think" />
              </span>
              <p className="rounded-xl rounded-tl-sm border border-line bg-panel px-3.5 py-2.5 text-sm font-semibold text-ink-soft">
                Nib is searching the Tomo recipes…
              </p>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-line bg-paper px-4 pt-3 pb-safe-3"
        >
          <label htmlFor="chat-input" className="sr-only">
            Ask Nib about recipes
          </label>
          <input
            ref={inputRef}
            id="chat-input"
            type="text"
            autoComplete="off"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about recipes or ingredients"
            className="ui-input min-w-0 flex-1"
          />
          {generating !== null ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop answer"
              className="grid size-11 flex-none place-items-center rounded-lg bg-ink text-cream transition-colors hover:bg-ink-deep"
            >
              <IconStop width={16} height={16} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
              className="grid size-11 flex-none place-items-center rounded-lg bg-tomato text-cream transition-colors hover:bg-tomato-deep disabled:cursor-not-allowed disabled:opacity-40"
            >
              <IconSend width={18} height={18} />
            </button>
          )}
        </form>

        {sheet && (
          <div
            className="absolute inset-0 z-20 flex flex-col justify-end bg-scrim animate-scrim-in sm:justify-center sm:p-4"
            onClick={() => setSheet(null)}
          >
            <section
              className="flex max-h-[86%] w-full flex-col overflow-hidden rounded-t-2xl bg-paper animate-msg-in sm:rounded-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="chat-sheet-title"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
                <h3 id="chat-sheet-title" className="ui-title text-lg">
                  {sheet === 'menu' && 'Chat settings'}
                  {sheet === 'style' && 'Chat style'}
                  {sheet === 'settings' && 'AI settings'}
                </h3>
                <button
                  ref={sheetCloseRef}
                  type="button"
                  onClick={() => setSheet(null)}
                  aria-label="Close settings"
                  className="ui-icon-btn"
                >
                  <IconClose width={18} height={18} />
                </button>
              </header>

              <div className="overflow-y-auto overscroll-contain px-4 py-4">
                {sheet === 'menu' && (
                  <div className="space-y-2">
                    <MenuButton
                      label="Chat style"
                      description="Bubbles or plain text."
                      onClick={() => setSheet('style')}
                    />
                    <MenuButton
                      label="AI settings"
                      description="Choose Tomo Cloud online or on-device Tomo Model."
                      onClick={() => setSheet('settings')}
                    />
                    <div className="border-t border-line pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          onClearChat();
                          setSheet(null);
                        }}
                        className="ui-link"
                      >
                        Clear chat history
                      </button>
                    </div>
                  </div>
                )}

                {sheet === 'style' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSheet('menu')}
                      className="ui-link"
                    >
                      Back
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updatePref('chatStyle', 'bubble')}
                        className={
                          chatStyle === 'bubble'
                            ? 'ui-btn-primary'
                            : 'ui-btn-secondary'
                        }
                      >
                        Bubbles
                      </button>
                      <button
                        type="button"
                        onClick={() => updatePref('chatStyle', 'plain')}
                        className={
                          chatStyle === 'plain'
                            ? 'ui-btn-primary'
                            : 'ui-btn-secondary'
                        }
                      >
                        Plain
                      </button>
                    </div>
                    <p className="text-sm text-ink-mute text-pretty">
                      Plain removes the coloured bubbles and shows text with a
                      simple line.
                    </p>
                  </div>
                )}

                {sheet === 'settings' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSheet('menu')}
                      className="ui-link"
                    >
                      Back
                    </button>
                    <AiSettings
                      prefs={prefs}
                      onPrefsChange={onPrefsChange}
                      online={online}
                      isNative={isNative}
                      onClearChat={() => {
                        onClearChat();
                        setSheet(null);
                      }}
                    />
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}

function MenuButton({ label, description, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-lg border border-line-strong bg-paper px-3 py-3 text-left transition-colors hover:border-ink"
    >
      <span className="min-w-0">
        <span className="block text-body font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block text-sm text-ink-mute text-pretty">
          {description}
        </span>
      </span>
      <IconArrow width={16} height={16} className="flex-none text-ink-mute" />
    </button>
  );
}
