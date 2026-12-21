import { useEffect, useRef, useState } from 'react';
import { COUNTRIES } from './countries.js';
import { useFocusTrap } from './useFocusTrap.js';
import SelectMenu from '../components/SelectMenu.jsx';
import KitchenStylePicker from '../components/KitchenStylePicker.jsx';
import ServingsStepper from '../components/ServingsStepper.jsx';
import { clampServings } from './servings.js';
import { MODEL_TIERS } from './localModel.js';
import {
  canScheduleExactAlarms,
  checkNativeNotificationPermission,
  notificationPermission,
  openExactAlarmSettings,
  requestNotificationPermission,
} from './reminders.js';
import { applyAppUpdate, checkForUpdate, getCurrentVersion } from './updater.js';
import { IconCheckCircle,
  IconDownload,
  IconTrash,
} from './icons.jsx';
import { isNativeApp, platformKind, platformName } from './platform.js';
import { loadLearnedRecipes, saveLearnedRecipe } from './db.js';

const DIETARY_OPTIONS = [
  'Vegetarian',
  'Halal',
  'No pork',
  'Dairy-free',
  'Nut-free',
  'Gluten-free',
];

// The "apk" release tag is the one place the install file lives. Do not use
// the "latest" path: it points at whichever release is newest and adds a
// redirect that some download managers drop.
const APK_URL =
  'https://github.com/carlotata/TOMO/releases/download/apk/tomo.apk';

const DRAFT_KEYS = [
  'profileName',
  'servings',
  'country',
  'dietary',
  'kitchenStyle',
  'chatEngine',
  'modelTier',
  'learnRecipes',
  'mealReminders',
];

function pickDraft(prefs) {
  const out = {};
  DRAFT_KEYS.forEach((key) => {
    out[key] = Array.isArray(prefs[key]) ? [...prefs[key]] : prefs[key];
  });
  return out;
}

function isDirty(draft, prefs) {
  return DRAFT_KEYS.some((key) => {
    if (Array.isArray(draft[key]) || Array.isArray(prefs[key])) {
      return JSON.stringify(draft[key] || []) !== JSON.stringify(prefs[key] || []);
    }
    return draft[key] !== prefs[key];
  });
}

