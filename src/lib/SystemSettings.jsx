import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { IconClose, IconCheckCircle } from './icons.jsx';
import { requestNotificationPermission, scheduleMealReminders } from './reminders.js';
import { applyAppUpdate, checkForUpdate } from './updater.js';

export default function SystemSettings({
  open,
  prefs,
  onPrefsChange,
  onClose,
  updateInfo,
  onUpdateFound,
  authUser,
  guestMode,
  familyId,
  familyCode,
  familyStatus,
  onSignIn,
  onSignOut,
  onCreateFamily,
  onJoinFamily,
  onLeaveFamily,
  onOpenFamilyChat,
  onExportRecipes,
  signingIn = false,
  exportingRecipes = false,
}) {
  const [familyNameInput, setFamilyNameInput] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [permission, setPermission] = useState(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );
  const [updateStatus, setUpdateStatus] = useState('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [syncingUpdate, setSyncingUpdate] = useState(false);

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

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus('Checking for updates…');
    const result = await checkForUpdate();
    setCheckingUpdate(false);
    if (result.available) {
      onUpdateFound?.(result);
      setUpdateStatus('A new version of Tomo is ready.');
    } else if (result.reason === 'offline') {
      setUpdateStatus('Could not check while offline.');
    } else {
      setUpdateStatus('You are on the latest version.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="fixed inset-0 z-[75] flex items-end justify-center bg-scrim sm:items-center sm:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-2xl bg-paper sm:rounded-2xl"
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
          <div>
            <label className="block">
              <span className="text-body font-semibold text-ink">Profile name</span>
              <input
                type="text"
                value={prefs.profileName || ''}
                onChange={(event) =>
                  onPrefsChange({ ...prefs, profileName: event.target.value })
                }
                placeholder="For example: Sam"
                className="ui-input mt-1.5"
              />
            </label>
            <p className="mt-1 text-sm text-ink-mute text-pretty">
              Used in Nib&apos;s greeting. Saved only on this device.
            </p>
          </div>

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
                  ? 'Notifications are blocked in your browser settings.'
                  : 'Notify at 8:00 AM, 12:30 PM, and 6:30 PM while Tomo is open.'
            }
            checked={Boolean(prefs.mealReminders)}
            onChange={toggleReminders}
            disabled={permission === 'unsupported' || permission === 'denied'}
          />

          <div className="border-t border-line pt-3 space-y-3">
            <p className="text-body font-semibold text-ink">Account</p>
            {authUser ? (
              <div className="space-y-2">
                <p className="text-sm text-ink-mute text-pretty">
                  Signed in with Google as {authUser.email || authUser.id}.
                </p>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="ui-btn-secondary w-full"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-ink-mute text-pretty">
                  {guestMode
                    ? 'You are using Tomo as a guest. Your data stays on this device.'
                    : 'Sign in with Google to sync and share.'}
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="ui-btn-primary w-full"
                >
                  {signingIn && <span className="ui-spinner" aria-hidden="true" />}
                  Sign in with Google
                </button>
              </div>
            )}
          </div>

          {authUser && (
            <div className="border-t border-line pt-3 space-y-3">
              <p className="text-body font-semibold text-ink">Family kitchen</p>
              {familyId ? (
                <div className="space-y-2">
                  <p className="text-sm text-ink-mute text-pretty">
                    Shared family code: {familyCode || '—'}
                  </p>
                  {familyStatus && (
                    <p className="text-sm text-ink-mute text-pretty">{familyStatus}</p>
                  )}
                  <button
                    type="button"
                    onClick={onOpenFamilyChat}
                    className="ui-btn-secondary w-full"
                  >
                    Open family chat
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveFamily}
                    className="ui-btn-secondary w-full"
                  >
                    Leave family kitchen
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={familyNameInput}
                    onChange={(event) => setFamilyNameInput(event.target.value)}
                    placeholder="Family name"
                    className="ui-input"
                  />
                  <button
                    type="button"
                    onClick={() => onCreateFamily(familyNameInput)}
                    className="ui-btn-primary w-full"
                  >
                    Create family kitchen
                  </button>
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(event) => setJoinCodeInput(event.target.value)}
                    placeholder="Enter family code"
                    className="ui-input"
                  />
                  <button
                    type="button"
                    onClick={() => onJoinFamily(joinCodeInput)}
                    className="ui-btn-secondary w-full"
                  >
                    Join family kitchen
                  </button>
                  {familyStatus && (
                    <p className="text-sm text-ink-mute text-pretty">{familyStatus}</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="border-t border-line pt-3 space-y-2">
            <button
              type="button"
              onClick={onExportRecipes}
              disabled={exportingRecipes}
              className="ui-btn-secondary w-full"
            >
              {exportingRecipes && <span className="ui-spinner" aria-hidden="true" />}
              Export recipe book
            </button>
          </div>

          <div className="border-t border-line pt-3 space-y-2">
            {updateInfo?.available ? (
              <button
                type="button"
                disabled={syncingUpdate}
                onClick={async () => {
                  setSyncingUpdate(true);
                  await applyAppUpdate((msg) => setUpdateStatus(msg));
                  setSyncingUpdate(false);
                }}
                className="ui-btn-primary w-full disabled:opacity-60"
              >
                {syncingUpdate ? 'Syncing update…' : 'Sync update inside Tomo'}
              </button>
            ) : (
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={handleCheckUpdate}
                className="ui-btn-secondary w-full disabled:opacity-50"
              >
                {checkingUpdate ? 'Checking…' : 'Check for updates'}
              </button>
            )}
            {updateStatus && (
              <p className="text-sm text-ink-mute text-pretty">{updateStatus}</p>
            )}
            <a href="/landing" className="ui-btn-secondary w-full text-center">
              About Tomo
            </a>
          </div>

          <p className="text-label text-ink-mute">
            TOMO — Today&apos;s Original Meal Options
          </p>
        </div>
      </motion.div>
    </motion.div>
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
