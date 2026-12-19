import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INGREDIENT_MAP } from './lib/ingredients.js';
import { normalizeLearnedList } from './lib/learn.js';
import {
  IDEAS_SYSTEM,
  buildIdeasPrompt,
  buildPrompt,
  extractLearned,
  forStorage,
  localSystemPrompt,
  parseIdeas,
  splitAnswer,
  systemPrompt,
} from './lib/ai.js';
import { generateOnline } from './lib/gemini.js';
import { checkWebGpu, generateLocal, modelCached, pickModel } from './lib/localModel.js';
import { applyAppUpdate, checkForUpdate } from './lib/updater.js';
import {
  clearMessages,
  DEFAULT_PREFS,
  deleteLearnedRecipe,
  getSetting,
  loadLearnedRecipes,
  loadMessages,
  newId,
  normalizePrefs,
  ONBOARDING_VERSION,
  saveLearnedRecipe,
  saveMessage,
  setSetting,
} from './lib/db.js';
import { useLocalModel } from './lib/useLocalModel.js';
import { useOnlineStatus } from './lib/useOnlineStatus.js';
import { scheduleMealReminders } from './lib/reminders.js';
import { resumeCookTimer } from './lib/cookTimer.js';
const ChatPanel = lazy(() => import('./lib/ChatPanel.jsx'));
const SystemSettings = lazy(() => import('./lib/SystemSettings.jsx'));
const OfflineDialog = lazy(() => import('./lib/OfflineCheck.jsx'));
import Nib from './lib/Nib.jsx';
import Splash, { dismissBootSplash } from './lib/Splash.jsx';
const loadOnboarding = () => import('./Onboarding.jsx');
const Onboarding = lazy(loadOnboarding);
const KitchenPanel = lazy(() => import('./components/KitchenPanel.jsx'));
const Randomizer = lazy(() => import('./components/Randomizer.jsx'));
const RecipeList = lazy(() => import('./components/RecipeList.jsx'));
const RecipeDrawer = lazy(() => import('./components/RecipeDrawer.jsx'));
const RecipeEditor = lazy(() => import('./components/RecipeEditor.jsx'));
const ConfirmDialog = lazy(() => import('./components/ConfirmDialog.jsx'));
const QuickActions = lazy(() => import('./components/QuickActions.jsx'));
import { IconArrow, IconChat, IconKitchen, IconList, IconMenu } from './lib/icons.jsx';

const STORAGE_KEY = 'cook-from-what-you-have:pantry';
const CUSTOM_ITEMS_KEY = 'cook-from-what-you-have:custom-items';
const COOKED_LOG_KEY = 'tomo:cooked-log';
const COOKED_IDS_KEY = 'tomo:cooked-ids';
const IDEAS_KEY = 'tomo:daily-ideas';
const TAB_KEY = 'tomo:mobile-tab';
const CHAT_OPEN_KEY = 'tomo:chat-open';
const ACTIVE_RECIPE_KEY = 'tomo:active-recipe';
const ACCENTS = ['#ffe7da', '#eaf3ec', '#f2f4ef'];
const MAX_CUSTOM = 80;
const STARTER_STAPLES = [
  'salt',
  'black pepper',
  'cooking oil',
  'vinegar',
  'soy sauce',
  'onion',
  'garlic',
  'rice',
  'egg',
  'sugar',
];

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

function loadCustomItems() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CUSTOM_ITEMS_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    const seen = new Set();
    const out = [];
    for (const item of saved) {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string') continue;
      const id = item.id.trim().toLowerCase().slice(0, 40);
      const name = item.name.trim().slice(0, 40);
      if (!id || !name || INGREDIENT_MAP[id] || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name });
      if (out.length >= MAX_CUSTOM) break;
    }
    return out;
  } catch {
    return [];
  }
}

function loadPantry(customList) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return new Set();
    const customIds = new Set((customList || []).map((item) => item.id));
    return new Set(
      saved.filter(
        (id) => typeof id === 'string' && (INGREDIENT_MAP[id] || customIds.has(id))
      )
    );
  } catch {
    return new Set();
  }
}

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

