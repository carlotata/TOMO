import { ingredientImage } from '../lib/ingredients.js';
import { IconCheck, IconChevron, IconGrid, IconList } from '../lib/icons.jsx';

const SAMPLE_IMAGES = ['egg', 'rice', 'onion', 'garlic', 'tomato', 'chicken'];

// Two sample cards that show how each kitchen style looks. Used in
// onboarding and Settings so the choice is visual, not just words.
export default function KitchenStylePicker({ value, onChange, label = 'Kitchen style' }) {
  const current = value === 'images' ? 'images' : 'accordion';
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2.5">
      <StyleCard
        id="accordion"
        title="Accordion"
        Icon={IconList}
        active={current === 'accordion'}
        onSelect={onChange}
      >
        <div className="space-y-1.5" aria-hidden="true">
          <div className="flex items-center justify-between rounded-md border border-line-strong bg-paper px-2 py-1.5">
            <span className="text-label font-bold uppercase tracking-[0.06em] text-ink-soft">
              Vegetables
            </span>
            <IconChevron width={12} height={12} className="text-ink-mute" />
          </div>
          <div className="flex flex-wrap gap-1">
            <span className="rounded-sm border border-basil bg-basil-tint px-1.5 py-0.5 text-[10px] font-semibold leading-tight text-ink shadow-[inset_0_0_0_1px_var(--color-basil)]">
              Onion
            </span>
            <span className="rounded-sm border border-line-strong bg-paper px-1.5 py-0.5 text-[10px] font-semibold leading-tight text-ink-soft">
              Tomato
            </span>
            <span className="rounded-sm border border-line-strong bg-paper px-1.5 py-0.5 text-[10px] font-semibold leading-tight text-ink-soft">
              Garlic
            </span>
          </div>
          <div className="flex items-center justify-between rounded-md border border-line-strong bg-paper px-2 py-1.5">
            <span className="text-label font-bold uppercase tracking-[0.06em] text-ink-soft">
              Eggs & dairy
            </span>
            <IconChevron width={12} height={12} className="text-ink-mute" />
          </div>
        </div>
      </StyleCard>

      <StyleCard
        id="images"
        title="Images"
        Icon={IconGrid}
        active={current === 'images'}
        onSelect={onChange}
      >
        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          {SAMPLE_IMAGES.map((id, index) => (
            <span
              key={id}
              className={`flex flex-col items-center justify-center rounded-md border px-1 py-1.5 ${
                index === 0
                  ? 'border-basil bg-basil-tint'
                  : 'border-line-strong bg-paper'
              }`}
            >
              <img
                src={ingredientImage(id)}
                alt=""
                draggable="false"
                className="size-6 select-none object-contain"
              />
              <span className="mt-0.5 max-w-full truncate text-[9px] font-semibold leading-none text-ink-soft">
                {id === 'soy sauce' ? 'Soy' : id.charAt(0).toUpperCase() + id.slice(1)}
              </span>
            </span>
          ))}
        </div>
      </StyleCard>
    </div>
  );
}

function StyleCard({ id, title, Icon, active, onSelect, children }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onSelect(id)}
      className={`relative flex flex-col rounded-xl border-2 p-2.5 text-left transition-colors active:scale-[0.98] ${
        active
          ? 'border-ink bg-panel'
          : 'border-line bg-paper hover:border-line-strong'
      }`}
    >
      <span className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Icon width={15} height={15} className="flex-none text-tomato-deep" />
          {title}
        </span>
        {active && (
          <span className="grid size-5 flex-none place-items-center rounded-full bg-basil text-paper" aria-hidden="true">
            <IconCheck width={10} height={10} />
          </span>
        )}
      </span>
      {children}
    </button>
  );
}
