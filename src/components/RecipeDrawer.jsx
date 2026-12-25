import { useEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import {
  addCookTimerMinute,
  extractStepDurations,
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

// Multi-duration extraction lives in cookTimer.js (extractStepDurations).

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
  const [scaledServes, setScaledServes] = useState(recipe.serves || 2);
  const [copiedMissing, setCopiedMissing] = useState(false);

  useEffect(() => {
    setScaledServes(recipe.serves || 2);
    setCopiedMissing(false);
  }, [recipe.id, recipe.serves]);

  const accent = recipe.accent || '#ffe7da';
  const missing = recipe.ingredients.filter((id) => !have.has(id));
  const haveCount = recipe.ingredients.length - missing.length;

  const copyMissing = async () => {
    const names = missing.map((id) => nameOf(id)).filter(Boolean);
    if (!names.length) return;
    const text = `${recipe.title} — missing:\n${names.map((n) => `- ${n}`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMissing(true);
      window.setTimeout(() => setCopiedMissing(false), 2000);
    } catch {
      // Clipboard unavailable.
    }
  };
  const created = formatDate(recipe.createdAt);
  const cooked = Boolean(cookedAt);
  const stepDurations = recipe.steps.map(extractStepDurations);
  const timedQueue = [];
  stepDurations.forEach((durations, index) => {
    durations.forEach((duration, subIndex) => {
      const label =
        durations.length > 1
          ? `Step ${index + 1} (${subIndex + 1}/${durations.length}) · ${duration.label}`
          : `Step ${index + 1} · ${duration.label}`;
      timedQueue.push({
        stepIndex: index,
        subIndex,
        seconds: duration.seconds,
        label,
        shortLabel: duration.label,
      });
    });
  });
  const defaultTarget = timedQueue[0] || {
    stepIndex: -1,
    subIndex: 0,
    seconds: Math.max(1, recipe.time || 1) * 60,
    label: `Recipe · ${recipe.time} min`,
    shortLabel: `${recipe.time} min`,
  };
  const timerForThis = timer && timer.recipeId === recipe.id;
  const timerSeconds = timerForThis ? timer.remaining : defaultTarget.seconds;
  const currentQueueIndex =
    timerForThis && timer.stepIndex >= 0
      ? timedQueue.findIndex(
          (item) =>
            item.stepIndex === timer.stepIndex &&
            item.subIndex === (timer.subIndex || 0)
        )
      : -1;
  const nextTimedItem =
    currentQueueIndex >= 0 && currentQueueIndex + 1 < timedQueue.length
      ? timedQueue[currentQueueIndex + 1]
      : null;

  const startStepTimer = (stepIndex, seconds, label, subIndex = 0) =>
    startCookTimer({
      recipeId: recipe.id,
      title: recipe.title,
      seconds,
      stepLabel: label,
      stepIndex,
      subIndex,
    });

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
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <header
            className="px-4 pb-4 pt-[max(0.75rem,var(--sa-top))] sm:px-6 sm:pb-5 sm:pt-5"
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
                <dd className="mt-0.5 flex items-center gap-1.5 text-body font-semibold tabular text-ink">
                  <button
                    type="button"
                    onClick={() => setScaledServes((s) => Math.max(1, s - 1))}
                    aria-label="Decrease servings"
                    className="grid size-6 place-items-center rounded border border-line-strong text-sm hover:border-ink"
                  >
                    −
                  </button>
                  <span>{scaledServes}</span>
                  <button
                    type="button"
                    onClick={() => setScaledServes((s) => Math.min(12, s + 1))}
                    aria-label="Increase servings"
                    className="grid size-6 place-items-center rounded border border-line-strong text-sm hover:border-ink"
                  >
                    +
                  </button>
                  {scaledServes !== recipe.serves && (
                    <span className="text-label font-bold text-basil">
                      {(scaledServes / Math.max(1, recipe.serves)).toFixed(1).replace(/\.0$/, '')}×
                    </span>
                  )}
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

            <h3 className="ui-title mt-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 max-[359px]:mt-4">
              Ingredients
              <span className="font-sans text-meta font-medium normal-case tracking-normal tabular text-ink-mute">
                {haveCount} of {recipe.ingredients.length} in your kitchen
              </span>
            </h3>
            {missing.length > 0 && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-sm text-ink-mute">
                  Missing {missing.length} {missing.length === 1 ? 'item' : 'items'}
                </p>
                <button
                  type="button"
                  onClick={copyMissing}
                  className="ui-btn-secondary !min-h-9 !px-2.5 !text-sm"
                >
                  {copiedMissing ? 'Copied!' : 'Copy missing items'}
                </button>
              </div>
            )}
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
              {recipe.steps.map((step, index) => {
                const durations = stepDurations[index] || [];
                const isThisStep = timerForThis && timer.stepIndex === index && !timer.done;
                return (
                  <li
                    key={index}
                    className={`flex items-start gap-3.5 border-b border-line px-1.5 py-3.5 transition-colors ${
                      isThisStep ? 'bg-basil-tint' : ''
                    }`}
                  >
                    <span
                      className="w-8 flex-none font-display text-heading font-extrabold tabular leading-none text-basil"
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block break-words pt-0.5 text-body leading-[1.55] text-ink-soft text-pretty">
                        {step}
                      </span>
                      {durations.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {durations.map((duration, subIndex) => {
                            const isThisSub =
                              isThisStep && (timer.subIndex || 0) === subIndex;
                            const stepLabel =
                              durations.length > 1
                                ? `Step ${index + 1} (${subIndex + 1}/${durations.length}) · ${duration.label}`
                                : `Step ${index + 1} · ${duration.label}`;
                            return (
                              <button
                                key={subIndex}
                                type="button"
                                onClick={() => {
                                  if (isThisSub && timer.running) pauseCookTimer();
                                  else if (isThisSub && !timer.running) resumePausedCookTimer();
                                  else
                                    startStepTimer(
                                      index,
                                      duration.seconds,
                                      stepLabel,
                                      subIndex
                                    );
                                }}
                                className={`!min-h-9 !px-2.5 !text-sm ${
                                  isThisSub ? 'ui-btn-primary' : 'ui-btn-secondary'
                                }`}
                              >
                                {isThisSub && timer.running ? (
                                  <>
                                    <IconPause width={13} height={13} />
                                    Timing · {formatClock(timer.remaining)}
                                  </>
                                ) : isThisSub ? (
                                  <>
                                    <IconPlay width={13} height={13} />
                                    Paused · {formatClock(timer.remaining)}
                                  </>
                                ) : (
                                  <>
                                    <IconTimer width={14} height={14} />
                                    {durations.length > 1
                                      ? `Timer ${subIndex + 1} · ${duration.label}`
                                      : `Start ${duration.label} timer`}
                                  </>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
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

        <section
          aria-labelledby="cook-timer-title"
          className={`flex-none border-t-2 px-3 py-2.5 pb-[max(0.625rem,var(--sa-bottom))] sm:px-6 ${
            timerForThis && timer.done
              ? 'border-basil bg-basil-tint'
              : 'border-ink bg-panel'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p
                id="cook-timer-title"
                className="flex items-center gap-1.5 truncate text-label font-bold uppercase tracking-[0.07em] text-ink-mute"
              >
                <IconTimer width={14} height={14} className="flex-none text-tomato-deep" />
                <span className="truncate">
                  {timerForThis
                    ? timer.done
                      ? `Done · ${timer.stepLabel || 'Timer finished'}`
                      : timer.stepLabel || 'Cooking timer'
                    : defaultTarget.label}
                </span>
              </p>
              <p
                className={`mt-0.5 font-display text-heading font-extrabold tabular leading-none tracking-[0.01em] ${
                  timerForThis && timer.done ? 'text-basil' : 'text-ink'
                }`}
                role="timer"
                aria-live="off"
              >
                {formatClock(timerSeconds)}
              </p>
            </div>

            <div className="flex flex-none flex-wrap items-center justify-end gap-1.5">
              {!timerForThis ? (
                <button
                  type="button"
                  onClick={() =>
                    startStepTimer(
                      defaultTarget.stepIndex,
                      defaultTarget.seconds,
                      defaultTarget.label,
                      defaultTarget.subIndex || 0
                    )
                  }
                  className="ui-btn-primary"
                >
                  <IconPlay width={14} height={14} />
                  Start
                </button>
              ) : timer.done ? (
                <>
                  {nextTimedItem ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          startStepTimer(
                            nextTimedItem.stepIndex,
                            nextTimedItem.seconds,
                            nextTimedItem.label,
                            nextTimedItem.subIndex
                          )
                        }
                        className="ui-btn-primary"
                      >
                        <IconPlay width={14} height={14} />
                        Alarm off · Next ({nextTimedItem.shortLabel})
                      </button>
                      <button
                        type="button"
                        onClick={resetCookTimer}
                        className="ui-btn-secondary !px-2.5"
                      >
                        Stop
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={resetCookTimer} className="ui-btn-primary">
                      Stop alarm
                    </button>
                  )}
                </>
              ) : (
                <>
                  {timer.running ? (
                    <button
                      type="button"
                      onClick={pauseCookTimer}
                      aria-label="Pause timer"
                      className="ui-btn-primary !px-3"
                    >
                      <IconPause width={14} height={14} />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={resumePausedCookTimer}
                      aria-label="Resume timer"
                      className="ui-btn-primary !px-3"
                    >
                      <IconPlay width={14} height={14} />
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={addCookTimerMinute}
                    aria-label="Add one minute"
                    className="ui-btn-secondary !px-2.5"
                  >
                    +1m
                  </button>
                  <button
                    type="button"
                    onClick={resetCookTimer}
                    aria-label="Reset timer"
                    className="ui-btn-secondary !px-2.5"
                  >
                    Reset
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </aside>
    </div>
  );
}
