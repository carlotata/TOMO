import { useEffect, useState } from 'react';
import { IconClose, IconCheckCircle } from './icons.jsx';
import { requestNotificationPermission, scheduleMealReminders } from './reminders.js';

export default function SystemSettings({ open, prefs, onPrefsChange, onClose, onOfflineCheck }) {
  const [permission, setPermission] = useState(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  useEffect(() => {
    scheduleMealReminders(Boolean(prefs?.mealReminders));
  }, [prefs?.mealReminders]);

  if (!open) return null;

  const toggleAutoSync = () => {
    onPrefsChange({ ...prefs, autoSync: !prefs.autoSync });
  };

  const toggleReminders = async () => {
    if (!prefs.mealReminders) {
      const result = await requestNotificationPermission();
      setPermission(result);
      if (result !== 'granted') return;
    }
    onPrefsChange({ ...prefs, mealReminders: !prefs.mealReminders });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-scrim animate-scrim-in sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-2xl bg-paper animate-msg-in sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="system-settings-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b border-line bg-panel px-4 py-3">
          <h2 id="system-settings-title" className="ui-title min-w-0 flex-1">
            System settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close system settings"
            className="ui-icon-btn"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        <div className="overflow-y-auto overscroll-contain px-4 py-4 space-y-4">
          <ToggleRow
            label="Auto sync"
            description="Back up chat and kitchen automatically when online."
            checked={Boolean(prefs.autoSync)}
            onChange={toggleAutoSync}
          />

          <ToggleRow
            label="Meal reminders"
            description={
              permission === 'unsupported'
                ? 'This browser does not support notifications.'
                : permission === 'denied'
                  ? 'Notifications are blocked in this browser.'
                  : 'Notify at breakfast, lunch and dinner.'
            }
            checked={Boolean(prefs.mealReminders)}
            onChange={toggleReminders}
            disabled={permission === 'unsupported' || permission === 'denied'}
          />

          <div className="border-t border-line pt-3 space-y-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOfflineCheck();
              }}
              className="ui-btn-secondary w-full"
            >
              <IconCheckCircle width={16} height={16} />
              Offline check
            </button>
            <a href="/landing" className="ui-btn-secondary w-full text-center">
              About Tomo
            </a>
          </div>

          <p className="text-label text-ink-mute">
            TOMO — Today's Original Meal Options
          </p>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-line pt-3 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{label}</p>
        <p className="mt-0.5 text-sm text-ink-mute text-pretty">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className="inline-flex min-h-10 flex-none items-center gap-2 rounded-md border border-line-strong bg-paper px-3 text-sm font-semibold text-ink transition-colors hover:border-ink disabled:opacity-40"
      >
        <span
          className={`inline-block size-3 rounded-xs border-2 ${
            checked ? 'border-basil bg-basil' : 'border-tally bg-transparent'
          }`}
          aria-hidden="true"
        />
        {checked ? 'On' : 'Off'}
      </button>
    </div>
  );
}
