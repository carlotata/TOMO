import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRY_STAPLE_MAP, INGREDIENT_MAP } from './lib/ingredients.js';
import { clampServings } from './lib/servings.js';
import { applyAppUpdate, checkForUpdate, getCurrentVersion } from './lib/updater.js';
import {
  deleteLearnedRecipe,
  getSetting,
  loadLearnedRecipes,
  loadMessages,
  newId,
  normalizePrefs,
  ONBOARDING_VERSION,
  saveLearnedRecipe,
} from './lib/db.js';
import { useCookedLog } from './lib/useCookedLog.js';
import { useDailyIdeas } from './lib/useDailyIdeas.js';
import { useLocalModel } from './lib/useLocalModel.js';
import { useNibChat } from './lib/useNibChat.js';
import { usePantry } from './lib/usePantry.js';
import { usePrefs } from './lib/usePrefs.js';
import { useOnlineStatus } from './lib/useOnlineStatus.js';
import { scheduleMealReminders } from './lib/reminders.js';
import { scoreRecipes } from './lib/scoreRecipes.js';
import { resumeCookTimer } from './lib/cookTimer.js';
import { isNativeApp } from './lib/platform.js';
import { nibCharacter, nibVariantFor } from './lib/characters.js';
import DownloadConfirm from './components/DownloadConfirm.jsx';
const ChatPanel = lazy(() => import('./lib/ChatPanel.jsx'));
const SystemSettings = lazy(() => import('./lib/SystemSettings.jsx'));
const OfflineDialog = lazy(() => import('./lib/OfflineCheck.jsx'));
import Nib from './lib/Nib.jsx';
import Splash, { dismissBootSplash } from './lib/Splash.jsx';
const loadOnboarding = () => import('./Onboarding.jsx');
const Onboarding = lazy(loadOnboarding);
// Warm the overlay chunks after first paint so the first tap opens at once,
// without making boot wait for them.
function preloadOverlayChunks() {
  import('./lib/SystemSettings.jsx').catch(() => {});
  import('./lib/ChatPanel.jsx').catch(() => {});
  import('./components/RecipeDrawer.jsx').catch(() => {});
  import('./components/QuickActions.jsx').catch(() => {});
  import('./components/ConfirmDialog.jsx').catch(() => {});
  import('./components/RecipeEditor.jsx').catch(() => {});
  import('./components/Randomizer.jsx').catch(() => {});
  import('./lib/OfflineCheck.jsx').catch(() => {});
}
const KitchenPanel = lazy(() => import('./components/KitchenPanel.jsx'));
const Randomizer = lazy(() => import('./components/Randomizer.jsx'));
const RecipeList = lazy(() => import('./components/RecipeList.jsx'));
const RecipeDrawer = lazy(() => import('./components/RecipeDrawer.jsx'));
const RecipeEditor = lazy(() => import('./components/RecipeEditor.jsx'));
const ConfirmDialog = lazy(() => import('./components/ConfirmDialog.jsx'));
const QuickActions = lazy(() => import('./components/QuickActions.jsx'));
import { IconArrow, IconChat, IconKitchen, IconList, IconMenu } from './lib/icons.jsx';

const TAB_KEY = 'tomo:mobile-tab';
const CHAT_OPEN_KEY = 'tomo:chat-open';
const ACTIVE_RECIPE_KEY = 'tomo:active-recipe';
const ACCENTS = ['#ffe7da', '#eaf3ec', '#f2f4ef'];

const RANDOM_STYLES = [
  'stir-fry',
  'soup',
  'curry',
  'one-pot braise',
  'traybake',
  'rice bowl',
  'noodle bowl',
  'wrap or taco',
  'omelette',
  'fried rice',
  'pasta',
  'sandwich or toast',
  'grill',
  'salad',
  'porridge',
  'stew',
];

const NAV = [
  { id: 'kitchen', label: 'Kitchen', Icon: IconKitchen },
  { id: 'recipes', label: 'Recipes', Icon: IconList },
  { id: 'ask', label: 'Ask Nib', Icon: IconChat },
];

const STARTERS_PANTRY = [
  'What can I cook now?',
  'Something quick and filling',
  'Use up eggs and rice',
  'What can I swap for cream?',
];

const STARTERS_EMPTY = [
  'What should I cook tonight?',
  'Something quick and filling',
  'Best breakfast for dinner',
  'What can I swap for cream?',
];

