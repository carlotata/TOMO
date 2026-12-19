import { useRef, useState } from 'react';
import { INGREDIENT_MAP } from '../lib/ingredients.js';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import { IconClose } from '../lib/icons.jsx';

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
  else if (category.length > 28) {
    add('category', 'Category must be 28 characters or fewer.');
  }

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
      add(
        'ingredients',
        `Unknown ingredients: ${unknown.join(', ')}. Use names from your kitchen list.`
      );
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

export default function RecipeEditor({
  draft,
  isExisting,
  customItems,
  trapFocus,
  onClose,
  onSave,
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  useFocusTrap(panelRef, trapFocus, closeRef);

  const [form, setForm] = useState(() => ({
    title: draft.title || '',
    description: draft.description || '',
    time: draft.time ?? 20,
    serves: draft.serves ?? 2,
    level: draft.level || 'Easy',
    category: draft.category || 'Quick bite',
    ingredientsText: draft.ingredientsText || '',
    stepsText: draft.stepsText || '',
  }));
  const [errors, setErrors] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const update = (field) => (event) => {
    const value = event.target.value;
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const requestClose = () => {
    if (!saving) onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const result = validateDraft(form, customItems, draft.ingredients);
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
        id: draft.id,
        ...result.value,
        accent: draft.accent,
        emoji: '',
        source: draft.source === 'tomo' ? 'tomo' : 'own',
        createdAt: draft.createdAt || new Date().toISOString(),
      });
    } catch (error) {
      setErrors([error?.message || 'Could not save this recipe. Try again.']);
      setSaving(false);
    }
  };

  const invalid = (field) => (fieldErrors[field] ? true : undefined);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-scrim animate-scrim-in sm:items-center sm:p-4"
      onClick={requestClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-editor-title"
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-paper animate-sheet-in sm:max-h-[90dvh] sm:rounded-2xl"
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

        <form onSubmit={submit} noValidate className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {errors.length > 0 && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-tomato bg-tomato/5 px-3 py-2.5"
            >
              <p className="text-sm font-semibold text-tomato-deep">
                Fix these before saving:
              </p>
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
                <select
                  id="recipe-level"
                  value={form.level}
                  onChange={update('level')}
                  className="ui-input"
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
              </label>
            </div>

            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Category
              <input
                id="recipe-category"
                value={form.category}
                onChange={update('category')}
                maxLength={40}
                placeholder="e.g. Quick bite"
                autoComplete="off"
                aria-invalid={invalid('category')}
                className="ui-input"
              />
            </label>

            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Ingredients
              <input
                id="recipe-ingredients"
                value={form.ingredientsText}
                onChange={update('ingredientsText')}
                placeholder="egg, rice, tomato"
                autoComplete="off"
                aria-invalid={invalid('ingredients')}
                aria-describedby="recipe-ingredients-help"
                className="ui-input"
              />
              <span id="recipe-ingredients-help" className="text-sm font-normal text-ink-mute">
                Comma separated. Use names from your kitchen list, for example egg, rice, tomato.
              </span>
            </label>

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

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={requestClose}
              disabled={saving}
              className="ui-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="ui-btn-primary"
            >
              {saving && <span className="ui-spinner" aria-hidden="true" />}
              {saving ? 'Saving…' : 'Save recipe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