function loadCookedLog() {
  const log = {};
  try {
    const saved = JSON.parse(window.localStorage.getItem(COOKED_LOG_KEY) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const [id, value] of Object.entries(saved)) {
        if (typeof id !== 'string') continue;
        const time = new Date(value).getTime();
        if (!Number.isNaN(time)) log[id] = new Date(time).toISOString();
      }
    }
  } catch {
    // Ignore broken saved data.
  }
  // Old versions stored only ids. Give them today's timestamp once.
  try {
    const legacy = JSON.parse(window.localStorage.getItem(COOKED_IDS_KEY) || '[]');
    if (Array.isArray(legacy)) {
      const now = new Date().toISOString();
      legacy.forEach((id) => {
        if (typeof id === 'string' && !log[id]) log[id] = now;
      });
    }
  } catch {
    // Ignore missing legacy data.
  }
  return log;
}

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function loadDailyIdeas() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(IDEAS_KEY) || 'null');
    if (!saved || saved.date !== todayKey() || !Array.isArray(saved.list)) return [];
    return parseIdeas(JSON.stringify(saved.list));
  } catch {
    return [];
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

function cleanStoredMessages(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (message) =>
        message &&
        typeof message.id === 'string' &&
        (message.role === 'user' || message.role === 'assistant')
    )
    .map((message) => ({
      ...message,
      streaming: false,
      paragraphs: Array.isArray(message.paragraphs) ? message.paragraphs : [],
      generated: Array.isArray(message.generated) ? message.generated : [],
    }));
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [customItems, setCustomItems] = useState(loadCustomItems);
  const [have, setHave] = useState(() => loadPantry(customItems));
  const [cookedLog, setCookedLog] = useState(loadCookedLog);
  const [quickRecipeId, setQuickRecipeId] = useState(null);
  const [ideas, setIdeas] = useState(loadDailyIdeas);
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideasError, setIdeasError] = useState('');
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
  const [systemOpen, setSystemOpen] = useState(false);
  const [systemClosing, setSystemClosing] = useState(false);
  const [randomizerOpen, setRandomizerOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [learned, setLearned] = useState([]);
  const [recipeDraft, setRecipeDraft] = useState(null);
  const [input, setInput] = useState('');
  const [generating, setGenerating] = useState(null);
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);

  const onboardingOpen =
    hydrated && (prefs.onboardingVersion !== ONBOARDING_VERSION || !prefs.onboarded);

  const online = useOnlineStatus();
  // Check WebGPU only in Offline mode or once the onboarding model step opens.
  const modelApi = useLocalModel(
    prefs.modelTier,
    prefs.chatEngine === 'offline' || onboardingModelStep
  );

  const learnedRef = useRef([]);
  const customItemsRef = useRef(customItems);
  const haveRef = useRef(have);
  const prefsRef = useRef(prefs);
  const messagesRef = useRef(messages);
  const busyRef = useRef(false);
  const abortRef = useRef(null);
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
  const ideasBusyRef = useRef(false);
  const ideasTriedRef = useRef(false);

  useEffect(() => {
    customItemsRef.current = customItems;
  }, [customItems]);

  useEffect(() => {
    haveRef.current = have;
  }, [have]);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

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

  const updatePrefs = (patch) => {
    const base = prefsRef.current;
    const next = typeof patch === 'function' ? patch(base) : { ...base, ...patch };
    prefsRef.current = next;
    setPrefs(next);
    setSetting('prefs', next);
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
      setMessages(cleanStoredMessages(storedMessages));
      commitLearned(storedLearned);
      const nextPrefs = normalizePrefs(storedPrefs);
      prefsRef.current = nextPrefs;
      setPrefs(nextPrefs);
      scheduleMealReminders(Boolean(nextPrefs.mealReminders));
      setHydrated(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Local-first saves for the pantry, custom items and cooked meals.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...have]));
    } catch {
      // Storage can be blocked. The pantry still works for this visit.
    }
  }, [have]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_ITEMS_KEY, JSON.stringify(customItems));
    } catch {
      // Ignore storage failures.
    }
  }, [customItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COOKED_LOG_KEY, JSON.stringify(cookedLog));
      window.localStorage.removeItem(COOKED_IDS_KEY);
    } catch {
      // Ignore storage failures.
    }
  }, [cookedLog]);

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

  // Check for app updates on load and when the connection returns.
  useEffect(() => {
    let alive = true;
    const run = async () => {
      const result = await checkForUpdate();
      if (alive && result.available) setUpdateInfo(result);
    };
    run();
    const onOnline = () => run();
    window.addEventListener('online', onOnline);
    return () => {
      alive = false;
      window.removeEventListener('online', onOnline);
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

  const cookedIds = useMemo(() => new Set(Object.keys(cookedLog)), [cookedLog]);
  const hasAnything = have.size > 0;
  const scored = useMemo(
    () =>
      allRecipes.map((recipe, order) => {
        const missing = recipe.ingredients.filter((id) => !have.has(id));
        return {
          ...recipe,
          order,
          missing,
          haveCount: recipe.ingredients.length - missing.length,
          total: recipe.ingredients.length,
        };
      }),
    [allRecipes, have]
  );
  const ranked = useMemo(() => {
    if (!hasAnything) return [...scored].sort((a, b) => a.order - b.order);
    return [...scored].sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        b.haveCount - a.haveCount ||
        a.order - b.order
    );
  }, [scored, hasAnything]);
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

  const nameOf = (id, customList = customItems) =>
    (customList || []).find((item) => item.id === id)?.name ||
    INGREDIENT_MAP[id]?.name ||
    id;

  useEffect(() => {
    if (!onboardingOpen) setOnboardingModelStep(false);
  }, [onboardingOpen]);
  // Start the onboarding chunk while the splash is still up on first run.
  useEffect(() => {
    if (onboardingOpen) loadOnboarding();
  }, [onboardingOpen]);
  const requestModelStep = useCallback(() => setOnboardingModelStep(true), []);
  const anyDismissible = Boolean(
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

  const toggle = (id) => {
    setHave((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearAll = () => {
    setHave(new Set());
  };

  const addCustomItem = (rawName) => {
    const clean = String(rawName || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
    if (!clean) return;
    const id = clean.toLowerCase();
    if (!INGREDIENT_MAP[id] && !customItemsRef.current.some((item) => item.id === id)) {
      const name = clean.charAt(0).toUpperCase() + clean.slice(1);
      setCustomItems((previous) => {
        const next = [{ id, name }, ...previous].slice(0, MAX_CUSTOM);
        customItemsRef.current = next;
        return next;
      });
    }
    setHave((previous) => {
      const next = new Set(previous);
      next.add(id);
      return next;
    });
  };

  const removeCustomItem = (id) => {
    setCustomItems((previous) => {
      const next = previous.filter((item) => item.id !== id);
      customItemsRef.current = next;
      return next;
    });
    setHave((previous) => {
      if (!previous.has(id)) return previous;
      const next = new Set(previous);
      next.delete(id);
      return next;
    });
  };

  const pickStarterStaples = () => {
    setHave((previous) => {
      const next = new Set(previous);
      STARTER_STAPLES.forEach((id) => next.add(id));
      return next;
    });
  };

  const goRecipes = () => {
    lastTabRef.current = 'recipes';
    setMobileTab('recipes');
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() => {
      if (resultsRef.current) resultsRef.current.scrollTop = 0;
    });
  };

  const goKitchen = () => {
    lastTabRef.current = 'kitchen';
    setMobileTab('kitchen');
    window.scrollTo(0, 0);
  };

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

  const openAsk = () => {
    setChatOpen(true);
    setChatSheet(null);
  };

  const finishAnswer = async (message) => {
    setMessages((previous) =>
      previous.map((item) =>
        item.id === message.id ? { ...message, streaming: false } : item
      )
    );
    await saveMessage(forStorage(message));
  };

  const appendSystemNote = async (text) => {
    const answer = {
      id: newId(),
      role: 'assistant',
      threadId: 'main',
      paragraphs: [text],
      source: 'system',
      notice: '',
      generated: [],
      createdAt: new Date().toISOString(),
      synced: false,
    };
    setMessages((previous) => [...previous, answer]);
    await saveMessage(forStorage(answer));
  };

  // Ask Nib chats directly with Tomo Cloud (Online mode) or the downloaded
  // Tomo Model (Offline mode). The kitchen, country and recent chat give
  // context. If the chosen mode cannot answer, Nib says so and how to fix it.
  const ask = async (raw, options = {}) => {
    const text = String(raw ?? input).trim().slice(0, 500);
    if (!text || busyRef.current) return;
    busyRef.current = true;

    const haveNow = new Set(haveRef.current);
    const customNow = customItemsRef.current;
    const prefsNow = prefsRef.current;
    const mode = prefsNow.chatEngine === 'offline' ? 'offline' : 'online';
    const history = messagesRef.current;
    const randomStyle = options.randomStyle || '';
    const now = new Date().toISOString();
    const userMessage = {
      id: newId(),
      role: 'user',
      threadId: 'main',
      text,
      createdAt: now,
      synced: false,
    };
    setMessages((previous) => [...previous, userMessage]);
    saveMessage(userMessage);
    setInput('');

    let provider = null;
    let model = null;
    let blocked = '';

    if (mode === 'online') {
      if (online) provider = 'online';
      else
        blocked =
          'You are offline. Nib needs the internet in Online mode. Switch to Offline mode in Chat settings, or connect and try again.';
    } else {
      const support = await checkWebGpu();
      if (!support.ok) {
        blocked =
          'This browser cannot run the Tomo Model. Switch to Online mode in Chat settings.';
      } else {
        const candidate = pickModel(support, prefsNow.modelTier);
        if (await modelCached(candidate)) {
          provider = 'local';
          model = candidate;
        } else {
          blocked =
            'The Tomo Model is not downloaded yet. Download it in Menu or Chat settings, or switch to Online mode.';
        }
      }
    }

    if (!provider) {
      await appendSystemNote(blocked);
      busyRef.current = false;
      return;
    }

    const parseGenerated = (rawText) => {
      if (!prefsNow.learnRecipes) return [];
      return normalizeLearnedList(extractLearned(rawText)).slice(0, 2);
    };

    const controller = new AbortController();
    abortRef.current = controller;
    const id = newId();
    const prompt = buildPrompt({
      text,
      have: haveNow,
      customItems: customNow,
      history,
      country: prefsNow.country,
      randomStyle,
      nameOf,
    });
    const placeholder = {
      id,
      role: 'assistant',
      threadId: 'main',
      paragraphs: [],
      source: provider,
      notice: '',
      createdAt: new Date().toISOString(),
      synced: false,
      streaming: true,
    };
    setMessages((previous) => [...previous, placeholder]);
    setGenerating(id);

    let rawText = '';
    const onToken = (token) => {
      rawText += token;
      const parts = splitAnswer(rawText);
      setMessages((previous) =>
        previous.map((item) => (item.id === id ? { ...item, paragraphs: parts } : item))
      );
    };

    try {
      const request = {
        system:
          provider === 'local'
            ? localSystemPrompt({ country: prefsNow.country })
            : systemPrompt({ country: prefsNow.country }),
        user: prompt,
        onToken,
        signal: controller.signal,
      };
      if (provider === 'online') await generateOnline(request);
      else await generateLocal({ ...request, model });

      const parts = splitAnswer(rawText);
      if (parts.length > 0) {
        await finishAnswer({
          ...placeholder,
          paragraphs: parts,
          generated: parseGenerated(rawText),
          streaming: false,
        });
        return;
      }
      setMessages((previous) => previous.filter((item) => item.id !== id));
      if (controller.signal.aborted) return;
      await appendSystemNote(
        provider === 'online'
          ? 'Tomo Cloud did not answer. Check your connection and try again.'
          : 'The Tomo Model did not answer. Try again or switch to Online mode.'
      );
    } catch {
      const parts = splitAnswer(rawText);
      if (controller.signal.aborted && parts.length > 0) {
        await finishAnswer({
          ...placeholder,
          paragraphs: parts,
          generated: parseGenerated(rawText),
          streaming: false,
        });
        return;
      }
      setMessages((previous) => previous.filter((item) => item.id !== id));
      if (controller.signal.aborted) return;
      await appendSystemNote(
        provider === 'online'
          ? 'Tomo Cloud could not answer just now. Check your connection and try again.'
          : 'The Tomo Model could not answer. Try again or switch to Online mode.'
      );
    } finally {
      setGenerating(null);
      abortRef.current = null;
      busyRef.current = false;
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const askWithKitchen = () => {
    openAsk();
    if (haveRef.current.size > 0) ask('What can I cook now?');
  };

  const randomizeMeal = (rawList) => {
    const typed = String(rawList || '').trim().slice(0, 600);
    const names = [...haveRef.current].map((id) => nameOf(id, customItemsRef.current));
    const list = typed || names.join(', ');
    if (!list) return;
    const styles = RANDOM_STYLES;
    const style = styles[Math.floor(Math.random() * styles.length)];
    const prompt = `Randomizer: pick one meal and cooking style for these ingredients I have: ${list}. Surprise me.`;
    setRandomizerOpen(false);
    openAsk();
    ask(prompt, { randomStyle: style });
  };

  const randomizeSaved = () => {
    const pool = [...(learnedRef.current || [])].sort(() => Math.random() - 0.5);
    if (pool.length === 0) return;
    setRandomizerOpen(false);
    setActiveId(pool[0].id);
  };

  // Today's ideas: five short meal suggestions from Nib, cached for the day.
  const fetchIdeas = async () => {
    if (ideasBusyRef.current) return;
    ideasBusyRef.current = true;
    setIdeasLoading(true);
    setIdeasError('');
    try {
      const prefsNow = prefsRef.current;
      const mode = prefsNow.chatEngine === 'offline' ? 'offline' : 'online';
      let provider = null;
      let model = null;
      if (mode === 'online') {
        if (online) provider = 'online';
      } else {
        const support = await checkWebGpu();
        if (support.ok) {
          const candidate = pickModel(support, prefsNow.modelTier);
          if (await modelCached(candidate)) {
            provider = 'local';
            model = candidate;
          }
        }
      }
      if (!provider) {
        setIdeasError(
          mode === 'online'
            ? 'Connect to the internet, then ask Nib for today\u2019s ideas.'
            : 'The Tomo Model is not ready. Download it in Menu or switch to Online mode.'
        );
        return;
      }
      const user = buildIdeasPrompt({
        have: new Set(haveRef.current),
        customItems: customItemsRef.current,
        country: prefsNow.country,
        nameOf,
        hour: new Date().getHours(),
      });
      let raw = '';
      const onToken = (token) => {
        raw += token;
      };
      const request = {
        system: IDEAS_SYSTEM,
        user,
        onToken,
        signal: new AbortController().signal,
      };
      if (provider === 'online') await generateOnline(request);
      else await generateLocal({ ...request, model });
      let list = parseIdeas(raw);
      if (list.length === 0) list = parseIdeas(raw.replace(/^[^{[]*/, ''));
      if (list.length === 0) {
        setIdeasError('Nib could not write ideas just now. Try again.');
        return;
      }
      setIdeas(list);
      try {
        window.localStorage.setItem(
          IDEAS_KEY,
          JSON.stringify({ date: todayKey(), list })
        );
      } catch {
        // Cache is optional.
      }
    } catch {
      setIdeasError('Nib could not write ideas just now. Try again.');
    } finally {
      ideasBusyRef.current = false;
      setIdeasLoading(false);
    }
  };

  const useIdea = (idea) => {
    if (!idea) return;
    openAsk();
    ask(
      `Give me a full recipe for ${idea.title}.${idea.serves ? ` It serves ${idea.serves}.` : ''} Use what I have where possible. Include amounts, times and what to look out for.`
    );
  };

  const clearChat = async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    busyRef.current = false;
    setGenerating(null);
    await clearMessages();
    setMessages([]);
  };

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

  const openRecipeEditor = (recipe = null) => {
    if (recipe) {
      setRecipeDraft({
        id: recipe.id,
        title: recipe.title,
        description: recipe.description || '',
        time: recipe.time,
        serves: recipe.serves,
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
        serves: 2,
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
  };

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

  const markRecipeCooked = (id) => {
    if (!id) return;
    setCookedLog((previous) => {
      if (previous[id]) return previous;
      return { ...previous, [id]: new Date().toISOString() };
    });
  };

  const confirmDelete = async () => {
    if (!pendingDeleteId || deletingRecipe) return;
    setDeletingRecipe(true);
    const id = pendingDeleteId;
    const recipe = learnedRef.current.find((item) => item.id === id);
    if (recipe) {
      await deleteLearnedRecipe(id);
      commitLearned(learnedRef.current.filter((item) => item.id !== id));
      setCookedLog((previous) => {
        if (!previous[id]) return previous;
        const next = { ...previous };
        delete next[id];
        return next;
      });
      if (activeId === id) setActiveId(null);
    }
    setPendingDeleteId(null);
    setDeletingRecipe(false);
  };

  const finishOnboarding = ({
    profileName,
    country,
    chatEngine,
    kitchenStyle,
    modelTier,
    learnRecipes,
    mealReminders,
    downloadNow,
    starterHave,
  }) => {
    updatePrefs({
      profileName,
      country,
      chatEngine,
      kitchenStyle: kitchenStyle === 'images' ? 'images' : 'accordion',
      modelTier: modelTier === 'full' ? 'full' : 'lite',
      learnRecipes: learnRecipes !== false,
      mealReminders: Boolean(mealReminders),
      onboarded: true,
      onboardingVersion: ONBOARDING_VERSION,
    });
    if (Array.isArray(starterHave) && starterHave.length > 0) {
      setHave((previous) => {
        const next = new Set(previous);
        starterHave.forEach((id) => next.add(id));
        return next;
      });
    }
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
    setUpdateError('');
    setUpdating(true);
    setUpdateProgress({
      text: 'Preparing update…',
      detail: '',
      percent: 0,
      indeterminate: true,
    });
    const result = await applyAppUpdate((status) => {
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

  // Fetch today's ideas once after load when the cache is empty.
  useEffect(() => {
    if (!hydrated || onboardingOpen || ideasTriedRef.current || ideas.length > 0) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      ideasTriedRef.current = true;
      fetchIdeas();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [hydrated, onboardingOpen, ideas.length]);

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
        {updating && <UpdatingScreen progress={updateProgress} />}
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

        {updateInfo?.available && (
          <div
            className="fixed inset-x-0 bottom-0 z-40 mb-16 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 lg:mb-0 lg:pb-4"
            role="status"
          >
            <div className="mx-auto flex max-w-md flex-col gap-2 rounded-xl bg-ink px-4 py-3 text-cream shadow-drawer sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <p
                className={`text-sm font-semibold ${updateError ? 'text-cream-soft' : ''}`}
                role={updateError ? 'alert' : undefined}
              >
                {updateError || 'A new version of Tomo is ready.'}
              </p>
              <div className="flex flex-none items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyUpdate}
                  className="min-h-11 rounded-md bg-cream px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-cream-soft"
                >
                  Update now
                </button>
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

        <header
          ref={headerRef}
          className={`on-tomato sticky top-0 z-30 flex-none bg-tomato pt-safe text-cream transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] will-change-transform ${
            headerHidden ? '-translate-y-full' : 'translate-y-0'
          }`}
        >
          <div className="ui-page flex items-center justify-between gap-3 py-2.5 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-10 flex-none place-items-center rounded-lg bg-cream sm:size-9">
                <Nib size={32} title="Nib, the Tomo kitchen sprite" />
              </span>
              <div className="min-w-0">
                <h1 className="font-display text-title font-extrabold uppercase leading-none tracking-[0.02em] text-cream">
                  Tomo
                </h1>
                <p className="mt-0.5 truncate text-label font-semibold text-cream-soft">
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
                aria-expanded={systemOpen}
                className="ui-icon-btn text-cream hover:bg-cream/15 hover:text-cream active:scale-95"
              >
                <span className="relative block size-6" aria-hidden="true">
                  <span
                    className={`absolute left-0 top-1/2 -mt-px h-0.5 w-6 bg-cream transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                      systemOpen ? 'rotate-45' : '-translate-y-[4px]'
                    }`}
                  />
                  <span
                    className={`absolute left-0 top-1/2 -mt-px h-0.5 w-6 bg-cream transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                      systemOpen ? '-rotate-45' : 'translate-y-[4px]'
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
                Ask Nib
              </button>
            </div>
          </div>

          <div className="border-t border-cream/20">
            <div className="ui-page grid grid-cols-3 divide-x divide-cream/20 py-2 text-center">
              <div className="flex flex-col gap-0.5 px-2">
                <span className="font-display text-status font-extrabold tabular leading-none">
                  {have.size}
                </span>
                <span className="text-label font-bold uppercase tracking-[0.08em] text-cream-soft">
                  In kitchen
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-2">
                <span className="font-display text-status font-extrabold tabular leading-none">
                  {allRecipes.length}
                </span>
                <span className="text-label font-bold uppercase tracking-[0.08em] text-cream-soft">
                  Saved meals
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-2">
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

        <main className="ui-page grid grid-cols-1 gap-6 pb-[calc(9rem+env(safe-area-inset-bottom))] pt-5 sm:pt-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[360px_minmax(0,1fr)] lg:grid-rows-1 lg:items-stretch lg:gap-8 lg:overflow-hidden lg:pb-4 lg:pt-7">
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
                kitchenStyle={prefs.kitchenStyle}
                onToggle={toggle}
                onAddCustom={addCustomItem}
                onRemoveCustom={removeCustomItem}
                onClearAll={clearAll}
                onPickStaples={pickStarterStaples}
                onAsk={askWithKitchen}
                onRandomize={() => setRandomizerOpen(true)}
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
                onCreate={() => openRecipeEditor()}
                onAsk={openAsk}
                onRandomize={() => setRandomizerOpen(true)}
                onGoKitchen={goKitchen}
                onLongPress={(recipe) => setQuickRecipeId(recipe.id)}
                ideas={ideas}
                ideasLoading={ideasLoading}
                ideasError={ideasError}
                onGetIdeas={fetchIdeas}
                onUseIdea={useIdea}
                nameOf={(id) => nameOf(id)}
              />
            </Suspense>
          </section>
        </main>

        {mobileTab === 'kitchen' && hasAnything && (
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-line-strong bg-paper px-4 py-2.5 lg:hidden">
            <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3">
              <p className="min-w-0 truncate text-sm font-semibold text-ink">
                {have.size} {have.size === 1 ? 'item' : 'items'} ready for Nib
              </p>
              <button
                type="button"
                onClick={goRecipes}
                className="ui-btn-primary flex-none px-3 text-sm"
              >
                Saved meals
                <IconArrow width={16} height={16} />
              </button>
            </div>
          </div>
        )}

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
                <item.Icon width={20} height={20} />
                {item.label}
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
          input={input}
          setInput={setInput}
          onAsk={ask}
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
          nameOf={(id) => nameOf(id)}
        />
      )}

      {randomizerOpen && (
        <Randomizer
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
          nameOf={(id) => nameOf(id)}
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

      {recipeDraft && (
        <RecipeEditor
          key={recipeDraft.id}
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

      {offlineOpen && (
        <OfflineDialog
          modelApi={modelApi}
          onClose={() => setOfflineOpen(false)}
        />
      )}
      </Suspense>

      {updating && <UpdatingScreen progress={updateProgress} />}
    </div>
  );
}

function UpdatingScreen({ progress }) {
  const indeterminate = progress ? progress.indeterminate !== false : true;
  const pct = progress && Number.isFinite(progress.percent)
    ? Math.round(Math.max(0, Math.min(100, progress.percent)))
    : 0;
  const text = progress?.text || 'Preparing update…';
  const detail = progress?.detail || '';
  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center bg-paper px-6"
      role="status"
      aria-live="assertive"
      aria-label="Updating Tomo"
    >
      <div className="flex w-full max-w-xs flex-col items-center text-center">
        <Nib size={80} mood="think" />
        <p className="mt-4 font-display text-title font-extrabold uppercase tracking-[0.02em] text-ink">
          Updating Tomo
        </p>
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
          Keep this tab open. Tomo starts back up by itself in a few seconds.
        </p>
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

