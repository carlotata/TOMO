import { useEffect, useRef, useState } from 'react';
import { COUNTRIES, guessCountry } from './lib/countries.js';
import { INGREDIENT_MAP, countryStaplesFor, ingredientImage } from './lib/ingredients.js';
import { MODEL_TIERS } from './lib/localModel.js';
import { isNativeApp } from './lib/platform.js';
import { requestNotificationPermission } from './lib/reminders.js';
import KitchenStylePicker from './components/KitchenStylePicker.jsx';
import ServingsStepper from './components/ServingsStepper.jsx';
import { DEFAULT_SERVINGS } from './lib/servings.js';
import SelectMenu from './components/SelectMenu.jsx';
import Nib from './lib/Nib.jsx';
import { useFocusTrap } from './lib/useFocusTrap.js';
import {
  IconArrow,
  IconBack,
  IconCheck,
  IconCloud,
  IconCpu,
  IconGlobe,
  IconKitchen,
} from './lib/icons.jsx';

const SUPPORT_NOTE = {
  'android-only': 'Offline Tomo Model runs natively in the Android app (APK). Online mode works here.',
  'apk-update-needed': 'Update to the latest Android app (APK) for offline AI. Online mode still works here.',
  error: 'Offline Tomo Model is not available on this device. Online mode still works here.',
};

const STARTER_PICKS = [
  'egg',
  'rice',
  'onion',
  'garlic',
  'tomato',
  'chicken',
  'soy sauce',
  'cooking oil',
  'vinegar',
  'salt',
  'black pepper',
  'sugar',
  'butter',
  'milk',
  'bread',
  'potato',
];

const DIETARY_OPTIONS = [
  'Vegetarian',
  'Halal',
  'No pork',
  'Dairy-free',
  'Nut-free',
  'Gluten-free',
];

const STEPS = ['kitchen', 'country', 'style', 'mode'];
const TOTAL_STEPS = STEPS.length;

function StepTally({ step }) {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2" aria-hidden="true">
      {STEPS.map((name, index) => (
        <span
          key={name}
          className={`h-2.5 w-4 rounded-xs border-[1.5px] transition-colors duration-200 sm:w-8 ${
            index <= step
              ? 'border-basil bg-basil'
              : 'border-cream/70 bg-transparent'
          }`}
        />
      ))}
    </div>
  );
}

function StepIcon({ children }) {
  return (
    <span className="grid size-12 place-items-center rounded-xl border border-line bg-panel text-tomato-deep">
      {children}
    </span>
  );
}

