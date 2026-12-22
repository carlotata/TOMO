import { useId } from 'react';
import { clampServings, personLabel } from '../lib/servings.js';

// Squared stepper for the usual number of people the cook feeds. Nib uses it
// to set the default servings and scale amounts in every recipe.
export default function ServingsStepper({ value, onChange, label = 'People you cook for', helperName = 'Nib' }) {
  const id = useId();
  const current = clampServings(value);
  const set = (next) => onChange(clampServings(next));
  return (
    <div>
      <p id={id} className="ui-label">
        {label}
      </p>
      <div className="mt-1.5 flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => set(current - 1)}
          disabled={current <= 1}
          aria-label="One fewer person"
          className="ui-icon-btn size-12 flex-none disabled:opacity-40"
        >
          <span aria-hidden="true" className="text-lg font-bold leading-none">
            −
          </span>
        </button>
        <div
          className="flex min-h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong bg-paper px-3"
          role="status"
          aria-live="polite"
          aria-labelledby={id}
        >
          <span className="font-display text-figure-sm font-extrabold leading-none text-ink tabular">
            {current}
          </span>
          <span className="text-sm font-semibold text-ink-soft">
            {personLabel(current)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => set(current + 1)}
          disabled={current >= 12}
          aria-label="One more person"
          className="ui-icon-btn size-12 flex-none disabled:opacity-40"
        >
          <span aria-hidden="true" className="text-lg font-bold leading-none">
            +
          </span>
        </button>
      </div>
      <p className="mt-1.5 text-sm text-ink-mute text-pretty">
        {helperName} sets servings and amounts for this many people.
      </p>
    </div>
  );
}
