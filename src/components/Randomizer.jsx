import { useRef, useState } from 'react';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import { useClosing } from '../lib/useClosing.js';
import { IconClose, IconShuffle } from '../lib/icons.jsx';

const MAX_LIST = 600;

// Meal randomizer sheet. The cook lists what they have, then either rolls a
// random cooking style for Nib or opens one of their saved recipes (theirs or
// AI-saved) at random.
export default function Randomizer({
  open = true,
  pantryNames = [],
  country = '',
  savedRecipes = [],
  onClose,
  onSubmit,
  onRandomSaved,
  helperName = 'Nib',
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const { mounted, closing } = useClosing(open, 200);
  useFocusTrap(panelRef, mounted, closeRef);
  const [text, setText] = useState(() =>
    pantryNames.length > 0 ? pantryNames.join(', ').slice(0, MAX_LIST) : ''
  );
  if (!mounted) return null;
  const savedTotal = savedRecipes.length;

  const submit = (event) => {
    event.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSubmit(clean);
  };

  const usePantry = () => {
    if (pantryNames.length === 0) return;
    setText(pantryNames.join(', ').slice(0, MAX_LIST));
  };

  return (
    <div
      className={`fixed inset-0 z-[65] flex items-end justify-center bg-scrim pb-[var(--sa-bottom)] pt-[max(1rem,var(--sa-top))] ${closing ? 'scrim-out' : 'animate-scrim-in'} sm:items-center sm:p-6`}
      onClick={onClose}
    >
      <form
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="randomizer-title"
        onSubmit={submit}
        className={`flex max-h-full w-full max-w-[520px] flex-col overflow-hidden rounded-t-2xl bg-paper ${closing ? 'sheet-out' : 'animate-sheet-in'} sm:max-h-[88dvh] sm:rounded-2xl`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex flex-none items-center gap-3 border-b border-line bg-panel px-4 py-3 sm:px-5">
          <span className="grid size-10 flex-none place-items-center rounded-lg border border-line bg-paper text-tomato-deep">
            <IconShuffle width={18} height={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="randomizer-title" className="ui-title text-lg sm:text-title">
              Randomize dinner
            </h2>
            <p className="mt-0.5 text-label font-semibold uppercase tracking-[0.07em] text-ink-mute">
              {country ? `Style tuned for ${country}` : 'Any cooking style'}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close randomizer"
            className="ui-icon-btn"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <label htmlFor="randomizer-list" className="block text-body font-semibold text-ink">
            List everything you have
          </label>
          <p id="randomizer-help" className="mt-1 text-sm text-ink-mute text-pretty">
            Type any ingredients you have, separated by commas or new lines.
            {` ${helperName}`} rolls a random cooking style and writes one detailed recipe
            around it, ready to save.
          </p>
          <textarea
            id="randomizer-list"
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, MAX_LIST))}
            rows={4}
            maxLength={MAX_LIST}
            placeholder="chicken, rice, onion, garlic, soy sauce, vinegar…"
            aria-describedby="randomizer-help"
            className="ui-input mt-2 h-auto min-h-28 py-2.5 leading-normal"
          />

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={usePantry}
              disabled={pantryNames.length === 0}
              className="ui-link disabled:pointer-events-none disabled:opacity-40"
            >
              Use my ticked kitchen ({pantryNames.length})
            </button>
            <span className="text-meta tabular text-ink-mute">
              {text.length}/{MAX_LIST}
            </span>
          </div>

          {savedTotal > 0 && (
            <div className="mt-4 rounded-xl border border-line-strong bg-panel p-3.5">
              <p className="text-body font-semibold text-ink">Or pick from your saved recipes</p>
              <p className="mt-1 text-sm text-ink-mute text-pretty">
                Tomo picks one of your own recipes or one {helperName} wrote, at random.
                No waiting and no internet needed.
              </p>
              <button
                type="button"
                onClick={onRandomSaved}
                className="ui-btn-secondary mt-2.5 w-full"
              >
                <IconShuffle width={16} height={16} />
                Pick a saved recipe ({savedTotal})
              </button>
            </div>
          )}

          <p className="mt-3 rounded-lg border border-line bg-panel px-3 py-2.5 text-sm text-ink-soft text-pretty">
            Handy basics: salt, black pepper, vinegar, cooking oil, soy sauce,
            garlic and onion. Each roll picks a random style, such as stir-fry,
            soup, curry, traybake or rice bowl. After the roll, tap Add to
            Recipe Book on the recipe card to keep it.
          </p>
        </div>

        <div className="flex flex-none flex-col-reverse gap-2 border-t border-line px-4 py-3 pb-[max(0.75rem,var(--sa-bottom))] sm:flex-row sm:justify-end sm:px-5">
          <button type="button" onClick={onClose} className="ui-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!text.trim()}
            className="ui-btn-primary disabled:opacity-50"
          >
            <IconShuffle width={16} height={16} />
            Roll a meal with {helperName}
          </button>
        </div>
      </form>
    </div>
  );
}