// Top drop-down menu and settings sheet. It hangs from the header, so it
// feels like part of the masthead instead of a bottom sheet. Changes save
// only when the cook taps Save changes.
export default function SystemSettings({
  prefs,
  onSave,
  onClose,
  onOpenOffline,
  onReplayOnboarding,
  modelApi,
  updateInfo,
  onUpdateFound,
  onApplyUpdate,
  online,
  topOffset = 0,
  closing = false,
}) {
  const panelRef = useRef(null);
  // Focus the panel container itself on open, not the profile-name input, so
  // opening the Menu does not pop up the on-screen keyboard on Android.
  useFocusTrap(panelRef, true, panelRef);

  const [draft, setDraft] = useState(() => pickDraft(prefs));
  const [permission, setPermission] = useState(() => notificationPermission());
  const [exactAlarmGranted, setExactAlarmGranted] = useState(true);
  const [updateStatus, setUpdateStatus] = useState('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [applyingUpdate, setApplyingUpdate] = useState(false);
  const [downloadingApk, setDownloadingApk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [backupStatus, setBackupStatus] = useState('');

  const handleExportBackup = async () => {
    try {
      const recipes = await loadLearnedRecipes();
      const payload = {
        app: 'tomo',
        version: getCurrentVersion(),
        exportedAt: new Date().toISOString(),
        have: JSON.parse(window.localStorage.getItem('tomo:have') || '[]'),
        custom: JSON.parse(window.localStorage.getItem('tomo:custom') || '[]'),
        cooked: JSON.parse(window.localStorage.getItem('tomo:cooked') || '{}'),
        prefs,
        recipes,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tomo-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus(`Exported ${recipes.length} recipes and your kitchen.`);
    } catch {
      setBackupStatus('Could not export backup on this device.');
    }
  };

  const handleImportBackup = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data?.app !== 'tomo') {
        setBackupStatus('That file is not a Tomo backup.');
        return;
      }
      if (Array.isArray(data.have)) {
        window.localStorage.setItem('tomo:have', JSON.stringify(data.have));
      }
      if (Array.isArray(data.custom)) {
        window.localStorage.setItem('tomo:custom', JSON.stringify(data.custom));
      }
      if (data.cooked && typeof data.cooked === 'object') {
        window.localStorage.setItem('tomo:cooked', JSON.stringify(data.cooked));
      }
      if (Array.isArray(data.recipes)) {
        for (const r of data.recipes) {
          if (r && r.id && r.title) await saveLearnedRecipe(r);
        }
      }
      setBackupStatus('Backup restored. Reloading Tomo…');
      window.setTimeout(() => window.location.reload(), 600);
    } catch {
      setBackupStatus('Could not read that backup file.');
    }
  };

  const native = isNativeApp();
  const kind = platformKind();
  const dirty = isDirty(draft, prefs);

  // On Android, notificationPermission() is optimistic; refresh with the real
  // state once on mount so the toggle reflects the system permission.
  useEffect(() => {
    if (!native) return;
    let alive = true;
    const refresh = () => {
      checkNativeNotificationPermission().then((result) => {
        if (alive) setPermission(result);
      });
      if (draft.mealReminders) {
        canScheduleExactAlarms().then((granted) => {
          if (alive) setExactAlarmGranted(granted);
        });
      } else {
        setExactAlarmGranted(true);
      }
    };
    refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [native, draft.mealReminders]);
  const set = (patch) => {
    setSaveError('');
    setDraft((previous) => ({ ...previous, ...patch }));
  };

  const { support, model, cached, downloadState: dl, download, cancel, remove } = modelApi;
  const downloadingModel = dl.phase === 'downloading';
  const loadingModel = dl.phase === 'loading';
  const modelBusy = downloadingModel || loadingModel;
  const modelFailed = dl.phase === 'error' && !cached;
  const pct = Math.round(Math.min(1, Math.max(0, dl.progress || 0)) * 100);
  const tierChanged = draft.modelTier !== prefs.modelTier;

  const handleSave = async () => {
    if (saving || !dirty) return;
    setSaveError('');
    const next = {
      ...draft,
      profileName: String(draft.profileName || '').trim().slice(0, 30),
      servings: clampServings(draft.servings),
    };
    if (next.mealReminders && !prefs.mealReminders) {
      const result = await requestNotificationPermission();
      setPermission(result);
      if (result !== 'granted') {
        setSaveError(
          result === 'denied'
            ? 'Notifications are blocked. Allow them in your browser or Android settings, then save again.'
            : 'This device does not support notifications. Turn meal reminders off to save.'
        );
        return;
      }
    }
    setSaving(true);
    try {
      await onSave(next);
      onClose();
    } catch {
      setSaveError('Could not save settings. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleReminders = async () => {
    const next = !draft.mealReminders;
    if (next) {
      const result = await requestNotificationPermission();
      setPermission(result);
      if (result !== 'granted') {
        setSaveError(
          result === 'denied'
            ? 'Notifications are blocked. Allow them in your browser or Android settings.'
            : 'This device does not support notifications.'
        );
        return;
      }
      setExactAlarmGranted(await canScheduleExactAlarms());
    }
    set({ mealReminders: next });
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateStatus('Checking for updates…');
    const result = await checkForUpdate();
    setCheckingUpdate(false);
    if (result.available) {
      onUpdateFound?.(result);
      setUpdateStatus(
        result.needsApk
          ? 'A new Android app (APK) version is ready. Download and install it.'
          : kind === 'apk'
            ? 'A new Android app update is ready.'
            : 'A new website version is ready. Update now to reload the latest files.'
      );
    } else if (result.reason === 'offline') {
      setUpdateStatus('Could not check while offline.');
    } else if (result.reason === 'dev') {
      setUpdateStatus('Updates are checked on the published website, not the dev server.');
    } else {
      setUpdateStatus('You are on the latest version.');
    }
  };

  const handleApplyUpdate = async () => {
    if (applyingUpdate) return;
    setApplyingUpdate(true);
    if (onApplyUpdate) {
      const result = await onApplyUpdate();
      if (!result?.ok) setApplyingUpdate(false);
      return;
    }
    const result = await applyAppUpdate((status) => {
      if (typeof status === 'string') setUpdateStatus(status);
      else if (status?.text) setUpdateStatus(status.text);
    });
    if (!result?.ok) {
      setApplyingUpdate(false);
      setUpdateStatus(
        result?.error || 'The update could not finish. Check your connection and try again.'
      );
    }
  };

  const handleDownloadApk = (event) => {
    if (downloadingApk) {
      event.preventDefault();
      return;
    }
    setDownloadingApk(true);
    window.setTimeout(() => setDownloadingApk(false), 6000);
  };

  return (
    <div
      className={`fixed inset-0 z-[70] ${closing ? 'pointer-events-none' : ''}`}
      onClick={onClose}
    >
      <div
        className={`absolute inset-x-0 bottom-0 hidden bg-scrim sm:block ${
          closing ? 'scrim-out' : 'animate-scrim-in'
        }`}
        style={{ top: topOffset }}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`absolute inset-x-0 bottom-0 flex w-full origin-top flex-col overflow-hidden bg-paper sm:bottom-auto sm:left-auto sm:mx-0 sm:w-[440px] sm:rounded-b-2xl sm:border-x sm:border-b sm:border-line-strong sm:shadow-[0_28px_48px_-24px_var(--color-drawer-shadow)] ${
          closing ? 'landing-menu-out sm:menu-panel-out' : 'landing-menu sm:menu-panel'
        }`}
        style={{
          top: topOffset,
          maxHeight: `calc(100dvh - ${topOffset}px)`,
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="system-settings-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex flex-none items-center gap-3 border-b border-line bg-panel px-4 py-3">
          <h2 id="system-settings-title" className="ui-title min-w-0 flex-1">
            Menu
          </h2>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
          <section>
            <label htmlFor="profile-name" className="block text-body font-semibold text-ink">
              Profile name
            </label>
            <input
              id="profile-name"
              type="text"
              value={draft.profileName || ''}
              maxLength={30}
              autoComplete="off"
              onChange={(event) => set({ profileName: event.target.value })}
              placeholder="For example: Sam"
              className="ui-input mt-1.5"
            />
            <p className="mt-1.5 text-sm text-ink-mute text-pretty">
              Used in Nib&apos;s greeting. Saved only on this device.
            </p>
          </section>

          <section className="border-t border-line pt-4">
            <ServingsStepper
              value={draft.servings}
              onChange={(servings) => set({ servings })}
            />
          </section>

          <section className="border-t border-line pt-4">
            <label htmlFor="profile-country" className="block text-body font-semibold text-ink">
              Your country
            </label>
            <SelectMenu
              id="profile-country"
              label="Your country"
              className="mt-1.5"
              value={draft.country || ''}
              onChange={(country) => set({ country })}
              searchable
              options={[
                { value: '', label: 'Not set' },
                ...COUNTRIES.map((item) => ({ value: item.name, label: item.name })),
              ]}
            />
            <p className="mt-1.5 text-sm text-ink-mute text-pretty">
              Nib tunes meal ideas, seasonings and cooking style to home cooking
              from your country.
            </p>
          </section>

          <section className="border-t border-line pt-4">
            <h3 className="text-body font-semibold text-ink">Dietary &amp; allergy rules</h3>
            <p className="mb-2 mt-0.5 text-sm text-ink-mute text-pretty">
              Nib, Pip, Pod and Pom respect these in every recipe and randomizer roll.
            </p>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((rule) => {
                const list = Array.isArray(draft.dietary) ? draft.dietary : [];
                const active = list.includes(rule);
                return (
                  <button
                    key={rule}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      set({
                        dietary: active
                          ? list.filter((item) => item !== rule)
                          : [...list, rule],
                      })
                    }
                    className="ui-chip"
                  >
                    {rule}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="border-t border-line pt-4">
            <h3 className="text-body font-semibold text-ink">Kitchen style</h3>
            <p className="mb-2 mt-0.5 text-sm text-ink-mute text-pretty">
              Accordion shows compact text chips. Images shows picture tiles
              inside collapsible groups.
            </p>
            <KitchenStylePicker
              value={draft.kitchenStyle}
              onChange={(kitchenStyle) => set({ kitchenStyle })}
            />
          </section>

          <section className="border-t border-line pt-4">
            <h3 className="text-body font-semibold text-ink">Ask Nib answer mode</h3>
            <p className="mb-2 mt-0.5 text-sm text-ink-mute text-pretty">
              Online uses Tomo Cloud when connected. Offline model uses the
              downloaded Tomo Model on this device.
            </p>
            <div
              role="group"
              aria-label="Answer mode"
              className="grid grid-cols-2 gap-1 rounded-lg border border-line-strong bg-paper p-1"
            >
              {[
                { id: 'online', label: 'Online mode only' },
                { id: 'offline', label: 'Offline model' },
              ].map((option) => {
                const active = draft.chatEngine === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => set({ chatEngine: option.id })}
                    className={`inline-flex min-h-12 items-center justify-center rounded-md px-2 text-center text-sm font-semibold transition-colors sm:min-h-11 ${
                      active
                        ? 'bg-ink text-cream'
                        : 'text-ink-soft hover:bg-panel hover:text-ink'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2.5 border-t border-line pt-4" aria-labelledby="settings-model-title">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 id="settings-model-title" className="text-body font-semibold text-ink">
                Tomo Model size
              </h3>
              <span
                className={`text-label font-bold uppercase tracking-[0.07em] ${
                  tierChanged
                    ? 'text-ink-mute'
                    : cached || modelBusy
                      ? 'text-basil'
                      : modelFailed
                        ? 'text-tomato-deep'
                        : 'text-ink-mute'
                }`}
              >
                {support.phase === 'unsupported'
                  ? support.reason === 'apk-update-needed'
                    ? 'APK update needed'
                    : 'Android APK only'
                  : tierChanged
                    ? 'Save to switch'
                    : loadingModel
                      ? `Loading · ${pct}%`
                      : downloadingModel
                        ? `Downloading · ${pct}%`
                        : cached
                          ? 'Downloaded'
                          : modelFailed
                            ? 'Download failed'
                            : 'Not downloaded'}
              </span>
            </div>
            <p className="text-sm text-ink-mute text-pretty">
              Pick the size before you download. Lite (Pip) is fastest, Balanced (Pod)
              is the everyday mix, and Full (Pom) is smarter but needs more space and memory.
            </p>
            {support.phase !== 'unsupported' && (
              <div role="group" aria-label="Tomo Model size" className="grid gap-2">
                {MODEL_TIERS.map((tier) => {
                  const active = draft.modelTier === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => set({ modelTier: tier.id })}
                      className={`flex min-h-12 items-start gap-3 rounded-lg border-2 px-3 py-2.5 text-left transition-colors ${
                        active ? 'border-ink bg-panel' : 'border-line bg-paper hover:border-line-strong'
                      }`}
                    >
                      <span
                        className={`mt-1 grid size-4 flex-none place-items-center rounded-full border-2 ${
                          active ? 'border-ink' : 'border-tally'
                        }`}
                        aria-hidden="true"
                      >
                        {active && <span className="size-2 rounded-full bg-ink" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <span className="text-sm font-semibold text-ink">
                            {tier.label} · {tier.sizeText}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-sm text-ink-soft text-pretty">
                          {tier.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {support.phase === 'checking' && (
              <p className="flex items-center gap-2 text-sm text-ink-mute" role="status">
                <span className="ui-spinner" aria-hidden="true" />
                Checking this device for the Tomo Model…
              </p>
            )}
            {support.phase === 'unsupported' && (
              <p className="text-sm text-ink-soft text-pretty">
                {support.reason === 'apk-update-needed'
                  ? 'Update to the latest Android app (APK) to use the offline Tomo Model. Online mode still works.'
                  : 'Offline Tomo Model runs natively in the Android app (APK). Online mode works here.'}
              </p>
            )}
            {support.phase === 'ready' && model && (
              <>
                {modelBusy ? (
                  <div role="status" aria-live="polite" className="rounded-lg border border-line-strong bg-panel p-3">
                    <div className="flex items-baseline justify-between gap-3 text-sm font-semibold text-ink">
                      <span className="min-w-0 truncate">
                        {loadingModel ? `Loading ${model.label}…` : `Downloading ${model.label}…`}
                      </span>
                      <span className="tabular">{pct}%</span>
                    </div>
                    <div
                      className="mt-1.5 h-2 overflow-hidden rounded-xs bg-line"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                      aria-label="Tomo Model download progress"
                    >
                      <div
                        className={`h-full rounded-xs bg-basil transition-[width] duration-300 ${
                          pct === 0 ? 'w-full animate-progress-stripe' : ''
                        }`}
                        style={pct > 0 ? { width: `${pct}%` } : undefined}
                      />
                    </div>
                    <p className="mt-1.5 text-sm text-ink-mute text-pretty">
                      {String(
                        dl.text ||
                          (loadingModel
                            ? `Loading ${model.label} into memory…`
                            : 'Keep Tomo open while the model downloads. You can use Tomo once it finishes.')
                      ).slice(0, 160)}
                    </p>
                    <button type="button" onClick={cancel} className="ui-btn-secondary mt-2.5">
                      {loadingModel ? 'Cancel loading' : 'Cancel download'}
                    </button>
                  </div>
                ) : cached ? (
                  <>
                    {tierChanged && (
                      <p className="text-sm text-ink-soft text-pretty" role="status">
                        Save changes first to switch model size.
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 flex-1 text-sm text-ink-soft text-pretty">
                        {model.label} is saved on this device ({model.sizeText}). It works with no internet.
                      </p>
                      <button
                        type="button"
                        onClick={remove}
                        className="ui-btn-secondary text-tomato-deep hover:border-tomato"
                      >
                        <IconTrash width={16} height={16} />
                        Delete model
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {modelFailed && (
                      <div role="alert" className="rounded-lg border border-tomato bg-tomato/5 px-3 py-2.5">
                        <p className="text-sm font-semibold text-tomato-deep">
                          The model could not finish downloading.
                        </p>
                        <p className="mt-0.5 text-sm text-ink-soft text-pretty">
                          {dl.error
                            ? String(dl.error).slice(0, 240)
                            : online
                              ? 'Check your connection and try again.'
                              : 'Connect to the internet and try again.'}
                        </p>
                      </div>
                    )}
                    {tierChanged && (
                      <p className="text-sm text-ink-soft text-pretty" role="status">
                        Save changes first to switch model size, then download here.
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={download}
                        disabled={tierChanged}
                        className="ui-btn-primary"
                      >
                        <IconDownload width={16} height={16} />
                        {modelFailed ? 'Try download again' : `Download ${model.label} · ${model.sizeText}`}
                      </button>
                    </div>
                    {!online && (
                      <p className="text-sm text-ink-mute text-pretty">
                        Connect to the internet for the first download. After that it works offline.
                      </p>
                    )}
                  </>
                )}
              </>
            )}
          </section>

          <ToggleRow
            label="Save recipes Nib writes"
            description="When Nib gives a full recipe, keep a copy in your AI recipes on this device."
            checked={Boolean(draft.learnRecipes)}
            onChange={() => set({ learnRecipes: !draft.learnRecipes })}
          />

          <ToggleRow
            label="Meal reminders"
            description={
              permission === 'unsupported'
                ? 'This device does not support notifications.'
                : permission === 'denied'
                  ? 'Notifications are blocked. Allow them in your browser or Android settings.'
                  : 'Notify at 8:00 AM, 12:30 PM and 6:30 PM for breakfast, lunch and dinner. In the Android app (APK) they still fire when Tomo is closed.'
            }
            checked={Boolean(draft.mealReminders)}
            onChange={toggleReminders}
            disabled={permission === 'unsupported'}
          />

          {native && draft.mealReminders && !exactAlarmGranted && (
            <div role="alert" className="rounded-lg border border-tomato bg-tomato/5 px-3 py-2.5">
              <p className="text-sm font-semibold text-tomato-deep">
                Meal alarms may fire late on this phone.
              </p>
              <p className="mt-0.5 text-sm text-ink-soft text-pretty">
                Allow Tomo to set exact alarms so breakfast, lunch and dinner
                notify on time.
              </p>
              <button
                type="button"
                onClick={openExactAlarmSettings}
                className="ui-btn-secondary mt-2.5"
              >
                Open alarm setting
              </button>
            </div>
          )}

          {!native && (
            <section className="space-y-2 border-t border-line pt-4">
              <h3 className="text-body font-semibold text-ink">Android app (APK)</h3>
              <p className="text-sm text-ink-mute text-pretty">
                You are using {platformName(kind)}. The website works offline in
                your browser and can be installed to your home screen as a PWA.
                The separate Android app (APK) adds native offline AI answers
                (Tomo Model), the Android Back button, and meal alarms when
                Tomo is closed.
              </p>
              <a
                href={APK_URL}
                download
                onClick={handleDownloadApk}
                aria-disabled={downloadingApk}
                className={`ui-btn-primary w-full ${downloadingApk ? 'pointer-events-none opacity-70' : ''}`}
              >
                {downloadingApk ? (
                  <>
                    <span className="ui-spinner" aria-hidden="true" />
                    Downloading…
                  </>
                ) : (
                  <>
                    <IconDownload width={16} height={16} />
                    Download Android APK
                  </>
                )}
              </a>
              <p className="text-meta text-ink-mute text-pretty">
                Free APK, separate from the website. If Android asks, allow
                installs from your browser for this one file.
              </p>
            </section>
          )}

          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="text-body font-semibold text-ink">Offline check</h3>
            <p className="text-sm text-ink-mute text-pretty">
              See what works with no internet on this device and whether you are
              on the website, installed web app (PWA) or Android app (APK).
            </p>
            <button type="button" onClick={onOpenOffline} className="ui-btn-secondary w-full">
              <IconCheckCircle width={16} height={16} />
              Run offline check
            </button>
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="text-body font-semibold text-ink">App updates</h3>
            {updateInfo?.available ? (
              updateInfo.needsApk ? (
                <>
                  <a
                    href={updateInfo.apkUrl || APK_URL}
                    download
                    className="ui-btn-primary w-full"
                  >
                    <IconDownload width={16} height={16} />
                    Download new Android app
                  </a>
                  <p className="text-sm text-ink-mute text-pretty">
                    This update needs Android app changes that cannot be sent
                    over the air. Install the new APK to apply them. Your
                    kitchen, recipes and model stay on this device.
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  disabled={applyingUpdate}
                  onClick={handleApplyUpdate}
                  className="ui-btn-primary w-full disabled:opacity-60"
                >
                  {applyingUpdate && <span className="ui-spinner" aria-hidden="true" />}
                  {applyingUpdate ? 'Updating…' : 'Update now'}
                </button>
              )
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
              <p className="text-sm text-ink-mute text-pretty" role="status">
                {updateStatus}
              </p>
            )}
            <p className="text-sm text-ink-mute text-pretty">
              {kind === 'apk'
                ? 'Android app updates: Tomo downloads the new app files over the air. When an update needs new Android code, it asks you to install a new APK instead. Your kitchen, recipes and model stay on this device.'
                : 'Website updates: Update now reloads the page with the latest files and refreshes the offline copy. Your kitchen and saved recipes stay in this browser.'}
            </p>
            <p className="text-sm text-ink-mute text-pretty">
              Online answers need the latest version and an internet connection.
              Offline mode keeps working with the downloaded model.
            </p>
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="text-body font-semibold text-ink">Backup &amp; restore</h3>
            <p className="text-sm text-ink-mute text-pretty">
              Tomo has no account. Export your kitchen and saved recipes as a
              JSON file before switching phones.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="ui-btn-secondary flex-1"
              >
                <IconDownload width={16} height={16} />
                Export JSON
              </button>
              <label className="ui-btn-secondary flex-1 cursor-pointer text-center">
                Import JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="sr-only"
                />
              </label>
            </div>
            {backupStatus && (
              <p className="text-sm text-ink-mute text-pretty" role="status">
                {backupStatus}
              </p>
            )}
          </section>

          <section className="space-y-2 border-t border-line pt-4">
            <h3 className="text-body font-semibold text-ink">About Tomo</h3>
            {onReplayOnboarding && (
              <button
                type="button"
                onClick={onReplayOnboarding}
                className="ui-btn-secondary w-full"
              >
                Replay setup guide
              </button>
            )}
            <div className="flex flex-wrap gap-x-4">
              <a href="/landing" className="ui-link">
                Tomo website
              </a>
              <a href="/terms?from=app" className="ui-link">
                Terms and Services
              </a>
            </div>
            <p className="text-sm text-ink-mute text-pretty">
              You are using {platformName(kind)}. Tomo has no account. Your
              kitchen, chat, cooked meals and recipes stay on this device.
            </p>
            <p className="text-label font-semibold text-ink-mute" role="status">
              Tomo version {getCurrentVersion()}
            </p>
          </section>

          <p className="border-t border-line pt-3 text-label font-semibold text-ink-mute">
            TOMO — Today&apos;s Original Meal Options
          </p>
        </div>

        <footer className="flex flex-none flex-col gap-2 border-t border-line bg-paper px-4 pt-3 pb-[max(0.75rem,var(--sa-bottom))]">
          {saveError && (
            <p className="text-sm font-semibold text-tomato-deep text-pretty" role="alert">
              {saveError}
            </p>
          )}
          {!dirty && !saveError && (
            <p className="text-sm text-ink-mute">Everything is saved.</p>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving}
            className="ui-btn-primary w-full"
          >
            {saving && <span className="ui-spinner" aria-hidden="true" />}
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </footer>
      </div>
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-line pt-4">
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{label}</p>
        <p className="mt-0.5 text-sm text-ink-mute text-pretty">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={onChange}
        className="ui-toggle"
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
