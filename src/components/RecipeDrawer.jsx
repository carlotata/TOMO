import { useRef } from 'react';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import {
  addCookTimerMinute,
  formatClock,
  pauseCookTimer,
  resetCookTimer,
  resumePausedCookTimer,
  startCookTimer,
  useCookTimer,
} from '../lib/cookTimer.js';
import {
  IconCheck,
  IconClose,
  IconEdit,
  IconPause,
  IconPlay,
  IconTimer,
  IconTrash,
} from '../lib/icons.jsx';

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString();
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function RecipeDrawer({
  recipe,
  have,
  editable,
  cookedAt,
  trapFocus,
  onClose,
  onCooked,
  onToggleIngredient,
  onEdit,
  onDelete,
  nameOf,
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  useFocusTrap(panelRef, trapFocus, closeRef);
  const timer = useCookTimer();

  const accent = recipe.accent || '#ffe7da';
  const missing = recipe.ingredients.filter((id) => !have.has(id));
  const haveCount = recipe.ingredients.length - missing.length;
  const created = recipe.source === 'builtin' ? '' : formatDate(recipe.createdAt);
  const cooked = Boolean(cookedAt);
  const timerForThis = timer && timer.recipeId === recipe.id;
  const timerSeconds = timerForThis
    ? timer.remaining
    : timer?.total || recipe.time * 60;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-scrim animate-scrim-in"
      onClick={onClose}
    >
      <aside
        ref={panelRef}
        tabIndex={-1}
        className="relative flex h-dvh w-full flex-col bg-paper shadow-drawer animate-drawer-in sm:w-[560px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="h-2 flex-none" style={{ background: accent }} aria-hidden="true" />
        <div className="flex-1 overflow-y-auto overscroll-contain pb-[var(--sa-bottom)]">
          <header
            className="px-3 pb-3 pt-3 sm:px-6 sm:pb-5 sm:pt-5 max-[359px]:px-3 max-[359px]:pb-3 max-[359px]:pt-3"
            style={{
              background: `color-mix(in srgb, ${accent} 18%, #ffffff)`,
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <span
                className="grid size-12 place-items-center rounded-xl font-display text-hero-sm font-extrabold uppercase leading-none text-ink-deep select-none max-[359px]:size-10"
                aria-hidden="true"
                style={{ background: accent }}
              >
                {recipe.title.trim().charAt(0) || '?'}
              </span>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close recipe"
                className="ui-icon-btn border border-line bg-paper"
              >
                <IconClose width={18} height={18} />
              </button>
            </div>
            <h2 id="recipe-dialog-title" className="ui-title-lg mt-4 break-words">
              {recipe.title}
            </h2>
            {recipe.description && (
              <p className="ui-body mt-2.5 max-w-[52ch]">{recipe.description}</p>
            )}
          </header>

          <div             className="px-3 pb-6 sm:px-6 max-[359px]:px-3 max-[359px]:pb-5">
            <dl className="grid grid-cols-2 gap-px border-y border-line bg-line sm:grid-cols-4">
              <div className="bg-paper px-2.5 py-2.5 max-[359px]:px-2 max-[359px]:py-2">
                <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                  Time
                </dt>
                <dd className="mt-0.5 text-body font-semibold tabular text-ink">
                  {recipe.time} min
                </dd>
              </div>
              <div className="bg-paper px-2.5 py-2.5 max-[359px]:px-2 max-[359px]:py-2">
                <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                  Serves
                </dt>
                <dd className="mt-0.5 text-body font-semibold tabular text-ink">
                  {recipe.serves}
                </dd>
              </div>
              <div className="bg-paper px-2.5 py-2.5 max-[359px]:px-2 max-[359px]:py-2">
                <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                  Level
                </dt>
                <dd className="mt-0.5 text-body font-semibold text-ink">
                  {recipe.level}
                </dd>
              </div>
              <div className="bg-paper px-2.5 py-2.5 max-[359px]:px-2 max-[359px]:py-2">
                <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                  Type
                </dt>
                <dd className="mt-0.5 text-body font-semibold text-ink">
                  {recipe.category}
                </dd>
              </div>
            </dl>

            <section
              aria-labelledby="cook-timer-title"
              className="mt-5 rounded-xl border border-line-strong bg-panel p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3
                  id="cook-timer-title"
                  className="flex items-center gap-2 text-body font-bold text-ink"
                >
                  <IconTimer width={18} height={18} className="text-tomato-deep" />
                  Cooking timer
                </h3>
                <span className="text-label font-bold uppercase tracking-[0.07em] text-ink-mute">
                  {timerForThis
                    ? timer.running
                      ? 'Running'
                      : timer.done
                        ? 'Finished'
                        : 'Paused'
                    : `${recipe.time} min recipe`}
                </span>
              </div>

              {timer && !timerForThis && (
                <div className="mt-3 rounded-lg border border-line-strong bg-paper px-3 py-2.5">
                  <p className="text-sm font-semibold text-ink">
                    {timer.done
                      ? 'Another timer finished'
                      : timer.running
                        ? `Another timer is running: ${timer.title}`
                        : `Another timer is paused: ${timer.title}`}
                  </p>
                  <p className="mt-0.5 font-display text-title font-extrabold tabular leading-none text-ink">
                    {formatClock(timer.remaining)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {timer.running ? (
                      <button type="button" onClick={pauseCookTimer} className="ui-btn-secondary">
                        <IconPause width={14} height={14} />
                        Pause
                      </button>
                    ) : !timer.done ? (
                      <button
                        type="button"
                        onClick={resumePausedCookTimer}
                        className="ui-btn-secondary"
                      >
                        <IconPlay width={14} height={14} />
                        Resume
                      </button>
                    ) : null}
                    <button type="button" onClick={resetCookTimer} className="ui-btn-secondary">
                      Clear timer
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                <p
                  className={`font-display text-hero font-extrabold tabular leading-none tracking-[0.01em] ${
                    timerForThis && timer.done ? 'text-basil' : 'text-ink'
                  }`}
                  role="timer"
                  aria-live="off"
                >
                  {formatClock(timerSeconds)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {!timerForThis || timer.done ? (
                    <button
                      type="button"
                      onClick={() =>
                        startCookTimer({
                          recipeId: recipe.id,
                          title: recipe.title,
                          minutes: recipe.time,
                        })
                      }
                      className="ui-btn-primary"
                    >
                      <IconPlay width={14} height={14} />
                      {timerForThis && timer.done ? 'Start again' : `Start ${recipe.time} min`}
                    </button>
                  ) : timer.running ? (
                    <button type="button" onClick={pauseCookTimer} className="ui-btn-primary">
                      <IconPause width={14} height={14} />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={resumePausedCookTimer}
                      className="ui-btn-primary"
                    >
                      <IconPlay width={14} height={14} />
                      Resume
                    </button>
                  )}
                  {timerForThis && !timer.done && (
                    <>
                      <button
                        type="button"
                        onClick={addCookTimerMinute}
                        className="ui-btn-secondary"
                      >
                        +1 min
                      </button>
                      <button
                        type="button"
                        onClick={resetCookTimer}
                        className="ui-btn-secondary"
                      >
                        Reset
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="mt-2 text-sm text-ink-mute text-pretty" role="status">
                {timerForThis && timer.done
                  ? 'Timer finished. Check your dish.'
                  : timerForThis && timer.running
                    ? 'Keep the app open for the in-app alert. Tomo also sends a notification when it can.'
                    : 'Starts at the recipe time. Use +1 min if it needs longer.'}
              </p>
            </section>

            <h3 className="ui-title mt-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 max-[359px]:mt-4">
              Ingredients
              <span className="font-sans text-meta font-medium normal-case tracking-normal tabular text-ink-mute">
                {haveCount} of {recipe.ingredients.length} in your kitchen
              </span>
            </h3>
            <ul className="mt-2.5 list-none border-t border-line p-0">
              {recipe.ingredients.map((id) => {
                const got = have.has(id);
                return (
                  <li key={id} className="border-b border-line">
                    <button
                      type="button"
                      onClick={() => onToggleIngredient(id)}
                      aria-pressed={got}
                      aria-label={
                        got
                          ? `Remove ${nameOf(id)} from kitchen`
                          : `Add ${nameOf(id)} to kitchen`
                      }
                      className="flex min-h-12 w-full items-center gap-3 px-0.5 py-2.5 text-left"
                    >
                      <span
                        className={`grid size-6 flex-none place-items-center rounded-md border-2 text-paper transition-colors ${
                          got
                            ? 'border-basil bg-basil'
                            : 'border-tomato bg-transparent hover:border-ink'
                        }`}
                        aria-hidden="true"
                      >
                        {got && <IconCheck width={14} height={14} />}
                      </span>
                      <span className="min-w-0 flex-1 text-body font-medium text-ink">
                        {nameOf(id)}
                      </span>
                      <span
                        className={`flex-none text-label font-bold uppercase tracking-[0.08em] ${
                          got ? 'text-basil' : 'text-tomato-deep'
                        }`}
                      >
                        {got ? 'In kitchen' : 'Need'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <h3 className="ui-title mt-5 max-[359px]:mt-4">Method</h3>
            <ol className="mt-2.5 list-none border-t border-line p-0">
              {recipe.steps.map((step, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3.5 border-b border-line px-0.5 py-3.5"
                >
                  <span
                    className="w-8 flex-none font-display text-heading font-extrabold tabular leading-none text-basil"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 break-words pt-0.5 text-body leading-[1.55] text-ink-soft text-pretty">
                    {step}
                  </span>
                </li>
              ))}
            </ol>

            {editable && (
              <div className="mt-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onEdit(recipe)}
                  className="ui-btn-secondary"
                >
                  <IconEdit width={16} height={16} />
                  Edit recipe
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(recipe.id)}
                  className="ui-btn-secondary text-tomato-deep hover:border-tomato"
                >
                  <IconTrash width={16} height={16} />
                  Delete recipe
                </button>
              </div>
            )}
            {created && (
              <p className="mt-2 text-sm text-ink-mute">Created {created}</p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-panel p-4">
              <div className="min-w-0">
                <p className="text-body font-bold text-ink">
                  {cooked ? 'Nice work — meal logged.' : 'Finished cooking?'}
                </p>
                <p className="mt-0.5 text-sm text-ink-mute text-pretty">
                  {cooked
                    ? `Cooked ${formatDateTime(cookedAt)}. This meal counts toward your Meals cooked total.`
                    : 'Mark it cooked to add it to your Cooked list with the date and time.'}
                </p>
              </div>
              <button
                type="button"
                disabled={cooked}
                onClick={() => onCooked(recipe.id)}
                className="ui-btn-primary disabled:opacity-60"
              >
                {cooked ? 'Cooked' : 'I cooked this!'}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
