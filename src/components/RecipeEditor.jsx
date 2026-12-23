import { useEffect, useMemo, useRef, useState } from 'react';
import { GROUPS, INGREDIENT_MAP, ingredientImage } from '../lib/ingredients.js';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import { useClosing } from '../lib/useClosing.js';
import SelectMenu from './SelectMenu.jsx';
import { IconCheck, IconClose } from '../lib/icons.jsx';

const FIELD_ORDER = [
  'title',
  'description',
  'time',
  'serves',
  'level',
  'category',
  'ingredients',
  'steps',
];

const RECIPE_CATEGORIES = [
  'Quick bite',
  'Breakfast',
  'Lunch',
  'Dinner',
  'Snack',
  'Dessert',
  'Drink',
  'Side',
  'Soup',
  'Salad',
  'Pasta',
  'Rice bowl',
  'One-pot',
];

const LEVELS = ['Easy', 'Medium', 'Hard'];

function ingredientName(id, customItems) {
  return (
    (customItems || []).find((item) => item.id === id)?.name ||
    INGREDIENT_MAP[id]?.name ||
    id
  );
}

function validateDraft(form, customItems, existingIds) {
  const errors = [];
  const fieldErrors = {};
  const add = (field, message) => {
    if (!fieldErrors[field]) {
      fieldErrors[field] = message;
      errors.push(message);
    }
  };

  const title = String(form.title || '').trim();
  if (!title) add('title', 'Title is required.');
  else if (title.length > 60) add('title', 'Title must be 60 characters or fewer.');

  const description = String(form.description || '').trim();
  if (description.length > 160) {
    add('description', 'Description must be 160 characters or fewer.');
  }

  const timeNum = Number(form.time);
  if (!Number.isFinite(timeNum) || timeNum <= 0) {
    add('time', 'Time must be a positive number.');
  } else if (timeNum > 240) {
    add('time', 'Time must be 240 minutes or less.');
  }

  const servesNum = Number(form.serves);
  if (!Number.isFinite(servesNum) || servesNum <= 0) {
    add('serves', 'Serves must be a positive number.');
  } else if (servesNum > 12) {
    add('serves', 'Serves must be 12 or fewer.');
  }

  const level = ['Easy', 'Medium', 'Hard'].includes(form.level) ? form.level : 'Easy';
  if (!['Easy', 'Medium', 'Hard'].includes(form.level)) {
    add('level', 'Choose Easy, Medium or Hard.');
  }

  const category = String(form.category || '').trim();
  if (!category) add('category', 'Category is required.');
  else if (category.length > 28) add('category', 'Category must be 28 characters or fewer.');

  const nameToId = new Map();
  for (const [id, item] of Object.entries(INGREDIENT_MAP)) {
    nameToId.set(id.toLowerCase(), id);
    if (item?.name) nameToId.set(String(item.name).toLowerCase(), id);
  }
  for (const item of customItems || []) {
    nameToId.set(item.id.toLowerCase(), item.id);
    nameToId.set(String(item.name || '').toLowerCase(), item.id);
  }
  for (const id of existingIds || []) {
    if (id && !nameToId.has(String(id).toLowerCase())) {
      nameToId.set(String(id).toLowerCase(), id);
    }
  }

  const rawNames = String(form.ingredientsText || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const ingredientIds = [];
  const unknown = [];
  let tooLong = false;
  for (const raw of rawNames) {
    if (raw.length > 40) {
      tooLong = true;
      continue;
    }
    const id = nameToId.get(raw.toLowerCase());
    if (!id) unknown.push(raw);
    else if (!ingredientIds.includes(id)) ingredientIds.push(id);
  }
  if (rawNames.length === 0) {
    add('ingredients', 'Add at least one ingredient.');
  } else {
    if (tooLong) add('ingredients', 'Each ingredient name must be 40 characters or fewer.');
    if (unknown.length > 0) {
      add('ingredients', `Unknown ingredients: ${unknown.join(', ')}. Use names from your kitchen list.`);
    }
    if (ingredientIds.length > 30) add('ingredients', 'Use 30 ingredients or fewer.');
    else if (rawNames.length > 0 && !tooLong && unknown.length === 0 && ingredientIds.length === 0) {
      add('ingredients', 'Add at least one ingredient.');
    }
  }

  const steps = String(form.stepsText || '')
    .split('\n')
    .map((step) => step.trim())
    .filter(Boolean);
  if (steps.length === 0) add('steps', 'Add at least one step.');
  else {
    if (steps.length > 12) add('steps', 'Use 12 steps or fewer.');
    if (steps.some((step) => step.length > 240)) {
      add('steps', 'Each step must be 240 characters or fewer.');
    }
  }

  return {
    errors,
    fieldErrors,
    value: {
      title,
      description,
      time: Number.isFinite(timeNum) ? Math.round(timeNum) : 15,
      serves: Number.isFinite(servesNum) ? Math.round(servesNum) : 2,
      level,
      category,
      ingredients: ingredientIds,
      steps,
    },
  };
}

export default function RecipeEditor({ open = true, draft, isExisting, customItems, trapFocus, onClose, onSave }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const { mounted, closing } = useClosing(open, 200);
  const [lastDraft, setLastDraft] = useState(draft);
  if (draft && draft !== lastDraft) setLastDraft(draft);
  const workingDraft = draft || lastDraft || {};
  useFocusTrap(panelRef, trapFocus && mounted, closeRef);

  const [form, setForm] = useState(() => ({
    title: workingDraft.title || '',
    description: workingDraft.description || '',
    time: workingDraft.time ?? 20,
    serves: workingDraft.serves ?? 2,
    level: workingDraft.level || 'Easy',
    category: workingDraft.category || 'Quick bite',
    ingredientsText: workingDraft.ingredientsText || '',
    stepsText: workingDraft.stepsText || '',
  }));
  const [selected, setSelected] = useState(() => new Set(workingDraft.ingredients || []));
  const [ingredientQuery, setIngredientQuery] = useState('');
  const [errors, setErrors] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const update = (field) => (event) => {
    const value = event.target.value;
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  // Keep the comma-separated ingredient field in sync with the picture picker.
  useEffect(() => {
    const names = [...selected]
      .map((id) => ingredientName(id, customItems))
      .join(', ');
    setForm((previous) => (previous.ingredientsText === names ? previous : { ...previous, ingredientsText: names }));
  }, [selected, customItems]);

  const toggleIngredient = (id) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const requestClose = () => {
    if (!saving) onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const result = validateDraft(form, customItems, workingDraft.ingredients);
    if (result.errors.length > 0) {
      setErrors(result.errors);
      setFieldErrors(result.fieldErrors);
      const first = FIELD_ORDER.find((field) => result.fieldErrors[field]);
      if (first) {
        window.setTimeout(() => {
          document.getElementById(`recipe-${first}`)?.focus();
        }, 0);
      }
      return;
    }
    setErrors([]);
    setFieldErrors({});
    setSaving(true);
    try {
      await onSave({
        id: workingDraft.id,
        ...result.value,
        accent: workingDraft.accent,
        emoji: '',
        source: workingDraft.source === 'tomo' ? 'tomo' : 'own',
        createdAt: workingDraft.createdAt || new Date().toISOString(),
      });
    } catch (error) {
      setErrors([error?.message || 'Could not save this recipe. Try again.']);
      setSaving(false);
    }
  };

  const invalid = (field) => (fieldErrors[field] ? true : undefined);

  const allIngredients = useMemo(() => {
    const items = [];
    if (customItems && customItems.length > 0) {
      items.push(
        ...customItems.map((item) => ({ id: item.id, name: item.name, group: 'My items', custom: true }))
      );
    }
    for (const group of GROUPS) {
      items.push(...group.items.map((item) => ({ id: item.id, name: item.name, group: group.label, custom: false })));
    }
    return items;
  }, [customItems]);

  const q = ingredientQuery.trim().toLowerCase();
  const filteredIngredients = useMemo(() => {
    if (!q) return allIngredients;
    return allIngredients.filter(
      (item) => item.name.toLowerCase().includes(q) || item.id.includes(q) || item.group.toLowerCase().includes(q)
    );
  }, [allIngredients, q]);

  const groupedIngredients = useMemo(() => {
    const groups = new Map();
    for (const item of filteredIngredients) {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push(item);
    }
    return [...groups.entries()];
  }, [filteredIngredients]);

  if (!mounted) return null;

  const categoryIsCustom = !RECIPE_CATEGORIES.includes(form.category);
  const categorySelectValue = categoryIsCustom ? '__custom__' : form.category || 'Quick bite';

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-end justify-center bg-scrim pb-[var(--sa-bottom)] pt-[max(1rem,var(--sa-top))] ${closing ? 'scrim-out' : 'animate-scrim-in'} sm:items-center sm:p-4`}
      onClick={requestClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-editor-title"
        className={`flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-paper ${closing ? 'sheet-out' : 'animate-sheet-in'} sm:max-h-[88dvh] sm:rounded-2xl`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex flex-none items-center gap-3 border-b border-line bg-panel px-4 py-3 sm:px-5">
          <h2 id="recipe-editor-title" className="ui-title min-w-0 flex-1">
            {isExisting ? 'Edit recipe' : 'New recipe'}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={requestClose}
            aria-label="Close recipe editor"
            className="ui-icon-btn"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        <form
          id="recipe-editor-form"
          onSubmit={submit}
          noValidate
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5"
        >
          {errors.length > 0 && (
            <div role="alert" className="mb-4 rounded-lg border border-tomato bg-tomato/5 px-3 py-2.5">
              <p className="text-sm font-semibold text-tomato-deep">Fix these before saving:</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-tomato-deep">
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-3.5">
            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Title
              <input
                id="recipe-title"
                value={form.title}
                onChange={update('title')}
                maxLength={80}
                placeholder="e.g. Tomato egg skillet"
                autoComplete="off"
                aria-invalid={invalid('title')}
                className="ui-input"
              />
            </label>

            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Description
              <input
                id="recipe-description"
                value={form.description}
                onChange={update('description')}
                maxLength={200}
                placeholder="One short sentence about the dish"
                autoComplete="off"
                aria-invalid={invalid('description')}
                className="ui-input"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-semibold text-ink">
                Time (min)
                <input
                  id="recipe-time"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="240"
                  value={form.time}
                  onChange={update('time')}
                  aria-invalid={invalid('time')}
                  className="ui-input tabular"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-semibold text-ink">
                Serves
                <input
                  id="recipe-serves"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="12"
                  value={form.serves}
                  onChange={update('serves')}
                  aria-invalid={invalid('serves')}
                  className="ui-input tabular"
                />
              </label>
              <label className="col-span-2 grid gap-1.5 text-sm font-semibold text-ink sm:col-span-1">
                Level
                <SelectMenu
                  id="recipe-level"
                  label="Level"
                  value={form.level}
                  onChange={(value) => setForm((previous) => ({ ...previous, level: value }))}
                  options={LEVELS.map((level) => ({ value: level, label: level }))}
                />
              </label>
            </div>

            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Category
              <SelectMenu
                id="recipe-category"
                label="Category"
                value={categorySelectValue}
                onChange={(value) => {
                  if (value === '__custom__') {
                    setForm((previous) => ({ ...previous, category: '' }));
                  } else {
                    setForm((previous) => ({ ...previous, category: value }));
                  }
                }}
                options={[
                  ...RECIPE_CATEGORIES.map((category) => ({ value: category, label: category })),
                  { value: '__custom__', label: 'Custom…' },
                ]}
              />
              {categoryIsCustom && (
                <input
                  id="recipe-category-custom"
                  value={form.category}
                  onChange={update('category')}
                  maxLength={40}
                  placeholder="Type a category"
                  autoComplete="off"
                  aria-invalid={invalid('category')}
                  className="ui-input"
                />
              )}
            </label>

            <div className="grid gap-1.5 text-sm font-semibold text-ink">
              <span>Ingredients</span>
              {selected.size > 0 && (
                <div className="flex flex-wrap gap-2">
                  {[...selected].map((id) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-paper px-2 py-1 text-sm font-semibold text-ink"
                    >
                      <img
                        src={ingredientImage(id)}
                        alt=""
                        className="size-5 flex-none object-contain"
                        onError={(event) => {
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                      {ingredientName(id, customItems)}
                      <button
                        type="button"
                        onClick={() => toggleIngredient(id)}
                        aria-label={`Remove ${ingredientName(id, customItems)}`}
                        className="grid size-5 place-items-center rounded-sm text-ink-mute hover:text-tomato-deep"
                      >
                        <IconClose width={12} height={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <input
                id="recipe-ingredients-search"
                type="search"
                value={ingredientQuery}
                onChange={(event) => setIngredientQuery(event.target.value)}
                placeholder="Search ingredients to add"
                autoComplete="off"
                className="ui-input"
              />
              <div className="max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-line-strong bg-paper p-2">
                {groupedIngredients.length === 0 ? (
                  <p className="px-2 py-3 text-sm text-ink-mute">No ingredients match.</p>
                ) : (
                  groupedIngredients.map(([group, items]) => (
                    <section key={group} className="mb-3 last:mb-0">
                      <p className="mb-1.5 text-label font-bold uppercase tracking-[0.08em] text-ink-soft">
                        {group}
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {items.map((item) => {
                          const picked = selected.has(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={picked}
                              onClick={() => toggleIngredient(item.id)}
                              className={`flex min-h-[74px] flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-center transition-colors ${
                                picked
                                  ? 'border-basil bg-basil-tint hover:bg-basil-tint-hover'
                                  : 'border-line bg-paper hover:border-ink'
                              }`}
                            >
                              <span className="relative grid size-9 place-items-center">
                                {item.custom ? (
                                  <span className="grid size-9 place-items-center rounded-md bg-panel font-display text-sm font-extrabold uppercase text-ink-deep">
                                    {item.name.trim().charAt(0) || '?'}
                                  </span>
                                ) : (
                                  <img
                                    src={ingredientImage(item.id)}
                                    alt=""
                                    loading="lazy"
                                    className="size-9 flex-none object-contain"
                                    onError={(event) => {
                                      event.currentTarget.style.display = 'none';
                                    }}
                                  />
                                )}
                                {picked && (
                                  <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full border-2 border-paper bg-basil text-paper">
                                    <IconCheck width={9} height={9} />
                                  </span>
                                )}
                              </span>
                              <span
                                className={`line-clamp-2 text-[11px] font-semibold leading-tight ${
                                  picked ? 'text-ink' : 'text-ink-soft'
                                }`}
                              >
                                {item.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ))
                )}
              </div>
              {fieldErrors.ingredients && (
                <p className="text-sm font-semibold text-tomato-deep" role="alert">
                  {fieldErrors.ingredients}
                </p>
              )}
            </div>

            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Steps
              <textarea
                id="recipe-steps"
                value={form.stepsText}
                onChange={update('stepsText')}
                rows={5}
                placeholder={'Heat the oil in a pan.\nAdd the rice and egg.\nSeason and serve.'}
                aria-invalid={invalid('steps')}
                aria-describedby="recipe-steps-help"
                className="ui-input h-auto min-h-28 py-2.5 leading-normal"
              />
              <span id="recipe-steps-help" className="text-sm font-normal text-ink-mute">
                One step per line. Up to 12 steps.
              </span>
            </label>
          </div>
        </form>

        <div className="flex flex-none flex-col-reverse gap-2 border-t border-line bg-paper px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
          <button type="button" onClick={requestClose} disabled={saving} className="ui-btn-secondary">
            Cancel
          </button>
          <button type="submit" form="recipe-editor-form" disabled={saving} className="ui-btn-primary">
            {saving && <span className="ui-spinner" aria-hidden="true" />}
            {saving ? 'Saving…' : 'Save recipe'}
          </button>
        </div>
      </div>
    </div>
  );
}
