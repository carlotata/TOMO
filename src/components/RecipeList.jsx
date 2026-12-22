import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  formatShortDateTime,
  groupByDateBucket,
  parseTime,
} from '../lib/dateGroups.js';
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

export default memo(function RecipeList({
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
  helperName = 'Nib',
}) {
  const [tab, setTab] = useState('cooked');
  const [sortBy, setSortBy] = useState('newest');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const mine = useMemo(
    () => ranked.filter((recipe) => recipe.source !== 'tomo'),
    [ranked]
  );
  const ai = useMemo(
    () => ranked.filter((recipe) => recipe.source === 'tomo'),
    [ranked]
  );
  const ready = useMemo(
    () =>
      ranked
        .filter((recipe) => recipe.missing.length === 0)
        .sort((a, b) => a.time - b.time || a.order - b.order),
    [ranked]
  );
  const cooked = useMemo(() => {
    const timeOf = (recipe) => {
      const time = Date.parse(cookedLog[recipe.id] || '');
      return Number.isFinite(time) ? time : 0;
    };
    return ranked
      .filter((recipe) => Boolean(cookedLog[recipe.id]))
      .sort((a, b) => timeOf(b) - timeOf(a));
  }, [ranked, cookedLog]);

  const counts = { cooked: cooked.length, mine: mine.length, ai: ai.length };
  const rawVisible = tab === 'cooked' ? cooked : tab === 'mine' ? mine : ai;
  const effectiveSort =
    sortBy === 'match' && (!hasAnything || tab === 'cooked') ? 'newest' : sortBy;

  const getRecipeDate = (recipe) =>
    tab === 'cooked'
      ? cookedLog[recipe.id] || recipe.updatedAt || recipe.createdAt || ''
      : recipe.createdAt || recipe.updatedAt || '';

  const visible = useMemo(() => {
    if (effectiveSort === 'match') return rawVisible;
    const copy = [...rawVisible];
    copy.sort((a, b) => {
      const ta = parseTime(getRecipeDate(a));
      const tb = parseTime(getRecipeDate(b));
      return effectiveSort === 'oldest' ? ta - tb : tb - ta;
    });
    return copy;
  }, [rawVisible, effectiveSort, tab, cookedLog]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [tab, effectiveSort, have, ranked.length, cookedLog]);

  const shown = visible.slice(0, visibleCount);
  const groupedShown = useMemo(
    () =>
      effectiveSort === 'match'
        ? null
        : groupByDateBucket(shown, (recipe) => getRecipeDate(recipe)),
    [shown, effectiveSort, tab, cookedLog]
  );
  const remaining = visible.length - shown.length;
  const readyNotCooked = ready.filter((recipe) => !cookedLog[recipe.id]);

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
        helperName={helperName}
      />

      <div className="mb-5 rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
        {ranked.length === 0 ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="ui-title">Let {helperName} roll dinner</h2>
              <p className="mt-1.5 text-sm text-ink-soft text-pretty">
                Roll a random style or ask {helperName} for a dish.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onRandomize} className="ui-btn-primary flex-none">
                <IconShuffle width={16} height={16} />
                Randomize a meal
              </button>
              <button type="button" onClick={onAsk} className="ui-btn-secondary">
                Ask {helperName}
              </button>
            </div>
          </div>
        ) : topReady ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="ui-title break-words">Ready when you are: {topReady.title}</h2>
              <p className="mt-1.5 text-sm text-ink-soft text-pretty">
                {readyNotCooked.length > 0
                  ? `${readyNotCooked.length} saved ${readyNotCooked.length === 1 ? 'recipe is' : 'recipes are'} ready from your kitchen.`
                  : 'All ready recipes are already cooked. Roll something new.'}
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
              <p className="mt-1.5 text-sm text-ink-soft text-pretty">
                {hasAnything
                  ? `Closest: ${closest?.title}. Need ${closestNames}${closest && closest.missing.length > 3 ? ', and more' : ''}.`
                  : 'Tick your kitchen to check saved recipes against it.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!hasAnything && (
                <button type="button" onClick={onGoKitchen} className="ui-btn-primary flex-none">
                  Open kitchen
                </button>
              )}
              <button type="button" onClick={onAsk} className="ui-btn-secondary flex-none">
                Ask {helperName}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-x-5">
        <div className="min-w-0">
          <h2 className="ui-heading">Recipes</h2>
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
          <div
            role="group"
            aria-label="Sort recipes"
            className="inline-flex w-full items-center gap-1 rounded-lg border border-line bg-paper p-[3px] sm:w-auto"
          >
            {[
              { id: 'newest', label: 'Newest' },
              { id: 'oldest', label: 'Oldest' },
              ...(hasAnything && tab !== 'cooked'
                ? [{ id: 'match', label: 'Best match' }]
                : []),
            ].map((option) => {
              const active = effectiveSort === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSortBy(option.id)}
                  className="inline-flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-md px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:bg-panel hover:text-ink aria-pressed:bg-ink aria-pressed:text-cream sm:flex-none"
                >
                  {option.label}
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
            rankedCount={ranked.length}
            onShowTab={setTab}
            savedTab={savedTab}
            savedCount={counts.mine + counts.ai}
            helperName={helperName}
          />
        ) : (
          <>
            {groupedShown ? (
              <div className="space-y-5">
                {groupedShown.map((group) => (
                  <section key={group.key}>
                    <div className="flex items-baseline justify-between gap-2 border-b-2 border-ink pb-1.5">
                      <h3 className="text-label font-bold uppercase tracking-[0.08em] text-ink">
                        {group.label}
                      </h3>
                      <span className="text-label font-semibold tabular text-ink-mute">
                        {group.items.length}
                      </span>
                    </div>
                    <ol className="list-none p-0">
                      {group.items.map((recipe) => (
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
                  </section>
                ))}
              </div>
            ) : (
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
            )}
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
});

function IdeasRail({ ideas, loading, error, onGetIdeas, onUseIdea, helperName = 'Nib' }) {
  const list = Array.isArray(ideas) ? ideas : [];
  return (
    <section aria-labelledby="ideas-title" className="mb-5 min-w-0 max-w-full">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id="ideas-title" className="flex items-center gap-2 font-display text-status font-bold uppercase leading-none tracking-[0.02em] text-ink">
            <IconBulb width={18} height={18} className="flex-none text-tomato-deep" />
            Today&apos;s ideas
          </h2>
          <p className="mt-1.5 text-sm text-ink-mute text-pretty">
            Five quick meals for your kitchen.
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
              className="flex h-[196px] w-[74vw] min-w-[230px] max-w-[270px] flex-none flex-col rounded-xl border border-line-strong bg-paper p-3.5"
            >
              <div className="h-6 w-4/5 animate-skeleton rounded-sm bg-line" />
              <div className="mt-2 h-3.5 w-full animate-skeleton rounded-sm bg-line" />
              <div className="mt-1.5 h-3.5 w-2/3 animate-skeleton rounded-sm bg-line" />
              <div className="mt-3 h-3 w-28 animate-skeleton rounded-sm bg-line" />
              <div className="mt-2 h-3 w-36 max-w-full animate-skeleton rounded-sm bg-line" />
              <div className="mt-auto h-12 w-full animate-skeleton rounded-lg bg-line sm:h-11" />
            </div>
          ))}
        </div>
      ) : list.length === 0 && !error ? (
        <div className="mt-3 flex flex-col gap-3 rounded-xl border border-dashed border-line-strong bg-paper px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[48ch] text-sm text-ink-soft text-pretty">
            Five simple meals from {helperName} for your kitchen today.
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

function EmptyState({ tab, rankedCount, onShowTab, savedTab, savedCount, helperName = 'Nib' }) {
  let title = 'No recipes yet';
  let body = '';
  if (tab === 'cooked') {
    title = 'No finished meals yet';
    body =
      rankedCount === 0
        ? 'Cook a saved recipe and tap “I cooked this” to log it here.'
        : 'Open a saved recipe and tap “I cooked this” to log it here.';
  } else if (tab === 'mine') {
    title = 'No recipes of your own yet';
    body = 'Use “Add recipe” above to write one.';
  } else {
    title = 'No AI recipes saved yet';
    body = `Ask ${helperName} in chat and tap “Add to Recipe Book” to save one here.`;
  }

  return (
    <div className="border-t-2 border-ink px-2.5 pb-9 pt-8">
      <h3 className="font-display text-lg font-bold uppercase tracking-[0.015em] text-ink">
        {title}
      </h3>
      <p className="mt-2 max-w-[48ch] text-sm text-ink-mute text-pretty">{body}</p>
      {tab === 'cooked' && savedCount > 0 && (
        <button
          type="button"
          onClick={() => onShowTab(savedTab)}
          className="ui-link mt-3"
        >
          See saved recipes
          <IconArrow width={14} height={14} className="ml-1.5" />
        </button>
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

  useEffect(() => clearHold, []);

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
    <li className="ui-cv-row border-b border-line">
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
        style={{ WebkitTouchCallout: 'none' }}
        className={`grid w-full select-none grid-cols-[48px_minmax(0,1fr)_auto] items-start gap-3 px-1.5 py-4 text-left transition-colors focus-visible:outline-offset-[-2px] sm:grid-cols-[52px_minmax(0,1fr)_auto] sm:gap-4 sm:px-2.5 ${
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
              Cooked {formatShortDateTime(cookedAt) || formatCooked(cookedAt)}
            </span>
          )}
          {!inCookedTab && (recipe.createdAt || recipe.updatedAt) && (
            <span className="text-label font-medium text-ink-mute">
              Added {formatShortDateTime(recipe.createdAt || recipe.updatedAt)}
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