function readSession(key, fallback) {
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeSession(key, value) {
  try {
    if (value === null || value === undefined) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Session storage can be blocked. The app still works for this visit.
  }
}

function decorateRecipe(recipe) {
  if (
    !recipe ||
    typeof recipe !== 'object' ||
    typeof recipe.id !== 'string' ||
    !recipe.id ||
    typeof recipe.title !== 'string' ||
    !Array.isArray(recipe.ingredients) ||
    !Array.isArray(recipe.steps)
  ) {
    return null;
  }
  const source =
    recipe.source === 'tomo' || recipe.source === 'own'
      ? recipe.source
      : recipe.id.startsWith('learned-') || recipe.learnedAt
        ? 'tomo'
        : 'own';
  return {
    ...recipe,
    source,
    emoji: '',
    accent: recipe.accent || ACCENTS[0],
  };
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const {
    have,
    haveRef,
    customItems,
    customItemsRef,
    addedAt,
    toggle,
    clearAll,
    addCustomItem,
    removeCustomItem,
    pickStarterStaples,
    addItems,
  } = usePantry();
  const { cookedLog, cookedIds, markRecipeCooked, dropCooked } = useCookedLog();
  const { prefs, prefsRef, applyPrefs, updatePrefs } = usePrefs();
  const activeVariant = nibVariantFor(prefs);
  const activeChar = nibCharacter(activeVariant);
  const [quickRecipeId, setQuickRecipeId] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [deletingRecipe, setDeletingRecipe] = useState(false);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [updateProgress, setUpdateProgress] = useState(null);
  const [updateError, setUpdateError] = useState('');
  const [onboardingModelStep, setOnboardingModelStep] = useState(false);
  const [activeId, setActiveId] = useState(() => {
    const saved = readSession(ACTIVE_RECIPE_KEY, null);
    return typeof saved === 'string' && saved ? saved : null;
  });
  const [mobileTab, setMobileTab] = useState(() =>
    readSession(TAB_KEY, 'kitchen') === 'recipes' ? 'recipes' : 'kitchen'
  );
  const [chatOpen, setChatOpen] = useState(
    () => readSession(CHAT_OPEN_KEY, false) === true
  );
  const [chatSheet, setChatSheet] = useState(null);
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [downloadConfirm, setDownloadConfirm] = useState(false);
  const [systemOpen, setSystemOpen] = useState(false);
  const [systemClosing, setSystemClosing] = useState(false);
  const [randomizerOpen, setRandomizerOpen] = useState(false);
  const [offlineMounted, setOfflineMounted] = useState(false);
  const [editorMounted, setEditorMounted] = useState(false);
  const [randomizerMounted, setRandomizerMounted] = useState(false);
  const [learned, setLearned] = useState([]);
  const [recipeDraft, setRecipeDraft] = useState(null);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);

  const nameOf = useCallback(
    (id, customList = customItems) =>
      (customList || []).find((item) => item.id === id)?.name ||
      INGREDIENT_MAP[id]?.name ||
      COUNTRY_STAPLE_MAP[id]?.name ||
      id,
    [customItems]
  );

  const online = useOnlineStatus();
  const {
    messages,
    loadChat,
    generating,
    genState,
    ask,
    retry,
    continueAnswer,
    stop,
    clearChat,
  } = useNibChat({ prefsRef, haveRef, customItemsRef, online, nameOf, updatePrefs });
  // Stable indirection so memoized panels do not re-render when the chat
  // callbacks are rebuilt on every streamed token.
  const askRef = useRef(ask);
  askRef.current = ask;

  const onboardingOpen =
    hydrated && (prefs.onboardingVersion !== ONBOARDING_VERSION || !prefs.onboarded);

  const rawModelApi = useLocalModel(
    prefs.chatEngine === 'offline' || onboardingModelStep,
    prefs.chatEngine === 'offline' && !onboardingOpen
  );
  // Downloads on Android first open a confirm dialog that shows whether
  // notifications are on or off. Web starts at once.
  const requestDownload = useCallback(() => {
    if (!isNativeApp()) {
      rawModelApi.download();
      return;
    }
    setDownloadConfirm(true);
  }, [rawModelApi]);
  const modelApi = { ...rawModelApi, download: requestDownload };
  const startDownloadNow = () => {
    setDownloadConfirm(false);
    rawModelApi.download();
  };

  const { ideas, ideasLoading, ideasError, fetchIdeas } = useDailyIdeas({
    enabled: hydrated && !onboardingOpen,
    // Fill ideas automatically only in Online mode while connected. Offline
    // fills them on tap so the model is not busy when the cook opens chat.
    auto: prefs.chatEngine !== 'offline' && online,
    prefsRef,
    haveRef,
    customItemsRef,
    online,
    nameOf,
  });
  const fetchIdeasRef = useRef(fetchIdeas);
  fetchIdeasRef.current = fetchIdeas;
  const requestIdeas = useCallback(() => fetchIdeasRef.current(), []);

  const learnedRef = useRef([]);
  const lastTabRef = useRef(mobileTab === 'recipes' ? 'recipes' : 'kitchen');
  const historyPushedRef = useRef(
    Boolean(window.history.state && window.history.state.tomoOverlay)
  );
  const systemCloseTimerRef = useRef(null);
  const overlayRef = useRef({});
  const closeTopLayerRef = useRef(null);
  const chatInputRef = useRef(null);
  const chatCloseRef = useRef(null);
  const chatScrollRef = useRef(null);
  const headerRef = useRef(null);
  const resultsRef = useRef(null);

  // Keep the current phone tab, open chat and open recipe across reloads.
  useEffect(() => {
    writeSession(TAB_KEY, mobileTab);
  }, [mobileTab]);

  useEffect(() => {
    writeSession(CHAT_OPEN_KEY, chatOpen);
  }, [chatOpen]);

  useEffect(() => {
    writeSession(ACTIVE_RECIPE_KEY, activeId);
  }, [activeId]);

  useEffect(() => {
    if (hydrated && activeId && !learned.some((recipe) => recipe.id === activeId)) {
      setActiveId(null);
    }
  }, [hydrated, learned, activeId]);

  useEffect(() => () => window.clearTimeout(systemCloseTimerRef.current), []);

  const commitLearned = (nextList) => {
    const clean = (Array.isArray(nextList) ? nextList : [])
      .map(decorateRecipe)
      .filter(Boolean);
    learnedRef.current = clean;
    setLearned(clean);
  };

  // Boot splash: a short floor so the mascot frame is readable. Fonts do not
  // block the splash; the metric fallbacks keep the swap calm.
  useEffect(() => {
    const timer = window.setTimeout(() => setBooting(false), 200);
    return () => window.clearTimeout(timer);
  }, []);

  // The inline #boot-splash in index.html stays up until the first real
  // screen (onboarding or workspace) is ready.
  useEffect(() => {
    if (!booting && hydrated) dismissBootSplash();
  }, [booting, hydrated]);

  // Load the saved chat, learned recipes and settings. Nothing shows until
  // this finishes, so returning cooks never see the first-run screen flash.
  useEffect(() => {
    let alive = true;
    (async () => {
      const [storedMessages, storedPrefs, storedLearned] = await Promise.all([
        loadMessages('main'),
        getSetting('prefs', null),
        loadLearnedRecipes(),
      ]);
      if (!alive) return;
      loadChat(storedMessages);
      commitLearned(storedLearned);
      const nextPrefs = normalizePrefs(storedPrefs);
      applyPrefs(nextPrefs);
      scheduleMealReminders(Boolean(nextPrefs.mealReminders));
      setHydrated(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Resume a cooking timer that was running when the app closed.
  useEffect(() => {
    resumeCookTimer();
  }, []);

  // Measure the header so the drop-down menu can hang right under it. The
  // workspace mounts only after onboarding closes, so measure again then.
  useEffect(() => {
    const node = headerRef.current;
    if (!node) return undefined;
    const measure = () => setHeaderHeight(node.offsetHeight);
    measure();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(node);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [hydrated, booting, onboardingOpen, systemOpen]);

  // Check for app updates on load, when the connection returns, when the app
  // comes back to the foreground, and every 5 minutes while visible online.
  useEffect(() => {
    let alive = true;
    const run = async () => {
      if (navigator.onLine === false) return;
      const result = await checkForUpdate();
      if (alive && result.available) setUpdateInfo(result);
    };
    run();
    const onOnline = () => run();
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') run();
    }, 5 * 60 * 1000);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Only recipes the cook added or Nib saved. There is no built-in recipe set.
  const allRecipes = learned;
  const active = useMemo(
    () => allRecipes.find((recipe) => recipe.id === activeId) || null,
    [allRecipes, activeId]
  );
  const pendingRecipe = useMemo(
    () => allRecipes.find((recipe) => recipe.id === pendingDeleteId) || null,
    [allRecipes, pendingDeleteId]
  );
  const quickRecipe = useMemo(
    () => allRecipes.find((recipe) => recipe.id === quickRecipeId) || null,
    [allRecipes, quickRecipeId]
  );

  const hasAnything = have.size > 0;
  const ranked = useMemo(() => scoreRecipes(allRecipes, have), [allRecipes, have]);
  const readyCount = useMemo(
    () => (hasAnything ? ranked.filter((recipe) => recipe.missing.length === 0).length : 0),
    [ranked, hasAnything]
  );
  const topReady = useMemo(
    () => (hasAnything ? ranked.find((recipe) => recipe.missing.length === 0) || null : null),
    [ranked, hasAnything]
  );
  const closest = hasAnything ? ranked[0] || null : null;
  const cookedCount = useMemo(
    () => allRecipes.filter((recipe) => cookedIds.has(recipe.id)).length,
    [allRecipes, cookedIds]
  );
  const savedIds = useMemo(() => new Set(learned.map((recipe) => recipe.id)), [learned]);

  useEffect(() => {
    if (!onboardingOpen) setOnboardingModelStep(false);
  }, [onboardingOpen]);
  // Start the onboarding chunk while the splash is still up on first run.
  useEffect(() => {
    if (onboardingOpen) loadOnboarding();
  }, [onboardingOpen]);

  // Keep closed overlay chunks out of boot, then warm them once the app is idle.
  useEffect(() => {
    if (offlineOpen) setOfflineMounted(true);
  }, [offlineOpen]);
  useEffect(() => {
    if (recipeDraft) setEditorMounted(true);
  }, [recipeDraft]);
  useEffect(() => {
    if (randomizerOpen) setRandomizerMounted(true);
  }, [randomizerOpen]);
  useEffect(() => {
    if (booting || !hydrated) return undefined;
    const run = () => preloadOverlayChunks();
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(run, 1200);
    return () => window.clearTimeout(id);
  }, [booting, hydrated]);
  const requestModelStep = useCallback(() => setOnboardingModelStep(true), []);
  const anyDismissible = Boolean(
    downloadConfirm ||
    pendingDeleteId ||
      recipeDraft ||
      quickRecipeId ||
      activeId ||
      chatOpen ||
      systemOpen ||
      offlineOpen ||
      randomizerOpen
  );
  const anyOverlay = anyDismissible || onboardingOpen;

  const goRecipes = () => {
    lastTabRef.current = 'recipes';
    setMobileTab('recipes');
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => {
      if (resultsRef.current) resultsRef.current.scrollTop = 0;
    });
  };

  const goKitchen = useCallback(() => {
    lastTabRef.current = 'kitchen';
    setMobileTab('kitchen');
    window.scrollTo(0, 0);
  }, []);

  const onRecipeLongPress = useCallback((recipe) => setQuickRecipeId(recipe.id), []);

  const skipToRecipes = (event) => {
    event.preventDefault();
    lastTabRef.current = 'recipes';
    setMobileTab('recipes');
    setChatOpen(false);
    setChatSheet(null);
    window.requestAnimationFrame(() => {
      const node = resultsRef.current || document.getElementById('results');
      if (!node) return;
      if (window.matchMedia('(min-width: 1024px)').matches) {
        node.scrollTop = 0;
        window.scrollTo(0, 0);
      } else {
        node.scrollIntoView({ block: 'start' });
      }
      node.focus({ preventScroll: true });
    });
  };

  const closeChat = () => {
    setChatOpen(false);
    setChatSheet(null);
    setMobileTab(lastTabRef.current);
  };

  const handleNav = (id) => {
    if (systemOpen) {
      setSystemOpen(false);
      setSystemClosing(false);
    }
    if (id === 'ask') {
      setChatOpen(true);
      setChatSheet(null);
      return;
    }
    lastTabRef.current = id;
    setChatOpen(false);
    setChatSheet(null);
    setMobileTab(id);
    window.scrollTo(0, 0);
  };

  const openAsk = useCallback(() => {
    setChatOpen(true);
    setChatSheet(null);
  }, []);

  const openRandomizer = useCallback(() => setRandomizerOpen(true), []);

  const askWithKitchen = useCallback(() => {
    openAsk();
    if (haveRef.current.size > 0) askRef.current('What can I cook now?');
  }, [openAsk]);

  const randomizeMeal = useCallback(
    (rawList) => {
      const typed = String(rawList || '').trim().slice(0, 600);
      const names = [...haveRef.current].map((id) => nameOf(id, customItemsRef.current));
      const list = typed || names.join(', ');
      if (!list) return;
      const styles = RANDOM_STYLES;
      const style = styles[Math.floor(Math.random() * styles.length)];
      const prompt = `Randomizer: pick one meal using ONLY these ingredients I have (plus water): ${list}. Prefer a ${style} style if it fits these ingredients; otherwise pick a style that fits without adding unlisted ingredients. Surprise me.`;
      setRandomizerOpen(false);
      openAsk();
      askRef.current(prompt, { randomStyle: style });
    },
    [nameOf, openAsk]
  );

  const randomizeSaved = () => {
    const all = learnedRef.current || [];
    if (all.length === 0) return;
    const ready =
      haveRef.current.size > 0
        ? scoreRecipes(all, haveRef.current).filter((recipe) => recipe.missing.length === 0)
        : [];
    const source = ready.length > 0 ? ready : all;
    const pool = [...source].sort(() => Math.random() - 0.5);
    setRandomizerOpen(false);
    setActiveId(pool[0].id);
  };

  const useIdea = useCallback(
    (idea) => {
      if (!idea) return;
      openAsk();
      askRef.current(
        `Give me a full recipe for ${idea.title}.${idea.serves ? ` It serves ${idea.serves}.` : ''} Use what I have where possible. Include amounts, times and what to look out for.`
      );
    },
    [openAsk]
  );

  const saveRecipeToBook = async (recipe) => {
    if (!recipe || !recipe.id) return;
    if (learnedRef.current.some((item) => item.id === recipe.id)) return;
    const toSave = {
      ...recipe,
      learned: true,
      source: 'tomo',
      accent: recipe.accent || ACCENTS[0],
      emoji: '',
      createdAt: recipe.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveLearnedRecipe(toSave);
    commitLearned([toSave, ...learnedRef.current]);
  };

  const openRecipeEditor = useCallback(
    (recipe = null) => {
      const currentPrefs = prefsRef.current;
      if (recipe) {
        setRecipeDraft({
          id: recipe.id,
          title: recipe.title,
          description: recipe.description || '',
          time: recipe.time,
          serves: recipe.serves ?? clampServings(currentPrefs.servings),
          level: recipe.level,
          category: recipe.category,
          ingredients: recipe.ingredients,
          ingredientsText: recipe.ingredients
            .map((id) => nameOf(id, customItemsRef.current))
            .join(', '),
          stepsText: recipe.steps.join('\n'),
          accent: recipe.accent || ACCENTS[0],
          source: recipe.source === 'tomo' ? 'tomo' : 'own',
          createdAt: recipe.createdAt,
        });
      } else {
        setRecipeDraft({
          id: `user-${newId()}`,
          title: '',
          description: '',
          time: 20,
          serves: clampServings(currentPrefs.servings),
          level: 'Easy',
          category: 'Quick bite',
          ingredients: [],
          ingredientsText: '',
          stepsText: '',
          accent: ACCENTS[learnedRef.current.length % ACCENTS.length],
          source: 'own',
          createdAt: new Date().toISOString(),
        });
      }
    },
    [nameOf]
  );

  const createRecipe = useCallback(() => openRecipeEditor(), [openRecipeEditor]);

  const saveRecipeFromEditor = async (recipe) => {
    const exists = learnedRef.current.some((item) => item.id === recipe.id);
    const toSave = {
      ...recipe,
      learned: true,
      emoji: '',
      accent: recipe.accent || ACCENTS[0],
      updatedAt: new Date().toISOString(),
    };
    await saveLearnedRecipe(toSave);
    const next = exists
      ? learnedRef.current.map((item) => (item.id === toSave.id ? toSave : item))
      : [toSave, ...learnedRef.current];
    commitLearned(next);
    setRecipeDraft(null);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId || deletingRecipe) return;
    setDeletingRecipe(true);
    const id = pendingDeleteId;
    const recipe = learnedRef.current.find((item) => item.id === id);
    if (recipe) {
      await deleteLearnedRecipe(id);
      commitLearned(learnedRef.current.filter((item) => item.id !== id));
      dropCooked(id);
      if (activeId === id) setActiveId(null);
    }
    setPendingDeleteId(null);
    setDeletingRecipe(false);
  };

  const finishOnboarding = ({
    profileName,
    servings,
    country,
    dietary,
    chatEngine,
    kitchenStyle,
    learnRecipes,
    mealReminders,
    downloadNow,
    starterHave,
  }) => {
    updatePrefs({
      profileName,
      servings: clampServings(servings),
      country,
      dietary: Array.isArray(dietary) ? dietary : [],
      chatEngine,
      kitchenStyle: kitchenStyle === 'images' ? 'images' : 'accordion',
      learnRecipes: learnRecipes !== false,
      mealReminders: Boolean(mealReminders),
      onboarded: true,
      onboardingVersion: ONBOARDING_VERSION,
    });
    addItems(starterHave);
    scheduleMealReminders(Boolean(mealReminders));
    if (chatEngine === 'online') modelApi.release();
    if (downloadNow) modelApi.download();
  };

  // Settings save only applies when the cook taps Save changes.
  const handleSaveSettings = async (next) => {
    const previous = prefsRef.current;
    updatePrefs(next);
    if (next.chatEngine === 'online') modelApi.release();
    if (Boolean(next.mealReminders) !== Boolean(previous.mealReminders)) {
      scheduleMealReminders(Boolean(next.mealReminders));
    }
  };

  const skipOnboarding = () => {
    updatePrefs({ onboarded: true, onboardingVersion: ONBOARDING_VERSION });
  };

  const replayOnboarding = () => {
    setSystemOpen(false);
    setSystemClosing(false);
    setChatOpen(false);
    updatePrefs({ onboardingVersion: 0 });
  };

  const handleApplyUpdate = async () => {
    if (updating) return { ok: false };
    if (updateInfo?.needsApk) {
      setUpdateError('This update needs the new Android app. Tap Install to get it.');
      return { ok: false };
    }
    setUpdateError('');
    setUpdating(true);
    setUpdateProgress({
      text: 'Preparing update…',
      detail: '',
      percent: 0,
      indeterminate: true,
    });
    let result;
    try {
      result = await applyAppUpdate((status) => {
        if (typeof status === 'string') {
          setUpdateProgress({
            text: status,
            detail: '',
            percent: 0,
            indeterminate: true,
          });
        } else if (status) {
          setUpdateProgress(status);
        }
      });
    } catch (error) {
      result = { ok: false, error: String(error?.message || error || 'update failed') };
    }
    if (!result?.ok) {
      setUpdating(false);
      setUpdateError(
        result?.error ||
          'The update could not finish. Check your connection and try again.'
      );
    }
    return result;
  };

  const closeSystemMenu = () => {
    if (systemClosing || !systemOpen) return;
    setSystemClosing(true);
    window.clearTimeout(systemCloseTimerRef.current);
    systemCloseTimerRef.current = window.setTimeout(() => {
      setSystemOpen(false);
      setSystemClosing(false);
    }, 180);
  };

  // Close the top-most layer for Escape and the Android system Back button.
  const closeTopLayer = () => {
    if (downloadConfirm) {
      setDownloadConfirm(false);
      return;
    }
    if (pendingDeleteId) {
      if (!deletingRecipe) setPendingDeleteId(null);
      return;
    }
    if (recipeDraft) {
      setRecipeDraft(null);
      return;
    }
    if (quickRecipeId) {
      setQuickRecipeId(null);
      return;
    }
    if (activeId) {
      setActiveId(null);
      return;
    }
    if (randomizerOpen) {
      setRandomizerOpen(false);
      return;
    }
    if (chatOpen && chatSheet) {
      setChatSheet(null);
      return;
    }
    if (chatOpen) {
      closeChat();
      return;
    }
    if (systemOpen) closeSystemMenu();
    else if (offlineOpen) setOfflineOpen(false);
  };
  closeTopLayerRef.current = closeTopLayer;
  overlayRef.current = {
    downloadConfirm,
    pendingDeleteId,
    recipeDraft,
    quickRecipeId,
    activeId,
    chatOpen,
    chatSheet,
    systemOpen,
    offlineOpen,
    randomizerOpen,
  };

  // Escape closes the top layer.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      const current = overlayRef.current;
      const hasLayer = Boolean(
        current.downloadConfirm ||
        current.pendingDeleteId ||
          current.recipeDraft ||
          current.quickRecipeId ||
          current.activeId ||
          current.chatOpen ||
          current.systemOpen ||
          current.offlineOpen ||
          current.randomizerOpen
      );
      if (!hasLayer) return;
      event.preventDefault();
      closeTopLayerRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // One history entry while any dismissible layer is open, so Android Back
  // closes the top layer instead of leaving the app.
  useEffect(() => {
    if (anyDismissible && !historyPushedRef.current) {
      historyPushedRef.current = true;
      try {
        window.history.pushState(
          { ...(window.history.state || {}), tomoOverlay: true },
          ''
        );
      } catch {
        historyPushedRef.current = false;
      }
    } else if (!anyDismissible && historyPushedRef.current) {
      historyPushedRef.current = false;
      if (window.history.state && window.history.state.tomoOverlay) {
        try {
          window.history.back();
        } catch {
          // History unavailable.
        }
      }
    }
  }, [anyDismissible]);

  useEffect(() => {
    const hasOpenLayer = () => {
      const current = overlayRef.current;
      return Boolean(
        current.downloadConfirm ||
        current.pendingDeleteId ||
          current.recipeDraft ||
          current.quickRecipeId ||
          current.activeId ||
          current.chatOpen ||
          current.systemOpen ||
          current.offlineOpen ||
          current.randomizerOpen
      );
    };
    const onPop = (event) => {
      if (!hasOpenLayer()) return;
      if (event.state && event.state.tomoOverlay) return;
      closeTopLayerRef.current?.();
      window.setTimeout(() => {
        if (hasOpenLayer() && !(window.history.state && window.history.state.tomoOverlay)) {
          try {
            window.history.pushState(
              { ...(window.history.state || {}), tomoOverlay: true },
              ''
            );
            historyPushedRef.current = true;
          } catch {
            // History unavailable.
          }
        }
      }, 0);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Lock page scroll while any layer is open.
  useEffect(() => {
    if (!anyOverlay) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [anyOverlay]);

  // Focus the chat input on desktop and the close button on phones.
  useEffect(() => {
    if (!chatOpen) return undefined;
    const timer = window.setTimeout(() => {
      if (window.matchMedia('(min-width: 1024px)').matches) {
        chatInputRef.current?.focus();
      } else {
        chatCloseRef.current?.focus();
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [chatOpen]);

  // Hide the header while scrolling down, bring it back on the way up.
  useEffect(() => {
    if (anyOverlay) {
      setHeaderHidden(false);
      return undefined;
    }
    let last = window.scrollY || 0;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        if (window.matchMedia('(min-width: 1024px)').matches) {
          setHeaderHidden(false);
          last = 0;
          return;
        }
        const y = window.scrollY || 0;
        const delta = y - last;
        if (y <= 24) setHeaderHidden(false);
        else if (delta > 8 && y > 72) setHeaderHidden(true);
        else if (delta < -8) setHeaderHidden(false);
        last = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [anyOverlay]);

  if (booting || !hydrated) return <Splash />;

  // First run shows only onboarding; the workspace mounts after it closes.
  // This avoids loading and shifting panels behind the onboarding screen.
  if (onboardingOpen) {
    return (
      <>
        <Suspense fallback={<Splash />}>
          <Onboarding
            modelApi={modelApi}
            onFinish={finishOnboarding}
            onSkip={skipOnboarding}
            onModelStep={requestModelStep}
          />
        </Suspense>
        <DownloadConfirm
          open={downloadConfirm}
          model={rawModelApi.model}
          onCancel={() => setDownloadConfirm(false)}
          onConfirm={startDownloadNow}
        />
        {updateInfo?.available && !updating && (
        <div
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-[110] px-4 pb-[max(0.75rem,var(--sa-bottom))] pt-2 lg:mb-0 lg:pb-4 ${
            anyOverlay ? 'mb-2' : 'mb-16'
          }`}
          role="status"
        >
          <div className="pointer-events-auto mx-auto flex max-w-md flex-col gap-2 rounded-xl bg-ink px-4 py-3 text-cream shadow-drawer sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <p
              className={`text-sm font-semibold ${updateError ? 'text-cream-soft' : ''}`}
              role={updateError ? 'alert' : undefined}
            >
              {updateError ||
                (updateInfo?.needsApk
                  ? 'A new Android app (APK) version is ready.'
                  : isNativeApp()
                    ? 'A new Android app update is ready.'
                    : 'A new version of the Tomo website is ready.')}
            </p>
            <div className="flex flex-none items-center gap-2">
              {updateInfo?.needsApk ? (
                <a
                  href={updateInfo.apkUrl}
                  download
                  className="inline-flex min-h-11 items-center rounded-md bg-cream px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-cream-soft"
                >
                  Install
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleApplyUpdate}
                  className="min-h-11 rounded-md bg-cream px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-cream-soft"
                >
                  Update now
                </button>
              )}
              <button
                type="button"
                onClick={() => setUpdateInfo(null)}
                aria-label="Dismiss update notice"
                className="min-h-11 px-2 text-xs font-semibold text-cream-soft hover:text-cream"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      {updating && (
          <UpdatingScreen
            progress={updateProgress}
            fromVersion={getCurrentVersion()}
            toVersion={updateInfo?.remoteVersion || ''}
            country={prefs.country || ''}
          />
        )}
      </>
    );
  }

  const editingExisting = Boolean(
    recipeDraft && learned.some((recipe) => recipe.id === recipeDraft.id)
  );

  return (
    <div className="min-h-dvh bg-paper text-ink lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
      <div inert={anyOverlay ? true : undefined} className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        <a
          href="#results"
          onClick={skipToRecipes}
          className="fixed left-3 top-3 z-[45] -translate-y-24 rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-cream transition-transform focus:translate-y-0"
        >
          Skip to recipes
        </a>

        {systemOpen && headerHeight > 0 && (
          <div className="flex-none" style={{ height: headerHeight }} aria-hidden="true" />
        )}
        <header
          ref={headerRef}
          className={`on-tomato z-50 flex-none bg-tomato pt-safe text-cream transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] ${
            systemOpen ? 'fixed inset-x-0 top-0' : 'sticky top-0'
          } ${
            headerHidden && !systemOpen ? '-translate-y-full' : 'translate-y-0'
          }`}
        >
          <div className="ui-page flex items-center justify-between gap-2 py-2 sm:py-3 max-[359px]:gap-1.5 max-[359px]:py-1.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-10 flex-none place-items-center rounded-lg bg-cream sm:size-9">
                <Nib size={32} variant={activeVariant} title={`${activeChar.name}, ${activeChar.description}`} />
              </span>
              <div className="min-w-0">
                <h1
                  className={`font-display text-title font-extrabold uppercase leading-none tracking-[0.02em] text-cream transition-transform ease-[cubic-bezier(0.77,0,0.175,1)] will-change-transform ${
                    systemOpen && !systemClosing
                      ? 'translate-y-[7px] duration-[280ms]'
                      : 'translate-y-0 duration-[200ms]'
                  }`}
                >
                  Tomo
                </h1>
                <p
                  className={`mt-0.5 truncate text-label font-semibold text-cream-soft transition-[opacity,transform] ease-[cubic-bezier(0.77,0,0.175,1)] will-change-[opacity,transform] ${
                    systemOpen && !systemClosing
                      ? 'translate-y-1 opacity-0 duration-[280ms]'
                      : 'translate-y-0 opacity-100 duration-[200ms]'
                  }`}
                >
                  Cook from what you have
                </p>
              </div>
            </div>

            <div className="flex flex-none items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setHeaderHidden(false);
                  if (systemOpen) closeSystemMenu();
                  else setSystemOpen(true);
                }}
                aria-label={systemOpen ? 'Close menu' : 'Open menu'}
                aria-haspopup="dialog"
                aria-expanded={systemOpen && !systemClosing}
                className="ui-icon-btn text-cream hover:bg-cream/15 hover:text-cream active:scale-95"
              >
                <span className="relative block size-6" aria-hidden="true">
                  <span
                    className={`absolute left-0 top-1/2 -mt-px h-0.5 w-6 bg-cream transition-transform ease-[cubic-bezier(0.77,0,0.175,1)] ${
                      systemOpen && !systemClosing
                        ? 'rotate-45 duration-[280ms]'
                        : '-translate-y-[4px] duration-[200ms]'
                    }`}
                  />
                  <span
                    className={`absolute left-0 top-1/2 -mt-px h-0.5 w-6 bg-cream transition-transform ease-[cubic-bezier(0.77,0,0.175,1)] ${
                      systemOpen && !systemClosing
                        ? '-rotate-45 duration-[280ms]'
                        : 'translate-y-[4px] duration-[200ms]'
                    }`}
                  />
                </span>
              </button>
              <button
                type="button"
                onClick={openAsk}
                className="ui-btn-cream hidden lg:inline-flex"
              >
                <IconChat width={16} height={16} />
                Ask {activeChar.name}
                {generating !== null && !chatOpen && (
                  <span
                    className="inline-block size-2 rounded-full bg-basil animate-pulse"
                    aria-label="Generating reply in background"
                  />
                )}
              </button>
            </div>
          </div>

          <div className="hidden border-t border-cream/20 sm:block">
            <div className="ui-page grid grid-cols-3 divide-x divide-cream/20 py-2 text-center">
              <div className="flex flex-col gap-0.5 px-1.5 max-[359px]:px-1">
                <span className="font-display text-status font-extrabold tabular leading-none">
                  {have.size}
                </span>
                <span className="text-label font-bold uppercase tracking-[0.08em] text-cream-soft">
                  In kitchen
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-1.5 max-[359px]:px-1">
                <span className="font-display text-status font-extrabold tabular leading-none">
                  {allRecipes.length}
                </span>
                <span className="text-label font-bold uppercase tracking-[0.08em] text-cream-soft">
                  Saved meals
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-1.5 max-[359px]:px-1">
                <span className="font-display text-status font-extrabold tabular leading-none">
                  {cookedCount}
                </span>
                <span className="text-label font-bold uppercase tracking-[0.08em] text-cream-soft">
                  Meals cooked
                </span>
              </div>
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            {hasAnything
              ? `${readyCount} ${readyCount === 1 ? 'meal is' : 'meals are'} ready now from ${have.size} kitchen ${have.size === 1 ? 'item' : 'items'}.`
              : 'Your kitchen is empty.'}
          </p>
        </header>

        <main className="ui-page grid grid-cols-1 gap-6 pb-[calc(5.25rem+var(--sa-bottom))] pt-4 sm:pt-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[360px_minmax(0,1fr)] lg:grid-rows-1 lg:items-stretch lg:gap-8 lg:overflow-hidden lg:pb-4 lg:pt-7">
          <aside
            className={`ui-panel min-w-0 flex-col lg:flex lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain ${
              mobileTab === 'kitchen' ? 'flex' : 'hidden'
            }`}
            aria-label="Your kitchen"
          >
            <Suspense fallback={<KitchenFallback />}>
              <KitchenPanel
                have={have}
                customItems={customItems}
                addedAt={addedAt}
                kitchenStyle={prefs.kitchenStyle}
                country={prefs.country}
                helperName={activeChar.name}
                onToggle={toggle}
                onAddCustom={addCustomItem}
                onRemoveCustom={removeCustomItem}
                onClearAll={clearAll}
                onPickStaples={pickStarterStaples}
                onAsk={askWithKitchen}
                onRandomize={openRandomizer}
              />
            </Suspense>
          </aside>

          <section
            id="results"
            ref={resultsRef}
            tabIndex={-1}
            aria-label="Recipes"
            className={`min-w-0 scroll-mt-32 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pb-16 lg:pr-1 ${mobileTab === 'recipes' ? 'block' : 'hidden lg:block'}`}
          >
            <Suspense fallback={<RecipesFallback />}>
              <RecipeList
                ranked={ranked}
                have={have}
                hasAnything={hasAnything}
                topReady={topReady}
                closest={closest}
                cookedLog={cookedLog}
                onOpen={setActiveId}
                onCreate={createRecipe}
                onAsk={openAsk}
                onRandomize={openRandomizer}
                onGoKitchen={goKitchen}
                onLongPress={onRecipeLongPress}
                ideas={ideas}
                ideasLoading={ideasLoading}
                ideasError={ideasError}
                onGetIdeas={requestIdeas}
                onUseIdea={useIdea}
                nameOf={nameOf}
                helperName={activeChar.name}
              />
            </Suspense>
          </section>
        </main>

        <nav
          aria-label="Sections"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-paper pb-safe px-safe lg:hidden"
        >
          {NAV.map((item) => {
            const activeTab =
              item.id === 'ask' ? chatOpen : !chatOpen && mobileTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={activeTab ? 'page' : undefined}
                onClick={() => handleNav(item.id)}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-2 py-2 text-label font-bold uppercase tracking-[0.08em] transition-colors ${
                  activeTab ? 'text-tomato' : 'text-ink-mute hover:text-ink'
                }`}
              >
                <span className="relative inline-flex">
                  <item.Icon width={20} height={20} />
                  {item.id === 'ask' && generating !== null && !chatOpen && (
                    <span
                      className="absolute -right-1 -top-0.5 size-2.5 rounded-full border border-paper bg-basil animate-pulse"
                      aria-label="Generating reply in background"
                    />
                  )}
                </span>
                {item.id === 'ask' ? `Ask ${activeChar.name}` : item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <Suspense fallback={null}>
      {chatOpen && (
        <ChatPanel
          messages={messages}
          generating={generating}
          genState={genState}
          onAsk={ask}
          onRetry={retry}
          onContinue={continueAnswer}
          onStop={stop}
          onClose={closeChat}
          onSaveRecipe={saveRecipeToBook}
          savedIds={savedIds}
          onClearChat={clearChat}
          starters={hasAnything ? STARTERS_PANTRY : STARTERS_EMPTY}
          closeRef={chatCloseRef}
          inputRef={chatInputRef}
          scrollRef={chatScrollRef}
          prefs={prefs}
          updatePrefs={updatePrefs}
          online={online}
          modelApi={modelApi}
          sheet={chatSheet}
          setSheet={setChatSheet}
          trapFocus={
            chatOpen &&
            !active &&
            !systemOpen &&
            !offlineOpen &&
            !recipeDraft &&
            !quickRecipeId &&
            !pendingDeleteId &&
            !randomizerOpen
          }
          nameOf={nameOf}
        />
      )}

      {randomizerMounted && (
        <Randomizer
          open={randomizerOpen}
          pantryNames={[...have].map((id) => nameOf(id))}
          country={prefs.country}
          savedRecipes={learned.map((recipe) => ({
            id: recipe.id,
            title: recipe.title,
            source: recipe.source,
          }))}
          onClose={() => setRandomizerOpen(false)}
          onSubmit={randomizeMeal}
          onRandomSaved={randomizeSaved}
          helperName={activeChar.name}
        />
      )}

      {active && (
        <RecipeDrawer
          recipe={active}
          have={have}
          editable={active.source !== 'builtin'}
          cookedAt={cookedLog[active.id] || ''}
          trapFocus={!recipeDraft && !quickRecipeId && !pendingDeleteId && !randomizerOpen}
          onClose={() => setActiveId(null)}
          onCooked={markRecipeCooked}
          onToggleIngredient={toggle}
          onEdit={openRecipeEditor}
          onDelete={(id) => setPendingDeleteId(id)}
          nameOf={nameOf}
        />
      )}

      {pendingRecipe && (
        <ConfirmDialog
          title="Delete recipe?"
          body={`Delete “${pendingRecipe.title}”? It will be removed from this device. This cannot be undone.`}
          confirmLabel="Delete"
          busy={deletingRecipe}
          onCancel={() => {
            if (!deletingRecipe) setPendingDeleteId(null);
          }}
          onConfirm={confirmDelete}
        />
      )}

      {editorMounted && (
        <RecipeEditor
          open={Boolean(recipeDraft)}
          key={recipeDraft?.id || 'editor'}
          draft={recipeDraft}
          isExisting={editingExisting}
          customItems={customItems}
          trapFocus={!pendingDeleteId}
          onClose={() => setRecipeDraft(null)}
          onSave={saveRecipeFromEditor}
        />
      )}

      {quickRecipe && (
        <QuickActions
          recipe={quickRecipe}
          cooked={Boolean(cookedLog[quickRecipe.id])}
          onClose={() => setQuickRecipeId(null)}
          onOpen={(recipe) => {
            setQuickRecipeId(null);
            setActiveId(recipe.id);
          }}
          onCooked={(id) => {
            markRecipeCooked(id);
            setQuickRecipeId(null);
          }}
          onEdit={(recipe) => {
            setQuickRecipeId(null);
            openRecipeEditor(recipe);
          }}
          onDelete={(id) => {
            setQuickRecipeId(null);
            setPendingDeleteId(id);
          }}
        />
      )}

      {systemOpen && (
        <SystemSettings
          prefs={prefs}
          onSave={handleSaveSettings}
          closing={systemClosing}
          onClose={closeSystemMenu}
          onOpenOffline={() => {
            setSystemOpen(false);
            setSystemClosing(false);
            setOfflineOpen(true);
          }}
          onReplayOnboarding={replayOnboarding}
          modelApi={modelApi}
          updateInfo={updateInfo}
          onUpdateFound={setUpdateInfo}
          onApplyUpdate={handleApplyUpdate}
          online={online}
          topOffset={headerHeight}
        />
      )}

          {offlineMounted && (
            <OfflineDialog
              open={offlineOpen}
              modelApi={modelApi}
              onClose={() => setOfflineOpen(false)}
            />
          )}
          </Suspense>

          <DownloadConfirm
            open={downloadConfirm}
            model={rawModelApi.model}
            onCancel={() => setDownloadConfirm(false)}
            onConfirm={startDownloadNow}
          />

      {updateInfo?.available && !updating && (
        <div
          className={`pointer-events-none fixed inset-x-0 bottom-0 z-[110] px-4 pb-[max(0.75rem,var(--sa-bottom))] pt-2 lg:mb-0 lg:pb-4 ${
            anyOverlay ? 'mb-2' : 'mb-16'
          }`}
          role="status"
        >
          <div className="pointer-events-auto mx-auto flex max-w-md flex-col gap-2 rounded-xl bg-ink px-4 py-3 text-cream shadow-drawer sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <p
              className={`text-sm font-semibold ${updateError ? 'text-cream-soft' : ''}`}
              role={updateError ? 'alert' : undefined}
            >
              {updateError ||
                (updateInfo?.needsApk
                  ? 'A new Android app (APK) version is ready.'
                  : isNativeApp()
                    ? 'A new Android app update is ready.'
                    : 'A new version of the Tomo website is ready.')}
            </p>
            <div className="flex flex-none items-center gap-2">
              {updateInfo?.needsApk ? (
                <a
                  href={updateInfo.apkUrl}
                  download
                  className="inline-flex min-h-11 items-center rounded-md bg-cream px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-cream-soft"
                >
                  Install
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handleApplyUpdate}
                  className="min-h-11 rounded-md bg-cream px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-cream-soft"
                >
                  Update now
                </button>
              )}
              <button
                type="button"
                onClick={() => setUpdateInfo(null)}
                aria-label="Dismiss update notice"
                className="min-h-11 px-2 text-xs font-semibold text-cream-soft hover:text-cream"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      {updating && (
        <UpdatingScreen
          progress={updateProgress}
          fromVersion={getCurrentVersion()}
          toVersion={updateInfo?.remoteVersion || ''}
          country={prefs.country || ''}
        />
      )}
    </div>
  );
}

const COUNTRY_FOOD_FACTS = {
  Philippines: [
    'Philippine adobo gets its name from the Spanish word for marinade, but Filipinos were already braising meat in vinegar and salt long before.',
    'Calamansi, a staple in Philippine kitchens, is a natural cross between a kumquat and a mandarin orange.',
    'Day-old cold rice makes the best sinangag (garlic fried rice) because the grains dry out and separate cleanly in the pan.',
  ],
  Japan: [
    'Umami — the fifth basic taste — was discovered in Tokyo in 1908 by studying kombu dashi broth.',
    'Resting cooked rice for 10 minutes with the lid closed lets steam redistribute so every grain turns glossy.',
  ],
  'South Korea': [
    'Kimchi has over 180 documented regional varieties, and older fermented kimchi makes richer jjigae stews.',
    'Toasting sesame oil is a finishing oil — adding it at the very end keeps its nutty aroma intact.',
  ],
  Italy: [
    'Salting pasta water until it tastes like the sea seasons the pasta from the inside out.',
    'Saving a splash of starchy pasta water helps emulsify oil, butter, or cheese into a glossy sauce.',
  ],
  Mexico: [
    'Nixtamalization — cooking corn with lime — unlocks niacin and gives corn tortillas their signature aroma.',
    'Dry-toasting dried chiles for 15 seconds wakes up their oils before soaking or blending.',
  ],
  India: [
    'Blooming whole spices in hot oil (tadka) releases fat-soluble flavors that water alone cannot extract.',
    'Adding a pinch of salt to onions while sautéing draws out moisture and helps them brown faster.',
  ],
  Thailand: [
    'Thai dishes balance four notes at once: salty, sour, sweet, and spicy — taste and adjust at the very end.',
    'Bruising lemongrass stalks with the flat of a knife releases their citrusy oils into broths and curries.',
  ],
  Vietnam: [
    'Nuoc cham balances fish sauce, lime, sugar, garlic, and chili — a little warm water dissolves the sugar first.',
    'Fresh herbs in Vietnamese cooking are added right at the table so the heat of the broth wakes them up.',
  ],
};

const GENERAL_FOOD_FACTS = [
  'Letting garlic rest 5 minutes after mincing boosts allicin, giving it a deeper, punchier flavor.',
  'A pinch of acid (vinegar, lemon, or calamansi) at the end brightens a flat soup or stew better than extra salt.',
  'Preheating your pan before adding oil helps prevent eggs and proteins from sticking.',
  'Crowding a frying pan steams food instead of browning it — give ingredients a little breathing room.',
  'Honey is one of the only foods that never spoils thanks to its low moisture and natural acidity.',
  'Tomatoes taste sweeter at room temperature; cold fridges mute their aroma compounds.',
  'Resting cooked meat for 5 minutes lets juices redistribute so it stays tender when sliced.',
];

function buildFactsFor(country) {
  const local = country && COUNTRY_FOOD_FACTS[country] ? COUNTRY_FOOD_FACTS[country] : [];
  const custom =
    country && local.length === 0
      ? [`Tomo tunes Nib’s seasonings and home-cooking ideas for ${country}.`]
      : [];
  return [...local, ...custom, ...GENERAL_FOOD_FACTS];
}

function UpdatingScreen({ progress, fromVersion = '', toVersion = '', country = '' }) {
  const indeterminate = progress ? progress.indeterminate !== false : true;
  const pct = progress && Number.isFinite(progress.percent)
    ? Math.round(Math.max(0, Math.min(100, progress.percent)))
    : 0;
  const text = progress?.text || 'Preparing update…';
  const detail = progress?.detail || '';
  const facts = useMemo(() => buildFactsFor(country), [country]);
  const [factIndex, setFactIndex] = useState(() =>
    Math.floor(Math.random() * Math.max(1, buildFactsFor(country).length))
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setFactIndex((current) => (current + 1) % facts.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [facts.length]);

  const versionBadge =
    toVersion && fromVersion && toVersion !== fromVersion
      ? `v${fromVersion} → v${toVersion}`
      : toVersion
        ? `v${toVersion}`
        : fromVersion
          ? `v${fromVersion}`
          : '';

  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center bg-paper px-6"
      role="status"
      aria-live="assertive"
      aria-label="Updating Tomo"
    >
      <div className="flex w-full max-w-xs flex-col items-center text-center">
        <Nib size={80} mood="think" variant="tomo" />
        <p className="mt-4 font-display text-title font-extrabold uppercase tracking-[0.02em] text-ink">
          Updating Tomo
        </p>
        {versionBadge && (
          <p className="mt-1 rounded-md border border-line-strong bg-panel px-2.5 py-0.5 text-label font-bold tracking-[0.06em] text-ink-soft tabular">
            {versionBadge}
          </p>
        )}
        <div className="mt-5 w-full">
          <div
            className="h-2 overflow-hidden rounded-xs bg-line"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={indeterminate ? undefined : pct}
            aria-label="Update progress"
          >
            <div
              className={`h-full rounded-xs bg-tomato ${
                indeterminate
                  ? 'w-full animate-progress-stripe'
                  : 'transition-[width] duration-300'
              }`}
              style={indeterminate ? undefined : { width: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex min-h-5 items-center justify-between gap-3 text-sm font-semibold text-ink-soft tabular">
            <span className="min-w-0 truncate">{detail}</span>
            {!indeterminate && <span className="flex-none">{pct}%</span>}
          </div>
        </div>
        <p className="mt-2 text-body text-ink-soft text-pretty">{text}</p>
        <p className="mt-1 text-sm text-ink-mute text-pretty">
          Keep Tomo open. It starts back up by itself in a few seconds.
        </p>
        <div className="mt-5 flex min-h-[108px] w-full flex-col justify-center rounded-xl border border-line-strong bg-panel px-3.5 py-3 text-left">
          <p className="text-label font-bold uppercase tracking-[0.08em] text-basil">
            {country ? `Kitchen fact · ${country}` : 'Kitchen fact'}
          </p>
          <p className="mt-1 text-sm leading-snug text-ink-soft text-pretty">
            {facts[factIndex % facts.length]}
          </p>
        </div>
      </div>
    </div>
  );
}

function KitchenFallback() {
  return (
    <div className="flex min-h-0 flex-col" role="status" aria-label="Loading kitchen">
      <div className="flex items-baseline justify-between gap-3">
        <div className="h-8 w-40 animate-skeleton rounded-sm bg-line" />
        <div className="h-4 w-16 animate-skeleton rounded-sm bg-line" />
      </div>
      <div className="mt-2 h-4 w-56 max-w-full animate-skeleton rounded-sm bg-line" />
      <div className="mt-3 flex h-12 items-center gap-2 rounded-lg border border-line-strong bg-panel px-3 sm:h-11">
        <div className="size-4 flex-none animate-skeleton rounded-sm bg-line" />
        <div className="h-3.5 w-44 max-w-full animate-skeleton rounded-sm bg-line" />
      </div>
      <div className="mt-3 flex h-12 items-center justify-between gap-2 rounded-lg border border-line-strong bg-panel px-3 sm:h-11">
        <div className="h-3.5 w-28 animate-skeleton rounded-sm bg-line" />
        <div className="size-4 flex-none animate-skeleton rounded-sm bg-line" />
      </div>
      <div className="mt-3 h-12 w-full animate-skeleton rounded-lg bg-line" />
      <div className="mt-3">
        {[0, 1, 2].map((section) => (
          <div key={section} className="border-t border-line">
            <div className="flex min-h-12 items-center justify-between gap-2 py-2">
              <div className="h-3.5 w-24 animate-skeleton rounded-sm bg-line" />
              <div className="flex items-center gap-2">
                <div className="h-3 w-8 animate-skeleton rounded-sm bg-line" />
                <div className="size-4 animate-skeleton rounded-sm bg-line" />
              </div>
            </div>
            {section === 0 && (
              <div className="flex flex-wrap gap-2 pb-3">
                {[0, 1, 2, 3, 4, 5, 6].map((chip) => (
                  <div
                    key={chip}
                    className={`animate-skeleton rounded-md bg-line ${
                      chip % 3 === 0 ? 'h-12 w-24 sm:h-10' : 'h-12 w-20 sm:h-10'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2 border-t border-line pt-3">
        <div className="h-12 w-full animate-skeleton rounded-lg bg-line" />
        <div className="h-12 w-full animate-skeleton rounded-lg bg-panel" />
        <div className="h-3.5 w-52 max-w-full animate-skeleton rounded-sm bg-line" />
      </div>
    </div>
  );
}

function RecipesFallback() {
  return (
    <div role="status" aria-label="Loading recipes">
      <section className="mb-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="h-6 w-36 animate-skeleton rounded-sm bg-line" />
            <div className="mt-2 h-3.5 w-48 max-w-full animate-skeleton rounded-sm bg-line" />
          </div>
          <div className="h-4 w-20 animate-skeleton rounded-sm bg-line" />
        </div>
        <div className="mt-3 flex gap-3 overflow-hidden">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="flex h-[196px] w-[74vw] min-w-[230px] max-w-[270px] flex-none flex-col rounded-xl border border-line-strong bg-paper p-3.5"
            >
              <div className="h-6 w-4/5 animate-skeleton rounded-sm bg-line" />
              <div className="mt-2 h-3.5 w-full animate-skeleton rounded-sm bg-line" />
              <div className="mt-1.5 h-3.5 w-2/3 animate-skeleton rounded-sm bg-line" />
              <div className="mt-3 h-3 w-28 animate-skeleton rounded-sm bg-line" />
              <div className="mt-2 h-3 w-36 max-w-full animate-skeleton rounded-sm bg-line" />
              <div className="mt-auto h-12 w-full animate-skeleton rounded-lg bg-line sm:h-11" />
            </div>
          ))}
        </div>
      </section>

      <div className="mb-5 rounded-xl border border-line-strong bg-panel p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="h-7 w-64 max-w-full animate-skeleton rounded-sm bg-line" />
            <div className="mt-2 h-4 w-72 max-w-full animate-skeleton rounded-sm bg-line" />
          </div>
          <div className="flex gap-2">
            <div className="h-12 w-36 flex-none animate-skeleton rounded-lg bg-line sm:h-11" />
            <div className="h-12 w-28 flex-none animate-skeleton rounded-lg bg-line sm:h-11" />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-x-5">
        <div className="h-8 w-32 animate-skeleton rounded-sm bg-line" />
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
          <div className="flex flex-wrap gap-2">
            <div className="h-12 flex-1 animate-skeleton rounded-lg bg-line sm:h-11 sm:w-36 sm:flex-none" />
            <div className="h-12 flex-1 animate-skeleton rounded-lg bg-line sm:h-11 sm:w-32 sm:flex-none" />
          </div>
          <div className="grid w-full grid-cols-3 gap-[3px] rounded-lg border border-line-strong bg-panel p-[3px] sm:w-[330px]">
            {[0, 1, 2].map((tab) => (
              <div key={tab} className="h-12 animate-skeleton rounded-md bg-line sm:h-10" />
            ))}
          </div>
        </div>
      </div>

      <ol className="list-none border-t-2 border-ink p-0">
        {[0, 1, 2, 3].map((row) => (
          <li key={row} className="flex items-center gap-3 border-b border-line py-4">
            <div className="w-14 flex-none">
              <div className="h-9 w-full animate-skeleton rounded-sm bg-line" />
              <div className="mt-1.5 h-2 w-full animate-skeleton rounded-xs bg-line" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="h-6 w-3/4 max-w-[280px] animate-skeleton rounded-sm bg-line" />
              <div className="mt-2 h-3.5 w-1/2 max-w-[200px] animate-skeleton rounded-sm bg-line" />
            </div>
            <div className="hidden w-20 flex-none sm:block">
              <div className="h-3.5 w-full animate-skeleton rounded-sm bg-line" />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

