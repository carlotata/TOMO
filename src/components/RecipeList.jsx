import { useEffect, useRef, useState } from 'react';
import {
  IconArrow,
  IconBulb,
  IconCheck,
  IconClock,
  IconPlus,
  IconRefresh,
  IconShuffle,
} from '../lib/icons.jsx';

const PAGE_SIZE = 10;

const TABS = [
  { id: 'cooked', label: 'Cooked' },
  { id: 'mine', label: 'My recipes' },
  { id: 'ai', label: 'AI recipes' },
];

const SOURCE_LABEL = {
  own: 'My recipe',
  tomo: 'AI recipe',
};

function formatCooked(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function RecipeList({
  ranked,
  have,
  hasAnything,
  topReady,
  closest,
  cookedLog,
  onOpen,
  onCreate,
  onAsk,
  onRandomize,
  onGoKitchen,
  onLongPress,
  nameOf,
  ideas,
  ideasLoading,
  ideasError,
  onGetIdeas,
  onUseIdea,
}) {
  const [tab, setTab] = useState('cooked');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const mine = ranked.filter((recipe) => recipe.source !== 'tomo');
  const ai = ranked.filter((recipe) => recipe.source === 'tomo');
  const ready = ranked
    .filter((recipe) => recipe.missing.length === 0)
    .sort((a, b) => a.time - b.time || a.order - b.order);
  const cooked = ranked
    .filter((recipe) => Boolean(cookedLog[recipe.id]))
    .sort(
      (a, b) =>
        new Date(cookedLog[b.id]).getTime() - new Date(cookedLog[a.id]).getTime()
    );

  const counts = { cooked: cooked.length, mine: mine.length, ai: ai.length };
  const visible = tab === 'cooked' ? cooked : tab === 'mine' ? mine : ai;

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [tab, have, ranked.length, cookedLog]);

  const shown = visible.slice(0, visibleCount);
  const remaining = visible.length - shown.length;
  const readyNotCooked = ready.filter((recipe) => !cookedLog[recipe.id]);

  const summary =
    ranked.length === 0
      ? 'Recipes Nib writes and recipes you add are saved here on this device.'
      : tab === 'cooked'
        ? cooked.length > 0
          ? 'Finished meals, newest first, with the date and time you cooked them.'
          : 'Mark a saved recipe as cooked and it lands here with the date and time.'
        : tab === 'mine'
          ? 'Recipes you wrote yourself. Add your own or edit any of these.'
          : 'Recipes Nib wrote and you saved from chat. Ask Nib for more any time.';

  const closestNames =
    closest && closest.missing.length > 0
      ? closest.missing.slice(0, 3).map((id) => nameOf(id)).join(', ')
      : '';

  const savedTab =
    counts.mine > 0 ? 'mine' : counts.ai > 0 ? 'ai' : 'cooked';

  return (
    <>
      <IdeasRail
        ideas={ideas}
        loading={ideasLoading}
        error={ideasError}
        onGetIdeas={onGetIdeas}
        onUseIdea={onUseIdea}
      />

      <div className="mb-5 rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
        {ranked.length === 0 ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="ui-title">Let Nib roll dinner</h2>
              <p className="mt-1.5 max-w-[56ch] text-sm text-ink-soft text-pretty">
                List what you have and Nib picks a cooking style, or chat about
                any dish. Recipes Nib writes can be saved here.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onRandomize} className="ui-btn-primary flex-none">
                <IconShuffle width={16} height={16} />
                Randomize a meal
              </button>
              <button type="button" onClick={onAsk} className="ui-btn-secondary">
                Ask Nib
              </button>
            </div>
          </div>
        ) : topReady ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="ui-title break-words">Ready when you are: {topReady.title}</h2>
              <p className="mt-1.5 text-sm text-ink-soft text-pretty">
                {readyNotCooked.length > 0
                  ? `${readyNotCooked.length} saved ${readyNotCooked.length === 1 ? 'recipe is' : 'recipes are'} ready from your ${have.size} ${have.size === 1 ? 'item' : 'items'}. Open one and mark it cooked to log it.`
                  : 'Your ready saved recipes are already in your cooked list. Roll something new or pick one from below.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => onOpen(topReady.id)} className="ui-btn-primary">
                Open recipe
                <IconArrow width={16} height={16} />
              </button>
              <button type="button" onClick={onRandomize} className="ui-btn-secondary">
                Randomize
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="ui-title">
                {hasAnything ? 'Nothing is complete yet' : 'Saved recipes wait for your kitchen'}
              </h2>
              {hasAnything ? (
                <p className="mt-1.5 max-w-[58ch] text-sm text-ink-soft text-pretty">
                  Closest saved recipe: {closest?.title}. Still need {closestNames}
                  {closest && closest.missing.length > 3 ? ', and more' : ''}.
                </p>
              ) : (
                <p className="mt-1.5 max-w-[58ch] text-sm text-ink-soft text-pretty">
                  Tick what is in your kitchen. Every saved recipe is checked
                  against it, so you can see what fits.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {!hasAnything && (
                <button type="button" onClick={onGoKitchen} className="ui-btn-primary flex-none">
                  Open kitchen
                </button>
              )}
              <button type="button" onClick={onAsk} className="ui-btn-secondary flex-none">
                Ask Nib
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-x-5">
        <div className="min-w-0">
          <h2 className="ui-heading">Recipes</h2>
          <p className="mt-1.5 max-w-[54ch] text-sm text-ink-mute text-pretty">
            {summary}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onCreate} className="ui-btn-secondary flex-1 sm:flex-none">
              <IconPlus width={16} height={16} />
              Add recipe
            </button>
            <button
              type="button"
              onClick={onRandomize}
              className="ui-btn-secondary flex-1 sm:flex-none"
            >
              <IconShuffle width={16} height={16} />
              Randomize
            </button>
          </div>
          <div
            role="group"
            aria-label="Recipe lists"
            className="grid w-full grid-cols-3 gap-[3px] rounded-lg border border-line-strong bg-panel p-[3px] sm:w-auto"
          >
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTab(item.id)}
                  className="inline-flex min-h-12 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-[12px] font-semibold text-ink-soft transition-colors hover:bg-ink/5 hover:text-tomato-deep aria-pressed:bg-ink aria-pressed:text-cream sm:min-h-10 sm:px-3 sm:text-sm"
                >
                  <span className="truncate">{item.label}</span>
                  <span
                    className={`flex-none rounded-sm px-1.5 py-px text-label font-bold tabular ${
                      active ? 'bg-cream/20' : 'bg-ink/10'
                    }`}
                  >
                    {counts[item.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div id="recipe-results">
        {visible.length === 0 ? (
          <EmptyState
            tab={tab}
            hasAnything={hasAnything}
            rankedCount={ranked.length}
            closest={closest}
            closestNames={closestNames}
            onAsk={onAsk}
            onCreate={onCreate}
            onRandomize={onRandomize}
            onGoKitchen={onGoKitchen}
            onShowTab={setTab}
            savedTab={savedTab}
            savedCount={counts.mine + counts.ai}
          />
        ) : (
          <>
            <ol className="list-none border-t-2 border-ink p-0">
              {shown.map((recipe) => (
                <RecipeRow
                  key={recipe.id}
                  recipe={recipe}
                  have={have}
                  showMatch={hasAnything && tab !== 'cooked'}
                  cookedAt={cookedLog[recipe.id] || ''}
                  inCookedTab={tab === 'cooked'}
                  nameOf={nameOf}
                  onOpen={() => onOpen(recipe.id)}
                  onLongPress={onLongPress ? () => onLongPress(recipe) : undefined}
                />
              ))}
            </ol>
            {remaining > 0 && (
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                  className="ui-btn-secondary w-full sm:w-auto"
                >
                  Show {Math.min(PAGE_SIZE, remaining)} more{' '}
                  {remaining === 1 ? 'recipe' : 'recipes'} ({remaining} left)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

function IdeasRail({ ideas, loading, error, onGetIdeas, onUseIdea }) {
  const list = Array.isArray(ideas) ? ideas : [];
  return (
    <section aria-labelledby="ideas-title" className="mb-5 min-w-0 max-w-full">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id="ideas-title" className="flex items-center gap-2 font-display text-status font-bold uppercase leading-none tracking-[0.02em] text-ink">
            <IconBulb width={18} height={18} className="flex-none text-tomato-deep" />
            Today&apos;s ideas
          </h2>
          <p className="mt-1.5 max-w-[52ch] text-sm text-ink-mute text-pretty">
            Five quick meals from Nib for your kitchen and the time of day.
          </p>
        </div>
        {list.length > 0 && (
          <button
            type="button"
            onClick={onGetIdeas}
            disabled={loading}
            className="ui-link disabled:opacity-50"
          >
            {loading ? (
              <>
                <span className="ui-spinner mr-2" aria-hidden="true" />
                Thinking…
              </>
            ) : (
              <>
                <IconRefresh width={14} height={14} className="mr-1.5" />
                New ideas
              </>
            )}
          </button>
        )}
      </div>

      {error && (
        <div className="mt-3 flex flex-col gap-2 rounded-lg border border-line-strong bg-panel px-3 py-3 sm:flex-row sm:items-center sm:justify-between" role="status">
          <p className="text-sm text-ink-soft text-pretty">{error}</p>
          <button type="button" onClick={onGetIdeas} disabled={loading} className="ui-btn-secondary flex-none">
            Try again
          </button>
        </div>
      )}

      {loading && list.length === 0 ? (
        <div className="mt-3 flex gap-3 overflow-hidden" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-36 w-[72vw] max-w-[260px] flex-none animate-skeleton rounded-xl border border-line bg-panel"
            />
          ))}
        </div>
      ) : list.length === 0 && !error ? (
        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-dashed border-line-strong bg-paper px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[48ch] text-sm text-ink-soft text-pretty">
            Let Nib look at your kitchen and suggest five simple meals for
            today. Ideas use Online mode or the downloaded Tomo Model.
          </p>
          <button type="button" onClick={onGetIdeas} className="ui-btn-primary flex-none">
            <IconBulb width={16} height={16} />
            Suggest meals
          </button>
        </div>
      ) : null}

      {list.length > 0 && (
        <ul
          className="-mx-4 mt-3 flex list-none snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0"
          aria-label="Today's meal ideas"
        >
          {list.map((idea, index) => (
            <li
              key={`${idea.title}-${index}`}
              className="flex w-[74vw] min-w-[230px] max-w-[270px] flex-none snap-start flex-col rounded-xl border border-line-strong bg-paper p-3.5"
            >
              <h3 className="font-display text-title font-bold uppercase leading-[1.02] tracking-[0.02em] text-ink text-balance break-words">
                {idea.title}
              </h3>
              {idea.why && (
                <p className="mt-1.5 text-sm leading-snug text-ink-soft text-pretty">
                  {idea.why}
                </p>
              )}
              <p className="mt-2.5 text-meta font-semibold tabular text-ink-mute">
                {idea.time} min · Serves {idea.serves}
              </p>
              {idea.ingredients.length > 0 && (
                <p className="mt-1 line-clamp-2 text-meta text-ink-mute">
                  {idea.ingredients.join(', ')}
                </p>
              )}
              <button
                type="button"
                onClick={() => onUseIdea(idea)}
                className="ui-btn-secondary mt-3 w-full"
              >
                Cook this
                <IconArrow width={15} height={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EmptyState({
  tab,
  hasAnything,
  rankedCount,
  closest,
  closestNames,
  onAsk,
  onCreate,
  onRandomize,
  onGoKitchen,
  onShowTab,
  savedTab,
  savedCount,
}) {
  let title = 'No recipes yet';
  let body = '';
  if (tab === 'cooked') {
    title = rankedCount === 0 ? 'No finished meals yet' : 'No finished meals yet';
    body =
      rankedCount === 0
        ? 'Save a recipe Nib writes or add your own. Then open it, cook it, and tap I cooked this. Finished meals appear here with the date and time.'
        : 'Open a saved recipe from My recipes or AI recipes and tap I cooked this. Finished meals appear here with the date and time you cooked them.';
  } else if (tab === 'mine') {
    title = 'No recipes of your own yet';
    body =
      'Write your own recipe with ingredients from your kitchen. Ready saved recipes show a Pending badge until you mark them cooked.';
  } else {
    title = 'No AI recipes saved yet';
    body =
      'Ask Nib for a meal in chat or roll the randomizer. When Nib gives you a full recipe, tap Add to Recipe Book and it appears here.';
  }

  return (
    <div className="border-t-2 border-ink px-2.5 pb-9 pt-8">
      <h3 className="font-display text-lg font-bold uppercase tracking-[0.015em] text-ink">
        {title}
      </h3>
      <p className="mt-2 max-w-[48ch] text-sm text-ink-mute text-pretty">{body}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {tab === 'cooked' && savedCount > 0 && (
          <button type="button" onClick={() => onShowTab(savedTab)} className="ui-btn-primary">
            See saved recipes
          </button>
        )}
        {tab === 'cooked' && savedCount === 0 && (
          <>
            <button type="button" onClick={onRandomize} className="ui-btn-primary">
              <IconShuffle width={16} height={16} />
              Randomize a meal
            </button>
            <button type="button" onClick={onCreate} className="ui-btn-secondary">
              <IconPlus width={16} height={16} />
              Add recipe
            </button>
          </>
        )}
        {tab === 'mine' && (
          <>
            <button type="button" onClick={onCreate} className="ui-btn-primary">
              <IconPlus width={16} height={16} />
              Add recipe
            </button>
            {rankedCount === 0 && (
              <button type="button" onClick={onRandomize} className="ui-btn-secondary">
                <IconShuffle width={16} height={16} />
                Randomize
              </button>
            )}
          </>
        )}
        {tab === 'ai' && (
          <>
            <button type="button" onClick={onAsk} className="ui-btn-primary">
              Ask Nib
            </button>
            <button type="button" onClick={onRandomize} className="ui-btn-secondary">
              <IconShuffle width={16} height={16} />
              Randomize
            </button>
          </>
        )}
        {tab === 'mine' && !hasAnything && rankedCount > 0 && (
          <button type="button" onClick={onGoKitchen} className="ui-btn-secondary">
            Open kitchen
          </button>
        )}
      </div>
      {closest && rankedCount > 0 && tab === 'cooked' && closest.missing.length > 0 && (
        <p className="mt-3 text-meta text-ink-mute">
          Closest saved recipe: {closest.title}. Still need {closestNames}
          {closest.missing.length > 3 ? ', and more' : ''}.
        </p>
      )}
    </div>
  );
}

function RecipeRow({
  recipe,
  have,
  showMatch,
  cookedAt,
  inCookedTab,
  nameOf,
  onOpen,
  onLongPress,
}) {
  const ready = recipe.missing.length === 0;
  const missingNames = recipe.missing.map((id) => nameOf(id));
  const accent = recipe.accent || '#ffe7da';
  const sourceLabel = SOURCE_LABEL[recipe.source] || SOURCE_LABEL.own;
  const cooked = Boolean(cookedAt);
  const holdRef = useRef(null);
  const startRef = useRef(null);
  const longFiredRef = useRef(false);

  const clearHold = () => {
    if (holdRef.current) {
      window.clearTimeout(holdRef.current);
      holdRef.current = null;
    }
    startRef.current = null;
  };

  const onPointerDown = (event) => {
    if (!onLongPress) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    longFiredRef.current = false;
    startRef.current = { x: event.clientX, y: event.clientY };
    clearHold();
    startRef.current = { x: event.clientX, y: event.clientY };
    holdRef.current = window.setTimeout(() => {
      longFiredRef.current = true;
      holdRef.current = null;
      try {
        navigator.vibrate?.(15);
      } catch {
        // Vibration is optional.
      }
      onLongPress();
    }, 520);
  };

  const onPointerMove = (event) => {
    if (!startRef.current) return;
    if (
      Math.abs(event.clientX - startRef.current.x) > 10 ||
      Math.abs(event.clientY - startRef.current.y) > 10
    ) {
      clearHold();
    }
  };

  const onClick = (event) => {
    if (longFiredRef.current) {
      event.preventDefault();
      longFiredRef.current = false;
      clearHold();
      return;
    }
    clearHold();
    onOpen();
  };

  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={onClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={clearHold}
        onPointerCancel={clearHold}
        onPointerLeave={clearHold}
        onContextMenu={(event) => {
          if (onLongPress) event.preventDefault();
        }}
        className={`grid w-full grid-cols-[48px_minmax(0,1fr)_auto] items-start gap-3 px-1.5 py-4 text-left transition-colors focus-visible:outline-offset-[-2px] sm:grid-cols-[52px_minmax(0,1fr)_auto] sm:gap-4 sm:px-2.5 ${
          inCookedTab
            ? 'bg-transparent hover:bg-panel'
            : showMatch && ready
              ? 'bg-basil-tint hover:bg-basil-tint-hover'
              : 'bg-transparent hover:bg-panel'
        }`}
      >
        <span
          className="grid size-12 place-items-center rounded-lg font-display text-heading font-extrabold uppercase leading-none text-ink-deep select-none sm:size-13 sm:rounded-xl"
          style={{ background: accent }}
          aria-hidden="true"
        >
          {recipe.title.trim().charAt(0) || '?'}
        </span>

        <span className="flex min-w-0 flex-col gap-1 pt-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 break-words font-display text-lg font-bold uppercase leading-[1.08] tracking-[0.02em] text-ink text-balance sm:text-title">
              {recipe.title}
            </span>
            <span className="inline-block flex-none rounded-sm border border-line-strong bg-paper px-1.5 py-0.5 text-label font-bold uppercase tracking-[0.07em] text-ink-mute">
              {sourceLabel}
            </span>
          </span>
          {recipe.description && (
            <span className="ui-body max-w-[60ch] text-sm sm:text-body">
              {recipe.description}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-meta font-medium tabular text-ink-mute">
            <span className="inline-flex items-center gap-1">
              <IconClock width={14} height={14} />
              {recipe.time} min
            </span>
            <span>Serves {recipe.serves}</span>
            <span>{recipe.level}</span>
            <span>{recipe.category}</span>
            {cooked && !inCookedTab && (
              <span className="inline-flex items-center gap-1 font-semibold text-basil">
                <IconCheck width={12} height={12} />
                Cooked
              </span>
            )}
          </span>
          {showMatch && !ready && missingNames.length > 0 && (
            <span className="text-meta font-semibold text-tomato-deep text-pretty">
              Still need: {missingNames.join(', ')}
            </span>
          )}
          {inCookedTab && cookedAt && (
            <span className="text-meta font-semibold text-basil">
              Cooked {formatCooked(cookedAt)}
            </span>
          )}
        </span>

        {showMatch ? (
          <span className="flex min-w-16 flex-col items-end gap-1.5 pt-0.5 text-right sm:min-w-24">
            <span
              className={`inline-flex items-baseline font-display font-extrabold tabular leading-[0.85] tracking-[0.01em] ${
                ready ? 'text-basil' : 'text-ink'
              }`}
              aria-hidden="true"
            >
              <span className="text-heading sm:text-figure">{recipe.haveCount}</span>
              <span className="mx-px text-status text-ink-mute">/</span>
              <span className="text-status text-ink-mute">{recipe.total}</span>
            </span>
            <span className="inline-flex gap-[3px]" aria-hidden="true">
              {recipe.ingredients.map((id, index) => (
                <span
                  key={`${id}-${index}`}
                  className={`size-2.5 rounded-xs border-[1.5px] ${
                    have.has(id)
                      ? 'border-basil bg-basil'
                      : 'border-tally bg-transparent'
                  }`}
                />
              ))}
            </span>
            {cooked ? (
              <span className="inline-flex items-center gap-1 rounded-sm border-2 border-basil px-1.5 py-0.5 font-display text-meta font-bold uppercase leading-none tracking-[0.09em] text-basil">
                <IconCheck width={11} height={11} />
                Cooked
              </span>
            ) : ready ? (
              <span className="inline-flex items-center gap-1 rounded-sm border-2 border-ink bg-cream-soft px-1.5 py-0.5 font-display text-meta font-bold uppercase leading-none tracking-[0.09em] text-ink">
                <IconClock width={11} height={11} />
                Pending
              </span>
            ) : (
              <span className="whitespace-nowrap text-meta font-semibold text-ink-mute">
                {recipe.missing.length === 1
                  ? '1 item short'
                  : `${recipe.missing.length} items short`}
              </span>
            )}
            <span className="sr-only">
              {recipe.haveCount} of {recipe.total} ingredients in your kitchen.{' '}
              {cooked
                ? `Cooked ${formatCooked(cookedAt)}.`
                : ready
                  ? 'Ready to cook. Tap to open.'
                  : `Still need ${missingNames.join(', ')}.`}
            </span>
          </span>
        ) : (
          <span
            className="grid place-items-center self-center pt-0.5 text-ink-mute"
            aria-hidden="true"
          >
            <IconArrow width={18} height={18} />
          </span>
        )}
      </button>
    </li>
  );
}
