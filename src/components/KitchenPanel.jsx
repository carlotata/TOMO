import { useEffect, useMemo, useState } from 'react';
import { GROUPS, INGREDIENT_MAP, ingredientImage } from '../lib/ingredients.js';
import SelectMenu from './SelectMenu.jsx';
import {
  IconCheck,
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
    <svg
      className={`flex-none select-none ${className}`}
      aria-hidden="true"
      role="img"
    >
      <use href={ingredientImage(id)} />
    </svg>
  );
}

export default function KitchenPanel({
  have,
  customItems,
  kitchenStyle = 'accordion',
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

  const hasAnything = have.size > 0;
  const imageMode = kitchenStyle === 'images';
  const q = query.trim();
  const qLower = q.toLowerCase();

  useEffect(() => {
    if (categoryFilter === 'custom' && customItems.length === 0) {
      setCategoryFilter('all');
    }
  }, [categoryFilter, customItems.length]);

  const baseGroups = useMemo(
    () =>
      customItems.length > 0
        ? [{ id: 'custom', label: 'My items', items: customItems }, ...GROUPS]
        : GROUPS,
    [customItems]
  );

  const groups = useMemo(
    () =>
      baseGroups
        .filter(
          (group) =>
            q.length > 0 || categoryFilter === 'all' || group.id === categoryFilter
        )
        .map((group) => ({
          ...group,
          pickedCount: group.items.filter((item) => have.has(item.id)).length,
          items: group.items.filter(
            (item) =>
              !qLower ||
              item.name.toLowerCase().includes(qLower) ||
              item.id.includes(qLower)
          ),
        }))
        .filter((group) => group.items.length > 0),
    [baseGroups, q.length, qLower, categoryFilter, have]
  );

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
    if (q.length > 0 || categoryFilter !== 'all') return true;
    if (groupOpen[group.id] !== undefined) return groupOpen[group.id];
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
        {hasAnything
          ? `${have.size} picked. Tap an item to add or remove it.`
          : 'Tap the ingredients you have at home.'}
      </p>

      <form onSubmit={submitCustom} role="search" className="mt-4">
        <label
          htmlFor="kitchen-search"
          className="flex h-12 items-center gap-2 rounded-lg border border-line-strong bg-paper px-3 text-ink-mute focus-within:border-ink focus-within:ring-1 focus-within:ring-ink sm:h-11"
        >
          <IconSearch className="flex-none" />
          <span className="sr-only">Find an ingredient</span>
          <input
            id="kitchen-search"
            type="search"
            value={query}
            maxLength={MAX_NAME}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find an ingredient"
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
          { value: 'all', label: 'All ingredients' },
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
          <p className="text-sm font-semibold text-ink">No ingredient matches “{q}”.</p>
          <p className="mt-1 text-sm text-ink-mute text-pretty">
            {customItems.length >= MAX_CUSTOM
              ? 'My items is full. Remove one to add another.'
              : 'Add it as a custom item with the button above.'}
          </p>
        </div>
      ) : imageMode ? (
        <div className="mt-3">
          {groups.map((group) => (
            <section key={group.id} className="border-t border-line py-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-label font-bold uppercase tracking-[0.08em] text-ink-soft">
                  {group.label}
                </h3>
                <span className="text-label font-semibold tabular text-ink-mute">
                  {group.pickedCount > 0 && (
                    <span className="mr-2 text-basil">{group.pickedCount} picked</span>
                  )}
                  {group.items.length}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {group.items.map((item) => {
                  const picked = have.has(item.id);
                  const custom = group.id === 'custom';
                  return (
                    <div key={item.id} className="relative">
                      <button
                        type="button"
                        aria-pressed={picked}
                        onClick={() => onToggle(item.id)}
                        className={`flex min-h-[92px] w-full flex-col items-center justify-center gap-1.5 rounded-lg border px-1.5 py-2 text-center transition-colors ${
                          picked
                            ? 'border-basil bg-basil-tint hover:bg-basil-tint-hover'
                            : 'border-line-strong bg-paper hover:border-ink'
                        }`}
                      >
                        <span className="relative grid size-12 flex-none place-items-center">
                          {custom ? (
                            <span
                              className="grid size-11 place-items-center rounded-lg bg-panel font-display text-title font-extrabold uppercase leading-none text-ink-deep"
                              aria-hidden="true"
                            >
                              {item.name.trim().charAt(0) || '?'}
                            </span>
                          ) : (
                            <IngredientImage id={item.id} name={item.name} className="size-12" />
                          )}
                          {picked && (
                            <span
                              className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full border-2 border-paper bg-basil text-paper"
                              aria-hidden="true"
                            >
                              <IconCheck width={10} height={10} />
                            </span>
                          )}
                        </span>
                        <span
                          className={`text-[12px] font-semibold leading-tight ${
                            picked ? 'text-ink' : 'text-ink-soft'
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
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-3">
          {groups.map((group, index) => {
            const open = isOpen(group, index);
            return (
              <section key={group.id} className="border-t border-line">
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
                    {group.pickedCount > 0 && (
                      <span className="text-basil">{group.pickedCount} picked</span>
                    )}
                    <span>{group.items.length}</span>
                    <IconChevron
                      width={16}
                      height={16}
                      className={`transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                  </span>
                </button>

                {open && (
                  <div id={`kitchen-group-${group.id}`} className="flex flex-wrap gap-2 pb-3">
                    {group.items.map((item) => {
                      const picked = have.has(item.id);
                      if (group.id === 'custom') {
                        return (
                          <span
                            key={item.id}
                            className={`inline-flex min-h-12 items-center rounded-md border sm:min-h-10 ${
                              picked
                                ? 'border-basil bg-basil text-paper'
                                : 'border-line-strong bg-paper text-ink'
                            }`}
                          >
                            <button
                              type="button"
                              aria-pressed={picked}
                              onClick={() => onToggle(item.id)}
                              className="inline-flex min-h-12 items-center gap-1.5 px-3 py-2 text-sm font-medium leading-tight sm:min-h-10 sm:px-2.5"
                            >
                              {picked && <IconCheck width={14} height={14} />}
                              <span>{item.name}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveCustom(item.id)}
                              aria-label={`Remove ${item.name} from My items`}
                              className={`inline-flex min-h-12 w-10 items-center justify-center rounded-r-md ${
                                picked
                                  ? 'text-paper/80 hover:text-paper'
                                  : 'text-ink-mute hover:text-tomato-deep'
                              } sm:min-h-10`}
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
                          {picked && <IconCheck width={14} height={14} className="flex-none" />}
                          <span>{item.name}</span>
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
          {hasAnything ? 'Ask Nib what to cook now' : 'Ask Nib for ideas'}
        </button>
        <p className="pt-0.5 text-sm text-ink-mute text-pretty">
          {hasAnything
            ? `${have.size} ${have.size === 1 ? 'item' : 'items'} ready for Nib to use.`
            : 'List what you have, or tick it above, then let Nib cook up an idea.'}
        </p>
      </div>
    </div>
  );
}
