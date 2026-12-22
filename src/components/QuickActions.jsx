import { useRef, useState } from 'react';
import { useFocusTrap } from '../lib/useFocusTrap.js';
import { useClosing } from '../lib/useClosing.js';
import { IconCheck, IconClose, IconEdit, IconTrash } from '../lib/icons.jsx';

// Long-press quick actions for a saved recipe on touch screens. Every action
// is also available inside the recipe drawer, so this is a shortcut only.
export default function QuickActions({
  recipe,
  cooked,
  onClose,
  onOpen,
  onCooked,
  onEdit,
  onDelete,
}) {
  const panelRef = useRef(null);
  const { mounted, closing } = useClosing(Boolean(recipe), 200);
  const [shownRecipe, setShownRecipe] = useState(recipe);
  if (recipe && recipe !== shownRecipe) setShownRecipe(recipe);
  useFocusTrap(panelRef, mounted);
  if (!mounted || !shownRecipe) return null;
  const r = shownRecipe;

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-end justify-center bg-scrim pb-[var(--sa-bottom)] ${closing ? 'scrim-out' : 'animate-scrim-in'} sm:items-center sm:p-6`}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-actions-title"
        className={`w-full max-w-[420px] rounded-2xl border border-line-strong bg-paper p-4 ${closing ? 'sheet-out' : 'animate-sheet-in'}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="ui-label">Quick actions</p>
            <h2 id="quick-actions-title" className="ui-title mt-1 break-words">
              {r.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick actions"
            className="ui-icon-btn -mr-1 -mt-1"
          >
            <IconClose width={18} height={18} />
          </button>
        </div>

        <div className="mt-4 grid gap-2">
          <button type="button" onClick={() => onOpen(r)} className="ui-btn-primary w-full">
            Open recipe
          </button>
          {!cooked && (
            <button
              type="button"
              onClick={() => onCooked(r.id)}
              className="ui-btn-secondary w-full"
            >
              <IconCheck width={16} height={16} />
              I cooked this!
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(r)}
            className="ui-btn-secondary w-full"
          >
            <IconEdit width={16} height={16} />
            Edit recipe
          </button>
          <button
            type="button"
            onClick={() => onDelete(r.id)}
            className="ui-btn-secondary w-full text-tomato-deep hover:border-tomato"
          >
            <IconTrash width={16} height={16} />
            Delete recipe
          </button>
        </div>
        <p className="mt-3 text-center text-sm text-ink-mute">
          Hold a recipe row on a phone to open this menu.
        </p>
      </div>
    </div>
  );
}