// Four-step first-run setup. It covers every Settings choice: name, kitchen
// picks, country, kitchen style with samples, answer mode, model size, saving
// Nib recipes and meal reminders. One-time per onboarding version.
export default function Onboarding({
  modelApi,
  initialTier = 'lite',
  onModelTierChange,
  onFinish,
  onSkip,
  onModelStep,
}) {
  const panelRef = useRef(null);
  const stepRef = useRef(0);
  useFocusTrap(panelRef, true);

  const { support, model, cached } = modelApi;
  const native = isNativeApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [servings, setServings] = useState(DEFAULT_SERVINGS);
  const [country, setCountry] = useState(() => guessCountry());
  const [dietary, setDietary] = useState([]);
  const [picked, setPicked] = useState(() => new Set());
  const [kitchenStyle, setKitchenStyle] = useState('accordion');
  const [mode, setMode] = useState('online');
  const [modelTier, setModelTier] = useState(() =>
    initialTier === 'full'
      ? 'full'
      : initialTier === 'balanced'
        ? 'balanced'
        : 'lite'
  );
  const [learnRecipes, setLearnRecipes] = useState(true);
  const [mealReminders, setMealReminders] = useState(false);
  const [reminderNote, setReminderNote] = useState('');

  stepRef.current = step;

  const offlineSupported = support.phase === 'ready' && Boolean(model);
  const offlineChecked = mode === 'offline' && offlineSupported;
  const stepName = STEPS[step];

  // Android Back and browser Back move one step back instead of leaving.
  useEffect(() => {
    const pushGuard = () => {
      try {
        window.history.pushState(
          { ...(window.history.state || {}), tomoOnboarding: true },
          ''
        );
      } catch {
        // History unavailable.
      }
    };
    pushGuard();
    const onPop = () => {
      if (stepRef.current > 0) {
        setStep((current) => Math.max(0, current - 1));
      }
      pushGuard();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      if (window.history.state && window.history.state.tomoOnboarding) {
        try {
          window.history.back();
        } catch {
          // History unavailable.
        }
      }
    };
  }, []);

  // Move focus to the step panel so screen readers read the new step.
  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, [step]);

  // Ask App to check WebGPU only when the model step opens.
  useEffect(() => {
    if (stepName === 'mode') onModelStep?.();
  }, [stepName, onModelStep]);

  // Let App check the model size picked in this step so the cached state and
  // download belong to the selected size.
  useEffect(() => {
    onModelTierChange?.(modelTier);
  }, [modelTier, onModelTierChange]);

  // Keep the workspace behind the guide from scrolling under it.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const togglePick = (id) => {
    setPicked((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleReminders = async () => {
    if (mealReminders) {
      setMealReminders(false);
      setReminderNote('');
      return;
    }
    const result = await requestNotificationPermission();
    if (result === 'granted') {
      setMealReminders(true);
      setReminderNote('On. You can change this later in Menu.');
    } else {
      setMealReminders(false);
      setReminderNote(
        result === 'denied'
          ? 'Notifications are blocked. You can allow them later in your settings.'
          : 'This device does not support notifications.'
      );
    }
  };

  const next = () => {
    if (step < TOTAL_STEPS - 1) {
      setStep((current) => current + 1);
      return;
    }
    const cleanName = name.trim().slice(0, 30);
    const wantsOffline = mode === 'offline' && offlineSupported;
    onFinish({
      profileName: cleanName,
      servings,
      country,
      dietary,
      chatEngine: wantsOffline ? 'offline' : 'online',
      kitchenStyle,
      modelTier: offlineSupported ? modelTier : 'lite',
      learnRecipes,
      mealReminders,
      downloadNow: wantsOffline && !cached,
      starterHave: [...picked],
    });
  };

  const back = () => setStep((current) => Math.max(0, current - 1));

  const primaryLabel =
    step < TOTAL_STEPS - 1
      ? 'Continue'
      : offlineChecked && !cached
        ? 'Download and start cooking'
        : 'Start cooking';

  return (
    <div className="fixed inset-0 z-[95] flex flex-col bg-paper">
      <header className="on-tomato flex-none bg-tomato pt-safe text-cream">
        <div className="ui-page mx-auto flex max-w-[620px] items-center justify-between gap-2 py-2.5 sm:gap-3 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <span className="grid size-10 flex-none place-items-center rounded-lg bg-cream sm:size-9">
              <Nib size={32} title="Nib, the Tomo kitchen sprite" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-title font-extrabold uppercase leading-none tracking-[0.02em] text-cream">
                Tomo
              </p>
              <p className="mt-0.5 whitespace-nowrap text-label font-semibold text-cream-soft">
                Step {step + 1} of {TOTAL_STEPS}
              </p>
            </div>
          </div>
          <div className="flex flex-none items-center gap-2 sm:gap-3">
            <StepTally step={step} />
            <button
              type="button"
              onClick={onSkip}
              className="min-h-11 rounded-lg border border-cream/60 px-2.5 text-sm font-semibold text-cream transition-colors hover:bg-cream hover:text-tomato-deep sm:px-3"
            >
              Skip
            </button>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-title"
          className="ui-page mx-auto flex max-w-[620px] flex-col py-5 outline-none sm:py-8"
        >
          <p className="sr-only" aria-live="polite">
            Step {step + 1} of {TOTAL_STEPS}
          </p>

          {stepName === 'kitchen' && (
            <div key="kitchen" className="animate-fade-up">
              <div className="flex items-start gap-3.5">
                <span className="ui-avatar size-16 flex-none rounded-2xl sm:size-20">
                  <Nib size={52} mood="happy" />
                </span>
                <div className="min-w-0">
                  <h1
                    id="onboarding-title"
                    className="font-display text-hero-sm font-extrabold uppercase leading-[0.95] tracking-[0.015em] text-ink text-balance sm:text-hero"
                  >
                    Cook from what you have
                  </h1>
                  <p className="mt-2 max-w-[48ch] text-body text-ink-soft text-pretty">
                    Hi, I am Nib. Tap a few things in your kitchen now. I will
                    roll a meal style and write dinner around them. Takes about
                    a minute.
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="onboarding-name" className="ui-label">
                  What should I call you? (optional)
                </label>
                <input
                  id="onboarding-name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={30}
                  autoComplete="off"
                  placeholder="For example: Alex"
                  className="ui-input mt-1.5"
                />
              </div>

              <div className="mt-5">
                <ServingsStepper value={servings} onChange={setServings} />
              </div>

              <fieldset className="mt-5 border-0 p-0">
                <legend className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="ui-label">Tick what you have</span>
                  <span className="text-label font-semibold text-ink-mute" role="status">
                    {picked.size === 0
                      ? 'Optional · tap any'
                      : `${picked.size} picked`}
                  </span>
                </legend>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {STARTER_PICKS.map((id) => {
                    const item = INGREDIENT_MAP[id];
                    const active = picked.has(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => togglePick(id)}
                        className={`relative flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-lg border px-1.5 py-2 text-center transition-colors active:scale-[0.98] ${
                          active
                            ? 'border-basil bg-basil-tint shadow-[inset_0_0_0_1px_var(--color-basil)] hover:bg-basil-tint-hover'
                            : 'border-line-strong bg-paper hover:border-ink'
                        }`}
                      >
                        <span className="relative grid size-12 place-items-center">
                          <img
                            src={ingredientImage(id)}
                            alt=""
                            loading="lazy"
                            draggable="false"
                            className="size-12 flex-none select-none object-contain"
                          />
                        </span>
                        <span
                          className={`text-[12px] font-semibold leading-tight ${
                            active ? 'text-ink' : 'text-ink-soft'
                          }`}
                        >
                          {item?.name || id}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <p className="mt-3 flex items-start gap-2 text-sm text-ink-mute text-pretty">
                <IconKitchen width={16} height={16} className="mt-0.5 flex-none" />
                Salt, pepper, vinegar, cooking oil, soy sauce, garlic and onion
                are handy basics. You can tick more in Kitchen any time.
              </p>
            </div>
          )}

          {stepName === 'country' && (
            <div key="country" className="animate-fade-up">
              <StepIcon>
                <IconGlobe width={24} height={24} />
              </StepIcon>
              <h1
                id="onboarding-title"
                className="mt-4 font-display text-hero-sm font-extrabold uppercase leading-[0.95] tracking-[0.015em] text-ink text-balance sm:text-hero"
              >
                Where are you cooking?
              </h1>
              <p className="mt-2 max-w-[48ch] text-body text-ink-soft text-pretty">
                Nib tunes meal ideas, seasonings and cooking style to home
                cooking from your country. You can change this later in Menu.
              </p>

              <label htmlFor="onboarding-country" className="ui-label mt-6 block">
                Your country
              </label>
              <SelectMenu
                id="onboarding-country"
                label="Your country"
                className="mt-1.5"
                value={country}
                onChange={setCountry}
                searchable
                options={[
                  { value: '', label: 'Not set' },
                  ...COUNTRIES.map((item) => ({ value: item.name, label: item.name })),
                ]}
              />

              {countryStaplesFor(country).length > 0 && (
                <fieldset className="mt-5 border-0 p-0">
                  <legend className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="flex items-center gap-2 ui-label">
                      Local staples · {country}
                      <span className="rounded bg-basil-tint px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.07em] text-basil-deep">
                        Home
                      </span>
                    </span>
                    <span className="text-label font-semibold text-ink-mute">
                      Tap any you keep on hand
                    </span>
                  </legend>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {countryStaplesFor(country).map((item) => {
                      const active = picked.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => togglePick(item.id)}
                          className={`relative flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-lg border px-1.5 py-2 text-center transition-colors active:scale-[0.98] ${
                            active
                              ? 'border-basil bg-basil-tint shadow-[inset_0_0_0_1px_var(--color-basil)] hover:bg-basil-tint-hover'
                              : 'border-line-strong bg-paper hover:border-ink'
                          }`}
                        >
                          <img
                            src={ingredientImage(item.id)}
                            alt=""
                            loading="lazy"
                            draggable="false"
                            className="size-12 flex-none select-none object-contain"
                          />
                          <span
                            className={`text-[12px] font-semibold leading-tight ${
                              active ? 'text-ink' : 'text-ink-soft'
                            }`}
                          >
                            {item.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              <fieldset className="mt-5 border-0 p-0">
                <legend className="ui-label">Dietary &amp; allergy rules (optional)</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DIETARY_OPTIONS.map((rule) => {
                    const active = dietary.includes(rule);
                    return (
                      <button
                        key={rule}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setDietary((prev) =>
                            active ? prev.filter((r) => r !== rule) : [...prev, rule]
                          )
                        }
                        className="ui-chip"
                      >
                        {rule}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-4 rounded-xl border border-line-strong bg-panel p-4">
                <p className="ui-label">What changes</p>
                <ul className="mt-2 list-none space-y-2 border-t border-line p-0 pt-2 text-sm text-ink-soft">
                  <li className="flex items-start gap-2">
                    <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                    {country
                      ? `Meal ideas lean toward home cooking from ${country}.`
                      : 'Pick a country for ideas that fit your home cooking.'}
                  </li>
                  <li className="flex items-start gap-2">
                    <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                    Seasonings and techniques match what you cook locally.
                  </li>
                  <li className="flex items-start gap-2">
                    <IconCheck width={14} height={14} className="mt-1 flex-none text-basil" />
                    The randomizer rolls a style that works with your list.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {stepName === 'style' && (
            <div key="style" className="animate-fade-up">
              <StepIcon>
                <IconKitchen width={24} height={24} />
              </StepIcon>
              <h1
                id="onboarding-title"
                className="mt-4 font-display text-hero-sm font-extrabold uppercase leading-[0.95] tracking-[0.015em] text-ink text-balance sm:text-hero"
              >
                How should your kitchen look?
              </h1>
              <p className="mt-2 max-w-[48ch] text-body text-ink-soft text-pretty">
                Both show the same ingredients. Tap the sample you like best.
                You can change it later in Menu.
              </p>

              <div className="mt-5">
                <KitchenStylePicker
                  value={kitchenStyle}
                  onChange={setKitchenStyle}
                />
              </div>

              <div className="mt-4 rounded-xl border border-line-strong bg-panel p-4">
                <p className="text-sm font-semibold text-ink">
                  {kitchenStyle === 'images'
                    ? 'Images: picture tiles tucked inside collapsible groups.'
                    : 'Accordion: compact text chips in collapsible groups.'}
                </p>
                <p className="mt-1 text-sm text-ink-mute text-pretty">
                  Pair it with Ask Nib when you want a meal from what you ticked.
                  Your picks from step 1 are already saved.
                </p>
              </div>
            </div>
          )}

          {stepName === 'mode' && (
            <div key="mode" className="animate-fade-up">
              <StepIcon>
                <IconCloud width={24} height={24} />
              </StepIcon>
              <h1
                id="onboarding-title"
                className="mt-4 font-display text-hero-sm font-extrabold uppercase leading-[0.95] tracking-[0.015em] text-ink text-balance sm:text-hero"
              >
                How should Nib answer?
              </h1>
              <p className="mt-2 max-w-[48ch] text-body text-ink-soft text-pretty">
                Pick where Nib writes its answers. You can switch later in Menu
                or Chat settings.
              </p>

              {((support.phase === 'idle' || support.phase === 'checking') ||
                modelApi.downloadState.phase === 'downloading' ||
                modelApi.downloadState.phase === 'loading') && (
                <div
                  className="mt-4 flex items-center gap-3 rounded-xl border border-line-strong bg-panel p-3"
                  role="status"
                  aria-live="polite"
                >
                  <span className="nib-bob flex-none">
                    <Nib size={34} mood="think" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">
                      {modelApi.downloadState.phase === 'loading'
                        ? 'Loading the Tomo Model…'
                        : modelApi.downloadState.phase === 'downloading'
                          ? 'Downloading the Tomo Model…'
                          : 'Checking this device for offline answers…'}
                    </p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-xs bg-line">
                      <div
                        className={`h-full rounded-xs bg-basil ${
                          modelApi.downloadState.phase === 'downloading' ||
                          modelApi.downloadState.phase === 'loading'
                            ? ''
                            : 'w-1/2 animate-progress-stripe'
                        }`}
                        style={
                          modelApi.downloadState.phase === 'downloading' ||
                          modelApi.downloadState.phase === 'loading'
                            ? {
                                width: `${Math.round(
                                  Math.min(1, Math.max(0, modelApi.downloadState.progress || 0)) * 100
                                )}%`,
                              }
                            : undefined
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              <fieldset className="mt-4 border-0 p-0">
                <legend className="sr-only">Answer mode</legend>
                <div className="grid gap-2.5">
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-colors sm:p-4 ${
                      mode === 'online'
                        ? 'border-ink bg-panel'
                        : 'border-line bg-paper hover:border-line-strong'
                    }`}
                  >
                    <input
                      type="radio"
                      name="onboarding-mode"
                      value="online"
                      checked={mode === 'online'}
                      onChange={() => setMode('online')}
                      className="mt-1 size-4 flex-none accent-[#16211b]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-body font-semibold text-ink">
                        <IconCloud width={18} height={18} className="flex-none text-tomato-deep" />
                        Online mode only
                      </span>
                      <span className="mt-1 block text-sm text-ink-soft text-pretty">
                        Nib uses Tomo Cloud when you are online. No download.
                        Works on the web and in the Android app.
                      </span>
                    </span>
                  </label>

                  <label
                    className={`flex items-start gap-3 rounded-xl border-2 p-3.5 transition-colors sm:p-4 ${
                      !offlineSupported
                        ? 'cursor-not-allowed border-line bg-panel opacity-70'
                        : mode === 'offline'
                          ? 'cursor-pointer border-ink bg-panel'
                          : 'cursor-pointer border-line bg-paper hover:border-line-strong'
                    }`}
                  >
                    <input
                      type="radio"
                      name="onboarding-mode"
                      value="offline"
                      checked={mode === 'offline'}
                      disabled={!offlineSupported}
                      onChange={() => setMode('offline')}
                      className="mt-1 size-4 flex-none accent-[#16211b]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-body font-semibold text-ink">
                        <IconCpu width={18} height={18} className="flex-none text-basil" />
                        Download offline Tomo Model
                      </span>
                      <span className="mt-1 block text-sm text-ink-soft text-pretty">
                        {support.phase === 'idle' || support.phase === 'checking'
                          ? 'Checking this device…'
                          : offlineSupported
                            ? `${model.label} · ${model.sizeText} one-time download. Works with no internet after that. Keep Tomo open while it downloads.`
                            : SUPPORT_NOTE[support.reason] || SUPPORT_NOTE.error}
                      </span>
                      {offlineChecked && cached && (
                        <span className="mt-1 block text-label font-bold uppercase tracking-[0.07em] text-basil">
                          Already downloaded on this device
                        </span>
                      )}
                    </span>
                  </label>
                </div>
              </fieldset>

              {offlineSupported && (
                <fieldset className="mt-4 border-0 p-0">
                  <legend className="ui-label">Model size</legend>
                  <div className="mt-2 grid gap-2">
                    {MODEL_TIERS.map((tier) => {
                      const active = modelTier === tier.id;
                      return (
                        <label
                          key={tier.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 transition-colors ${
                            active
                              ? 'border-ink bg-panel'
                              : 'border-line bg-paper hover:border-line-strong'
                          }`}
                        >
                          <input
                            type="radio"
                            name="onboarding-tier"
                            value={tier.id}
                            checked={active}
                            onChange={() => setModelTier(tier.id)}
                            className="mt-1 size-4 flex-none accent-[#16211b]"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-ink">
                              {tier.label} · {tier.sizeText}
                            </span>
                            <span className="mt-0.5 block text-sm text-ink-soft text-pretty">
                              {tier.description}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-sm text-ink-mute text-pretty">
                    {offlineChecked && !cached
                      ? 'The download starts when you finish setup. Keep Tomo open while it downloads. You can cancel it in Menu or Chat settings.'
                      : 'You can change the size and download later in Menu or Chat settings.'}
                  </p>
                </fieldset>
              )}

              <div className="mt-5 space-y-3 border-t border-line pt-4">
                <SwitchRow
                  label="Save recipes Nib writes"
                  description="Keep a copy of full recipes Nib writes in your AI recipes."
                  checked={learnRecipes}
                  onChange={() => setLearnRecipes((value) => !value)}
                />
                <SwitchRow
                  label="Meal reminders"
                  description="Breakfast at 8:00 AM, lunch at 12:30 PM, dinner at 6:30 PM."
                  checked={mealReminders}
                  onChange={toggleReminders}
                />
                {reminderNote && (
                  <p className="text-sm text-ink-mute text-pretty" role="status">
                    {reminderNote}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <footer className="flex-none border-t border-line bg-paper px-4 pt-3 pb-[max(0.75rem,var(--sa-bottom))]">
        <div className="mx-auto flex max-w-[620px] items-center gap-2">
          {step > 0 && (
            <button type="button" onClick={back} className="ui-btn-secondary flex-none">
              <IconBack width={16} height={16} />
              Back
            </button>
          )}
          <button type="button" onClick={next} className="ui-btn-primary min-w-0 flex-1">
            <span className="truncate">{primaryLabel}</span>
            {step < TOTAL_STEPS - 1 && <IconArrow width={16} height={16} className="flex-none" />}
          </button>
        </div>
      </footer>
    </div>
  );
}

function SwitchRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{label}</p>
        <p className="mt-0.5 text-sm text-ink-mute text-pretty">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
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
