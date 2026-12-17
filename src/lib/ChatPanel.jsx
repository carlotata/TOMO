import { useState } from 'react';
import { INGREDIENT_MAP } from './ingredients.js';
import Nib from './Nib.jsx';
import AiSettings from './AiSettings.jsx';
import { IconClose, IconSend, IconStop } from './icons.jsx';

function ingredientName(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

function sourceLabel(source) {
  if (source === 'gemini') return 'Gemini · online';
  if (source === 'local') return 'On-device AI';
  return 'Plain recipe search';
}

function thinkingText(source) {
  if (source === 'gemini') return 'Nib is asking Gemini…';
  if (source === 'local') return 'Nib is waking the on-device model…';
  return 'Nib is searching the 40 recipes…';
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
  onClearChat,
  starters,
  closeRef,
  inputRef,
  scrollRef,
  prefs,
  onPrefsChange,
  online,
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plainId, setPlainId] = useState(null);

  const busy = thinking || generating !== null;
  const thinkingMood = busy;

  const handleSubmit = (event) => {
    event.preventDefault();
    if (generating !== null) return;
    onAsk(input);
  };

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
          <span className="grid size-10 flex-none place-items-center rounded-lg border border-line bg-cream">
            <Nib size={32} mood={thinkingMood ? 'think' : 'idle'} />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="chat-title"
              className="font-display text-title font-bold uppercase leading-none tracking-[0.015em] text-ink"
            >
              Ask Nib
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-tag font-semibold text-ink-mute">
              <span
                className="inline-block size-2 flex-none rounded-full bg-basil"
                aria-hidden="true"
              />
              Kitchen helper · works offline
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen((open) => !open)}
            aria-expanded={settingsOpen}
            aria-controls="ai-settings"
            className="grid h-10 flex-none place-items-center rounded-lg border border-ink/25 bg-paper px-2.5 text-tag font-bold uppercase tracking-[0.07em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
          >
            AI
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="grid size-10 flex-none place-items-center rounded-lg border border-ink/25 bg-paper text-ink transition-colors hover:border-ink hover:bg-ink hover:text-cream"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        <div
          ref={scrollRef}
          className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4"
          aria-live="polite"
        >
          {settingsOpen && (
            <div
              id="ai-settings"
              className="rounded-lg border border-line bg-panel p-3"
            >
              <AiSettings
                prefs={prefs}
                onPrefsChange={onPrefsChange}
                online={online}
                onClearChat={onClearChat}
              />
            </div>
          )}

          {messages.length === 0 && (
            <div className="flex flex-col items-start gap-3">
              <img
                src="/nib.png"
                alt="Nib, the Tomo kitchen sprite, beside a pantry tin"
                width="112"
                height="112"
                className="size-28 rounded-2xl border border-line bg-paper object-cover"
              />
              <div>
                <p className="font-display text-title font-bold uppercase leading-none tracking-[0.012em] text-ink">
                  Hi, I am Nib
                </p>
                <p className="mt-2 max-w-[42ch] text-sm leading-normal text-ink-soft text-pretty">
                  The Tomo kitchen helper. My recipe cards always come from the
                  40 recipes on this device. When you allow it, I can word the
                  answer with Gemini online or a small on-device model. Plain
                  answers always work offline.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {starters.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => onAsk(starter)}
                    className="rounded-md border border-line-strong bg-paper px-2.5 py-1.5 text-left text-meta font-semibold text-ink-soft transition-colors hover:border-ink hover:text-ink"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((message) => {
            if (message.role === 'user') {
              return (
                <div key={message.id} className="flex animate-msg-in justify-end">
                  <p className="max-w-[85%] rounded-xl rounded-br-sm bg-ink px-3 py-2 text-body leading-snug text-cream text-pretty">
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
                <span className="mt-0.5 grid size-8 flex-none place-items-center rounded-md border border-line bg-cream">
                  <Nib size={24} mood={streaming ? 'think' : 'idle'} />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  {streaming && !hasText ? (
                    <p
                      className="rounded-xl rounded-tl-sm border border-line bg-panel px-3 py-2 text-meta font-semibold text-ink-soft"
                      role="status"
                    >
                      {thinkingText(message.source)}
                    </p>
                  ) : (
                    <div className="rounded-xl rounded-tl-sm bg-panel px-3 py-2 text-body leading-relaxed text-ink">
                      {shown.map((paragraph, index) => (
                        <p
                          key={index}
                          className={
                            index > 0
                              ? 'mt-2 whitespace-pre-line text-pretty'
                              : 'whitespace-pre-line text-pretty'
                          }
                        >
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  )}

                  {!streaming && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-tag font-semibold text-ink-mute">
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

                  {message.suggestions && message.suggestions.length > 0 && (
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
                                <span className="block truncate font-display text-status font-bold uppercase leading-none tracking-[0.012em] text-ink">
                                  {item.recipe.title}
                                </span>
                                <span className="mt-1 block text-tag font-semibold leading-snug text-ink-mute">
                                  {ready
                                    ? `Ready now · ${item.recipe.time} min`
                                    : `Missing ${item.missing
                                        .map(ingredientName)
                                        .join(', ')}`}
                                </span>
                              </span>
                              <span className="flex-none font-display text-status font-extrabold tabular leading-none text-ink">
                                {item.haveCount}
                                <span className="text-tag font-bold text-ink-mute">
                                  /{item.total}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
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
              <span className="mt-0.5 grid size-8 flex-none place-items-center rounded-md border border-line bg-cream">
                <Nib size={24} mood="think" />
              </span>
              <p className="rounded-xl rounded-tl-sm border border-line bg-panel px-3 py-2 text-meta font-semibold text-ink-soft">
                Nib is searching the 40 recipes…
              </p>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-line bg-paper px-3 pt-2.5 pb-safe-3"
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
            className="h-11 min-w-0 flex-1 rounded-lg border border-line-strong bg-paper px-3 text-body text-ink outline-none placeholder:text-ink-place focus:border-ink focus:ring-1 focus:ring-ink"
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
      </aside>
    </div>
  );
}
