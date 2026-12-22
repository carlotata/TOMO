import { memo, useEffect, useMemo, useState } from 'react';
import { GROUPS, INGREDIENT_MAP, countryStaplesFor, ingredientImage } from '../lib/ingredients.js';
import { groupByDateBucket, parseTime } from '../lib/dateGroups.js';
import SelectMenu from './SelectMenu.jsx';
import {
  IconChevron,
  IconClose,
  IconPlus,
  IconSearch,
  IconShuffle,
} from '../lib/icons.jsx';

const MAX_CUSTOM = 80;
const MAX_NAME = 40;

function IngredientImage({ id, name, className = 'size-14' }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span
        className={`grid flex-none place-items-center rounded-lg bg-panel font-display text-status font-extrabold uppercase text-ink-deep ${className}`}
        aria-hidden="true"
      >
        {name.trim().charAt(0) || '?'}
      </span>
    );
  }
  return (
    <img
      src={ingredientImage(id)}
      alt=""
      draggable="false"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`flex-none select-none object-contain ${className}`}
    />
  );
}

export default memo(function KitchenPanel({
  have,
  customItems,
  addedAt = {},
  kitchenStyle = 'accordion',
  country = '',
  helperName = 'Nib',
  onToggle,
  onAddCustom,
  onRemoveCustom,
  onClearAll,
  onPickStaples,
  onAsk,
  onRandomize,
}) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [groupOpen, setGroupOpen] = useState({});
  const [mineSort, setMineSort] = useState('grouped');
  // Start on the cook's own items. An empty kitchen starts on the full list so
  // there is always something to pick.
  const [view, setView] = useState(() => (have.size > 0 ? 'mine' : 'all'));

  const hasAnything = have.size > 0;
  const imageMode = kitchenStyle === 'images';
  const q = query.trim();
  const qLower = q.toLowerCase();

  const localStaples = useMemo(() => countryStaplesFor(country), [country]);

  useEffect(() => {
    if (categoryFilter === 'custom' && customItems.length === 0) {
      setCategoryFilter('all');
    } else if (categoryFilter === 'local' && localStaples.length === 0) {
      setCategoryFilter('all');
    }
  }, [categoryFilter, customItems.length, localStaples.length]);

  useEffect(() => {
    if (!hasAnything && view === 'mine') setView('all');
  }, [hasAnything, view]);

  const baseGroups = useMemo(() => {
    const list = [];
    if (customItems.length > 0) {
      list.push({ id: 'custom', label: 'My items', items: customItems });
    }
    if (localStaples.length > 0) {
      list.push({
        id: 'local',
        label: `Local staples · ${country}`,
        isLocal: true,
        items: localStaples,
      });
    }
    return [...list, ...GROUPS];
  }, [customItems, localStaples, country]);

  // "My kitchen" shows only the ticked items, still under their groups. A
  // search always looks at the full list, so the cook can find and add more.
  const mineView = view === 'mine' && q.length === 0;

  const groups = useMemo(() => {
    const filtered = baseGroups
      .filter(
        (group) =>
          q.length > 0 || categoryFilter === 'all' || group.id === categoryFilter
      )
      .map((group) => ({
        ...group,
        pickedCount: group.items.filter((item) => have.has(item.id)).length,
        items: group.items.filter(
          (item) =>
            (!mineView || have.has(item.id)) &&
            (!qLower ||
              item.name.toLowerCase().includes(qLower) ||
              item.id.includes(qLower))
        ),
      }))
      .filter((group) => group.items.length > 0);

    if (mineView && mineSort !== 'grouped') {
      const customIds = new Set(customItems.map((c) => c.id));
      const seen = new Set();
      const flat = [];
      for (const group of filtered) {
        for (const item of group.items) {
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          flat.push({ ...item, isCustom: customIds.has(item.id) });
        }
      }
      flat.sort((a, b) => {
        const ta = parseTime(addedAt[a.id]);
        const tb = parseTime(addedAt[b.id]);
        return mineSort === 'oldest' ? ta - tb : tb - ta;
      });
      return groupByDateBucket(flat, (item) => addedAt[item.id] || '').map((bucket) => ({
        id: `date-${bucket.key}`,
        label: bucket.label,
        pickedCount: bucket.items.length,
        items: bucket.items,
      }));
    }

    return filtered;
  }, [baseGroups, q.length, qLower, categoryFilter, have, mineView, mineSort, addedAt, customItems]);

  const exactMatch =
    qLower.length > 0 &&
    (Boolean(INGREDIENT_MAP[qLower]) ||
      Object.values(INGREDIENT_MAP).some(
        (item) => item.name.toLowerCase() === qLower
      ) ||
      customItems.some(
        (item) => item.id === qLower || item.name.toLowerCase() === qLower
      ));
  const canAddCustom = q.length > 0 && !exactMatch && customItems.length < MAX_CUSTOM;

  const submitCustom = (event) => {
    event.preventDefault();
    if (!canAddCustom) return;
    onAddCustom(q);
    setQuery('');
  };

  const addCustom = () => {
    if (!canAddCustom) return;
    onAddCustom(q);
    setQuery('');
  };

  const isOpen = (group, index) => {
    if (q.length > 0) return true;
    if (groupOpen[group.id] !== undefined) return groupOpen[group.id];
    if (mineView || categoryFilter !== 'all') return true;
    if (!hasAnything) return index === 0;
    return group.pickedCount > 0;
  };

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="ui-heading">Your kitchen</h2>
        {hasAnything && (
          <button type="button" onClick={onClearAll} className="ui-link whitespace-nowrap">
            Clear all
          </button>
        )}
      </div>

      <p className="mt-1.5 text-sm text-ink-mute text-pretty">
        {!hasAnything
          ? `Pick what you have at home. Only your picks go to ${helperName}.`
          : mineView
            ? `Untick an item to take it out. ${helperName} only sees what you ticked.`
            : `Tick what you have. ${helperName} only sees what you ticked.`}
      </p>

      {hasAnything && (
        <div
          role="group"
          aria-label="Kitchen view"
          className="mt-3 grid grid-cols-2 gap-[3px] rounded-lg border border-line-strong bg-panel p-[3px]"
        >
          {[
            { id: 'mine', label: 'My kitchen' },
            { id: 'all', label: 'All ingredients' },
          ].map((item) => {
            // A search always looks at the full list, so it shows as the
            // active view until the cook clears it.
            const active = q.length > 0 ? item.id === 'all' : view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setView(item.id);
                  if (q.length > 0) setQuery('');
                }}
                className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-md px-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-ink/5 hover:text-tomato-deep active:scale-[0.98] aria-pressed:bg-ink aria-pressed:text-cream sm:min-h-10"
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {mineView && (
        <div
          role="group"
          aria-label="Sort my kitchen"
          className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-line bg-paper p-[3px]"
        >
          {[
            { id: 'grouped', label: 'Groups' },
            { id: 'newest', label: 'Newest' },
            { id: 'oldest', label: 'Oldest' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={mineSort === option.id}
              onClick={() => setMineSort(option.id)}
              className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-md px-2 text-xs font-semibold text-ink-soft transition-colors hover:bg-panel hover:text-ink aria-pressed:bg-ink aria-pressed:text-cream"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={submitCustom} role="search" className="mt-3">
        <label
          htmlFor="kitchen-search"
          className="flex h-12 items-center gap-2 rounded-lg border border-line-strong bg-paper px-3 text-ink-mute focus-within:border-ink focus-within:ring-1 focus-within:ring-ink sm:h-11"
        >
          <IconSearch className="flex-none" />
          <span className="sr-only">Find or add an ingredient</span>
          <input
            id="kitchen-search"
            type="search"
            value={query}
            maxLength={MAX_NAME}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find or add an ingredient"
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent p-0 text-body text-ink outline-none placeholder:text-ink-place"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="grid size-9 flex-none place-items-center rounded-md text-ink-mute hover:text-ink"
            >
              <IconClose width={14} height={14} />
            </button>
          )}
        </label>
      </form>

      {canAddCustom && (
        <button
          type="button"
          onClick={addCustom}
          className="mt-2.5 flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-dashed border-ink bg-panel px-3 py-2 text-left text-sm font-semibold text-ink transition-colors hover:bg-paper"
        >
          <span className="flex min-w-0 items-center gap-2">
            <IconPlus width={16} height={16} className="flex-none" />
            <span className="truncate">Add “{q}” to my kitchen</span>
          </span>
          <span className="text-label uppercase tracking-[0.06em] text-ink-mute">
            Custom
          </span>
        </button>
      )}
      {q.length > 0 && !exactMatch && customItems.length >= MAX_CUSTOM && (
        <p className="mt-2 text-sm text-ink-mute text-pretty" role="status">
          My items is full ({MAX_CUSTOM}). Remove one to add another.
        </p>
      )}

      <SelectMenu
        id="kitchen-group"
        label="Ingredient group"
        className="mt-3"
        value={categoryFilter}
        onChange={setCategoryFilter}
        options={[
          { value: 'all', label: 'All groups' },
          ...GROUPS.map((group) => ({ value: group.id, label: group.label })),
          ...(customItems.length > 0 ? [{ value: 'custom', label: 'My items' }] : []),
        ]}
      />

      {!hasAnything && (
        <button
          type="button"
          onClick={onPickStaples}
          className="ui-btn-secondary mt-3 w-full"
        >
          Add everyday basics
        </button>
      )}

      {groups.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-line-strong bg-paper px-3 py-4">
          {q.length > 0 ? (
            <>
              <p className="text-sm font-semibold text-ink">No ingredient matches “{q}”.</p>
              <p className="mt-1 text-sm text-ink-mute text-pretty">
                {customItems.length >= MAX_CUSTOM
                  ? 'My items is full. Remove one to add another.'
                  : 'Add it as a custom item with the button above.'}
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-mute text-pretty">
              Nothing ticked in this group yet. Open All ingredients to add
              something.
            </p>
          )}
        </div>
      ) : imageMode ? (
        <div className="mt-3">
          {groups.map((group, index) => {
            const defaultOpen =
              mineView ||
              categoryFilter !== 'all' ||
              group.isLocal ||
              group.id === 'custom' ||
              index === 0;
            const open = q.length > 0 ? true : (groupOpen[group.id] ?? defaultOpen);
            return (
            <section key={group.id} className="border-t border-line py-2">
              <button
                type="button"
                aria-expanded={open}
                onClick={() =>
                  setGroupOpen((prev) => ({ ...prev, [group.id]: !open }))
                }
                className="flex min-h-12 w-full items-center justify-between gap-2 text-left"
              >
                <span className="flex min-w-0 items-center gap-2 text-label font-bold uppercase tracking-[0.08em] text-ink-soft">
                  <span className="truncate">{group.label}</span>
                  {group.isLocal && (
                    <span className="flex-none rounded bg-basil-tint px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.07em] text-basil-deep">
                      Home
                    </span>
                  )}
                </span>
                <span className="flex flex-none items-center gap-2 whitespace-nowrap text-label font-semibold tabular text-ink-mute">
                  {!mineView &&
                    group.pickedCount > 0 &&
                    group.items.length > group.pickedCount && (
                      <span className="whitespace-nowrap text-basil">{group.pickedCount} in kitchen</span>
                    )}
                  <span>{group.items.length}</span>
                  <IconChevron
                    width={16}
                    height={16}
                    className={`flex-none text-ink-mute transition-transform duration-200 ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
              {open && (
              <div className="mt-2 pb-1 grid grid-cols-3 gap-2">
                {group.items.map((item) => {
                  const picked = have.has(item.id);
                  const custom = group.id === 'custom' || Boolean(item.isCustom);
                  return (
                    <div key={item.id} className="relative h-[104px]">
                      <button
                        type="button"
                        aria-pressed={picked}
                        onClick={() => onToggle(item.id)}
                        className={`flex h-full w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-lg border px-1.5 py-2 text-center transition-colors active:scale-[0.98] ${
                          picked
                            ? 'border-basil bg-basil-tint shadow-[inset_0_0_0_1px_var(--color-basil)] hover:bg-basil-tint-hover'
                            : 'border-line-strong bg-paper hover:border-ink'
                        }`}
                      >
                        {custom ? (
                          <span
                            className="grid size-12 flex-none place-items-center rounded-lg bg-panel font-display text-title font-extrabold uppercase leading-none text-ink-deep"
                            aria-hidden="true"
                          >
                            {item.name.trim().charAt(0) || '?'}
                          </span>
                        ) : (
                          <IngredientImage id={item.id} name={item.name} className="size-12" />
                        )}
                        <span
                          className={`line-clamp-2 w-full break-words text-[12px] leading-tight ${
                            picked ? 'font-bold text-ink' : 'font-semibold text-ink-soft'
                          }`}
                        >
                          {item.name}
                        </span>
                      </button>
                      {custom && (
                        <button
                          type="button"
                          onClick={() => onRemoveCustom(item.id)}
                          aria-label={`Remove ${item.name} from My items`}
                          className="absolute right-0 top-0 grid size-8 place-items-center rounded-bl-lg rounded-tr-lg text-ink-mute hover:bg-panel hover:text-tomato-deep"
                        >
                          <IconClose width={12} height={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              )}
            </section>
            );
          })}
        </div>
      ) : (
        <div className="mt-3">
          {groups.map((group, index) => {
            const open = isOpen(group, index);
            return (
              <section key={group.id} className="border-t border-line">
                {mineView ? (
                  <div className="flex min-h-12 w-full items-center justify-between gap-2 py-2">
                    <h3 className="text-label font-bold uppercase tracking-[0.08em] text-ink-soft">
                      {group.label}
                    </h3>
                    <span className="text-label font-semibold tabular text-ink-mute">
                      {group.items.length}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setGroupOpen(() => {
                        const next = {};
                        for (const item of groups) next[item.id] = false;
                        next[group.id] = !open;
                        return next;
                      })
                    }
                    aria-expanded={open}
                    aria-controls={`kitchen-group-${group.id}`}
                    className="flex min-h-12 w-full items-center justify-between gap-2 py-2 text-left"
                  >
                    <span className="text-label font-bold uppercase tracking-[0.08em] text-ink-soft">
                      {group.label}
                    </span>
                    <span className="flex items-center gap-2 text-label font-semibold tabular text-ink-mute">
                      {group.pickedCount > 0 &&
                        group.items.length > group.pickedCount && (
                          <span className="text-basil">{group.pickedCount} picked</span>
                        )}
                      <span>{group.items.length}</span>
                      <IconChevron
                        width={16}
                        height={16}
                        className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>
                )}

                {open && (
                  <div id={`kitchen-group-${group.id}`} className="flex flex-wrap gap-2 pb-3">
                    {group.items.map((item) => {
                      const picked = have.has(item.id);
                      if (group.id === 'custom' || item.isCustom) {
                        return (
                          <span
                            key={item.id}
                            className={`inline-flex min-h-12 items-center rounded-md border sm:min-h-10 ${
                              picked
                                ? 'border-basil bg-basil-tint text-ink'
                                : 'border-line-strong bg-paper text-ink'
                            }`}
                          >
                            <button
                              type="button"
                              aria-pressed={picked}
                              onClick={() => onToggle(item.id)}
                              className="inline-flex min-h-12 items-center px-3 py-2 text-sm font-medium leading-tight sm:min-h-10 sm:px-2.5"
                            >
                              {item.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveCustom(item.id)}
                              aria-label={`Remove ${item.name} from My items`}
                              className="inline-flex min-h-12 w-10 items-center justify-center rounded-r-md text-ink-mute hover:text-tomato-deep sm:min-h-10"
                            >
                              <IconClose width={13} height={13} />
                            </button>
                          </span>
                        );
                      }
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={picked}
                          onClick={() => onToggle(item.id)}
                          className="ui-chip"
                        >
                          <span className="flex items-center gap-1.5">{item.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <div className="mt-4 space-y-2 border-t border-line pt-3">
        <button type="button" onClick={onRandomize} className="ui-btn-primary w-full">
          <IconShuffle width={17} height={17} />
          Randomize a meal
        </button>
        <button type="button" onClick={onAsk} className="ui-btn-secondary w-full">
          {hasAnything ? `Ask ${helperName} what to cook now` : `Ask ${helperName} for ideas`}
        </button>
        <p className="pt-0.5 text-sm text-ink-mute text-pretty">
          {hasAnything
            ? `${helperName} cooks with the items you ticked.`
            : `List what you have, then let ${helperName} cook up an idea.`}
        </p>
      </div>
    </div>
  );
});
