import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { RECIPES } from './data/recipes.js';
import { GROUPS, INGREDIENTS, INGREDIENT_MAP } from './lib/ingredients.js';
import { rankRecipes, scoreRecipes } from './lib/match.js';
import { normalizeLearnedList } from './lib/learn.js';
import { isNativeApp } from './lib/platform.js';
import { askNib, setLearnedRecipes, findIngredients } from './lib/rag.js';
import { formulateRecipe } from './lib/generate.js';
import { buildPrompt, extractLearned, forStorage, splitAnswer, SYSTEM_PROMPT } from './lib/ai.js';
import { generateOnline } from './lib/gemini.js';
import {
  checkWebGpu,
  generateLocal,
  modelCached,
  pickModel,
  subscribeModelState,
} from './lib/localModel.js';
import { applyAppUpdate, checkForUpdate } from './lib/updater.js';
import {
  clearMessages,
  DEFAULT_PREFS,
  ensureDeviceId,
  getSetting,
  getUnsyncedMessages,
  loadLearnedRecipes,
  loadMessages,
  markSynced,
  newId,
  saveLearnedRecipe,
  saveMessage,
  setSetting,
} from './lib/db.js';
import {
  pullMessages,
  pushMessages,
  pushState,
  syncConfigured,
} from './lib/sync.js';
import SystemSettings from './lib/SystemSettings.jsx';
import { scheduleMealReminders } from './lib/reminders.js';
const ChatPanel = lazy(() => import('./lib/ChatPanel.jsx'));
function ChatSkeleton() {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-scrim animate-scrim-in">
      <div className="flex h-full w-full flex-col bg-paper shadow-drawer animate-drawer-in sm:w-[430px]">
        <div className="h-16 border-b border-line bg-panel" />
        <div className="flex-1 space-y-3 px-4 py-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-2.5">
              <div className="size-8 animate-skeleton rounded-md bg-line" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-3/4 animate-skeleton rounded-sm bg-line" />
                <div className="h-3 w-1/2 animate-skeleton rounded-sm bg-line" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
import Nib from './lib/Nib.jsx';
import {
  IconArrow,
  IconChat,
  IconCheck,
  IconCheckCircle,
  IconChevron,
  IconClock,
  IconMenu,
  IconClose,
  IconKitchen,
  IconList,
  IconSearch,
} from './lib/icons.jsx';

const STORAGE_KEY = 'cook-from-what-you-have:pantry';
const CUSTOM_ITEMS_KEY = 'cook-from-what-you-have:custom-items';
const COOKED_COUNT_KEY = 'cook-from-what-you-have:cooked-count';
const PAGE_SIZE = 12;

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'ready', label: 'Cook now' },
  { id: 'almost', label: '1–2 missing' },
  { id: 'ai', label: 'AI recipes' },
];

const NAV = [
  { id: 'kitchen', label: 'Kitchen', Icon: IconKitchen },
  { id: 'recipes', label: 'Recipes', Icon: IconList },
  { id: 'ask', label: 'Ask Nib', Icon: IconChat },
];

const STARTERS_PANTRY = [
  'What can I cook now?',
  'Something quick and vegetarian',
  'Use up eggs and rice',
  'What can I swap for cream?',
];

const STARTERS_EMPTY = [
  'What can I cook with eggs and rice?',
  'Something quick and filling',
  'Best breakfast for dinner',
  'What can I swap for cream?',
];

function loadCustomItems() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CUSTOM_ITEMS_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
      .slice(0, 80);
  } catch {
    return [];
  }
}

function loadCookedCount() {
  try {
    const n = Number(window.localStorage.getItem(COOKED_COUNT_KEY) || 0);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function loadPantry(customList = []) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(saved)) return new Set();
    const customIds = new Set(customList.map((item) => item.id));
    return new Set(saved.filter((id) => INGREDIENT_MAP[id] || customIds.has(id)));
  } catch {
    return new Set();
  }
}

function ingredientName(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [customItems, setCustomItems] = useState(loadCustomItems);
  const [have, setHave] = useState(() => loadPantry(loadCustomItems()));
  const [cookedCount, setCookedCount] = useState(loadCookedCount);
  const [updateInfo, setUpdateInfo] = useState(null);
  const [query, setQuery] = useState('');
  const [groupOpen, setGroupOpen] = useState({});
  const [tab, setTab] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [cooking, setCooking] = useState(false);
  const [cookingRecipe, setCookingRecipe] = useState(null);
  const [cookingOpen, setCookingOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [activeId, setActiveId] = useState(null);
  const [mobileTab, setMobileTab] = useState('kitchen');
  const [chatOpen, setChatOpen] = useState(false);
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [systemOpen, setSystemOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [learned, setLearned] = useState([]);
  const isNative = isNativeApp();
  const threadId = 'main';
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [generating, setGenerating] = useState(null);
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [syncLabel, setSyncLabel] = useState('Saved on this device');

  const closeRef = useRef(null);
  const chatCloseRef = useRef(null);
  const offlineCloseRef = useRef(null);
  const chatInputRef = useRef(null);
  const chatScrollRef = useRef(null);
  const lastTabRef = useRef('kitchen');
  const timerRef = useRef(null);
  const abortRef = useRef(null);
  const haveRef = useRef(have);
  const prefsRef = useRef(prefs);
  const busyRef = useRef(false);
  const syncingRef = useRef(false);
  const syncTimerRef = useRef(null);
  const threadIdRef = useRef('main');

  useEffect(() => {
    haveRef.current = have;
  }, [have]);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  // Boot loading state: wait for the self-hosted faces, with a short floor so
  // the mascot frame is readable.
  useEffect(() => {
    let alive = true;
    const floor = new Promise((resolve) => setTimeout(resolve, 480));
    const fonts = document.fonts?.ready ?? Promise.resolve();
    Promise.all([floor, fonts]).then(() => {
      if (alive) setBooting(false);
    });
    return () => {
      alive = false;
    };
  }, []);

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
      window.localStorage.setItem(COOKED_COUNT_KEY, String(cookedCount));
    } catch {
      // Ignore storage failures.
    }
  }, [cookedCount]);

  // Keep prefs in sync if a background Tomo Model download finishes while settings are closed.
  useEffect(() => {
    return subscribeModelState((state) => {
      if (state.phase === 'ready' && !prefsRef.current.aiEnabled) {
        updatePrefs({ ...prefsRef.current, aiEnabled: true, chatEngine: 'local' });
      }
    });
  }, []);

  // Check for live Web/APK updates on load and when reconnecting.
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

  // Load saved chat and settings from IndexedDB. One local chat: no accounts,
  // no chat history. Clearing removes every saved message.
  useEffect(() => {
    let alive = true;
    (async () => {
      const [storedMessages, storedPrefs] = await Promise.all([
        loadMessages('main'),
        getSetting('prefs', DEFAULT_PREFS),
      ]);
      await ensureDeviceId();
      if (!alive) return;
      setMessages(storedMessages.map((item) => ({ ...item, streaming: false })));
      const storedLearned = await loadLearnedRecipes();
      setLearned(storedLearned);
      setLearnedRecipes(storedLearned);
      const nextPrefs = { ...DEFAULT_PREFS, ...storedPrefs };
      prefsRef.current = nextPrefs;
      setPrefs(nextPrefs);
      scheduleMealReminders(Boolean(nextPrefs.mealReminders));
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      syncNow();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Back up the kitchen and settings shortly after changes.
  useEffect(() => {
    if (!syncConfigured) return undefined;
    window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      syncNow();
    }, 900);
    return () => window.clearTimeout(syncTimerRef.current);
  }, [have, prefs]);

  const allRecipes = useMemo(() => [...RECIPES, ...learned], [learned]);
  const active = allRecipes.find((recipe) => recipe.id === activeId) || null;

  useEffect(() => {
    if (!active && !chatOpen && !offlineOpen && !systemOpen) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      if (active) setActiveId(null);
      else if (systemOpen) setSystemOpen(false);
      else if (offlineOpen) setOfflineOpen(false);
      else setChatOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [active, chatOpen, offlineOpen, systemOpen]);

  useEffect(() => {
    if (active) closeRef.current?.focus();
  }, [active]);

  useEffect(() => {
    if (offlineOpen) offlineCloseRef.current?.focus();
  }, [offlineOpen]);

  useEffect(() => {
    if (!chatOpen) return undefined;
    const focusTimer = setTimeout(() => {
      if (window.matchMedia('(min-width: 1024px)').matches) {
        chatInputRef.current?.focus();
      } else {
        chatCloseRef.current?.focus();
      }
    }, 80);
    return () => clearTimeout(focusTimer);
  }, [chatOpen]);

  useEffect(() => {
    const node = chatScrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, thinking, chatOpen]);

  useEffect(
    () => () => {
      window.clearTimeout(timerRef.current);
    },
    []
  );

  const toggle = (id) => {
    setHave((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearAll = () => {
    setHave(new Set());
    setTab('all');
    setQuery('');
  };

  const hasAnything = have.size > 0;

  const scored = useMemo(() => scoreRecipes(allRecipes, have), [have, allRecipes]);
  const ranked = useMemo(
    () => rankRecipes(scored, hasAnything),
    [scored, hasAnything]
  );

  const counts = useMemo(
    () => ({
      all: ranked.length,
      ready: ranked.filter((recipe) => recipe.missing.length === 0).length,
      almost: ranked.filter(
        (recipe) => recipe.missing.length >= 1 && recipe.missing.length <= 2
      ).length,
      ai: ranked.filter((recipe) => Boolean(recipe.learned)).length,
    }),
    [ranked]
  );

  const visible = ranked.filter((recipe) => {
    if (tab === 'ready') return recipe.missing.length === 0;
    if (tab === 'almost')
      return recipe.missing.length >= 1 && recipe.missing.length <= 2;
    if (tab === 'ai') return Boolean(recipe.learned);
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedVisible = visible.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  useEffect(() => {
    setPage(1);
  }, [tab, have, learned]);

  const addCustomItem = (rawName) => {
    const clean = String(rawName || '').trim().replace(/\s+/g, ' ');
    if (!clean) return;
    const id = clean.toLowerCase();
    if (!INGREDIENT_MAP[id] && !customItems.some((item) => item.id === id)) {
      const label = clean.charAt(0).toUpperCase() + clean.slice(1);
      setCustomItems((prev) => [{ id, name: label }, ...prev]);
    }
    setHave((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setQuery('');
  };

  const pickStarterStaples = () => {
    setHave((prev) => {
      const next = new Set(prev);
      ['egg', 'rice', 'onion', 'garlic', 'soy sauce', 'olive oil'].forEach((id) =>
        next.add(id)
      );
      return next;
    });
  };

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const baseGroups =
      customItems.length > 0
        ? [{ id: 'custom', label: 'My items', items: customItems }, ...GROUPS]
        : GROUPS;
    return baseGroups
      .map((group) => ({
        ...group,
        pickedCount: group.items.filter((item) => have.has(item.id)).length,
        items: group.items.filter(
          (item) =>
            !q ||
            item.name.toLowerCase().includes(q) ||
            item.id.includes(q)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [query, have, customItems]);

  const trimmedQuery = query.trim();
  const queryAlreadyExists =
    trimmedQuery.length > 0 &&
    (Boolean(INGREDIENT_MAP[trimmedQuery.toLowerCase()]) ||
      customItems.some((item) => item.id === trimmedQuery.toLowerCase()));
  const topReady = ranked.find((recipe) => recipe.missing.length === 0) || null;

  const searching = query.trim().length > 0;

  const isGroupOpen = (group, index) => {
    if (searching) return true;
    if (groupOpen[group.id] !== undefined) return groupOpen[group.id];
    if (!hasAnything) return index === 0;
    return group.pickedCount > 0;
  };

  const toggleGroup = (id, open) => {
    setGroupOpen((prev) => ({ ...prev, [id]: !open }));
  };

  const resultsSummary = !hasAnything
    ? 'Tick what is in your kitchen. Recipes re-sort by fewest missing items.'
    : counts.ready > 0
      ? `You can cook ${counts.ready} ${counts.ready === 1 ? 'recipe' : 'recipes'} right now. The rest follow by fewest missing items.`
      : 'Nothing is complete yet. The recipes closest to ready come first.';

  const handleChatClose = () => {
    setChatOpen(false);
    setMobileTab(lastTabRef.current);
  };

  const handleNav = (id) => {
    if (id === 'ask') {
      setChatOpen(true);
      return;
    }
    lastTabRef.current = id;
    setChatOpen(false);
    setMobileTab(id);
    window.scrollTo(0, 0);
  };

  // Cloud backup: push unsynced messages, pull new ones, save kitchen state.
  // Without Supabase env values this does nothing.
  const syncNow = async () => {
    if (!syncConfigured || !prefsRef.current.autoSync || !navigator.onLine || syncingRef.current) return;
    syncingRef.current = true;
    setSyncLabel('Syncing…');
    try {
      const deviceId = await ensureDeviceId();
      const unsynced = await getUnsyncedMessages();
      if (unsynced.length > 0) {
        await pushMessages(deviceId, unsynced);
        await markSynced(unsynced.map((message) => message.id));
      }
      const clearedAt = await getSetting('clearedAt', null);
      const remote = await pullMessages(deviceId, clearedAt);
      const activeId = threadIdRef.current;
      const local = await loadMessages(activeId);
      const known = new Set(local.map((message) => message.id));
      const fresh = remote.filter(
        (message) =>
          !known.has(message.id) &&
          (message.threadId || 'main') === activeId
      );
      if (fresh.length > 0) {
        for (const message of fresh) await saveMessage(message);
        setMessages((prev) => {
          const ids = new Set(prev.map((message) => message.id));
          return [
            ...prev,
            ...fresh.filter((message) => !ids.has(message.id)),
          ].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
        });
      }
      await pushState(deviceId, {
        pantry: [...haveRef.current],
        prefs: prefsRef.current,
      });
      setSyncLabel('Synced');
    } catch {
      setSyncLabel('Saved on this device');
    } finally {
      syncingRef.current = false;
    }
  };

  const updatePrefs = (next) => {
    prefsRef.current = next;
    setPrefs(next);
    setSetting('prefs', next);
  };

  const finishAnswer = async (message) => {
    setMessages((prev) =>
      prev.map((item) =>
        item.id === message.id ? { ...message, streaming: false } : item
      )
    );
    await saveMessage(forStorage(message));
    syncNow();
  };

  // Hybrid answer: Gemini when online (proxy), on-device model when turned on
  // and offline, and the plain recipe answer as the default and fallback.
  const ask = async (raw) => {
    const text = (raw ?? input).trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;
    const haveNow = haveRef.current;
    const activeThread = threadIdRef.current;
    const now = new Date().toISOString();
    const userMessage = {
      id: newId(),
      role: 'user',
      threadId: activeThread,
      text,
      createdAt: now,
      synced: false,
    };
    setMessages((prev) => [...prev, userMessage]);
    saveMessage(userMessage);
    setInput('');

    const rag = askNib(text, haveNow);
    const plain = rag.paragraphs;
    const suggestions = rag.suggestions;
    const ingredientIds = findIngredients(text);
    const generatedRecipes =
      ingredientIds.length > 0 ? [formulateRecipe(ingredientIds)] : [];

    const parseGenerated = (raw) => {
      if (!prefsRef.current.learnRecipes) return [];
      return normalizeLearnedList(extractLearned(raw));
    };

    const prefsNow = prefsRef.current;
    const chatEngine = prefsNow.chatEngine || (isNative ? 'local' : 'online');
    const providers = [];
    if (
      !isNative &&
      chatEngine === 'online' &&
      navigator.onLine &&
      !prefsNow.forceOffline
    ) {
      providers.push('gemini');
    }
    if (prefsNow.aiEnabled) providers.push('local');

    for (const provider of providers) {
      let model = null;
      if (provider === 'local') {
        const support = await checkWebGpu();
        if (!support.ok) continue;
        model = pickModel(support);
        if (!(await modelCached(model))) continue;
      }
      const id = newId();
      const prompt = buildPrompt(text, haveNow, rag);
      const placeholder = {
        id,
        role: 'assistant',
        threadId: activeThread,
        paragraphs: [],
        plain,
        suggestions,
        source: provider,
        createdAt: new Date().toISOString(),
        synced: false,
        streaming: true,
      };
      setMessages((prev) => [...prev, placeholder]);
      setGenerating(id);
      const controller = new AbortController();
      abortRef.current = controller;
      let rawText = '';
      const onToken = (token) => {
        rawText += token;
        const parts = splitAnswer(rawText);
        setMessages((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, paragraphs: parts } : item
          )
        );
      };
      try {
        const options = {
          system: SYSTEM_PROMPT,
          user: prompt,
          onToken,
          signal: controller.signal,
        };
        if (provider === 'gemini') await generateOnline(options);
        else await generateLocal({ ...options, model });
        const parts = splitAnswer(rawText);
        if (parts.length > 0) {
          const modelGenerated = parseGenerated(rawText);
          const allGenerated = [...generatedRecipes, ...modelGenerated];
          await finishAnswer({
            ...placeholder,
            paragraphs: parts,
            generated: allGenerated,
          });
          setGenerating(null);
          abortRef.current = null;
          busyRef.current = false;
          return;
        }
        setMessages((prev) => prev.filter((item) => item.id !== id));
      } catch {
        const parts = splitAnswer(rawText);
        if (controller.signal.aborted && parts.length > 0) {
          const modelGenerated = parseGenerated(rawText);
          const allGenerated = [...generatedRecipes, ...modelGenerated];
          await finishAnswer({
            ...placeholder,
            paragraphs: parts,
            generated: allGenerated,
          });
          setGenerating(null);
          abortRef.current = null;
          busyRef.current = false;
          return;
        }
        setMessages((prev) => prev.filter((item) => item.id !== id));
        if (controller.signal.aborted) {
          setGenerating(null);
          abortRef.current = null;
          break;
        }
      } finally {
        setGenerating(null);
        abortRef.current = null;
      }
    }

    // Plain recipe answer: default when offline with no model, and fallback
    // after any model error.
    setThinking(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(async () => {
      const answer = {
        id: newId(),
        role: 'assistant',
        threadId: activeThread,
        paragraphs: plain,
        plain,
        suggestions,
        generated: generatedRecipes,
        source: 'rag',
        createdAt: new Date().toISOString(),
        synced: false,
      };
      setThinking(false);
      if (threadIdRef.current === activeThread) {
        setMessages((prev) => [...prev, answer]);
      }
      await saveMessage(answer);
      busyRef.current = false;
      syncNow();
    }, 550);
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const resetBusy = () => {
    window.clearTimeout(timerRef.current);
    abortRef.current?.abort();
    setThinking(false);
    setGenerating(null);
    busyRef.current = false;
  };

  const saveRecipeToBook = async (recipe) => {
    if (!recipe) return;
    const toSave = { ...recipe, learned: true };
    await saveLearnedRecipe(toSave);
    setLearned((prev) => {
      if (prev.some((item) => item.id === toSave.id)) return prev;
      const next = [toSave, ...prev];
      setLearnedRecipes(next);
      return next;
    });
  };

  const clearChat = async () => {
    resetBusy();
    await clearMessages();
    await setSetting('clearedAt', new Date().toISOString());
    threadIdRef.current = 'main';
    setMessages([]);
  };

  if (booting) return <Splash />;

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh bg-paper text-ink">
      <AnimatePresence>
        {updateInfo?.available && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-b border-line bg-ink text-cream"
            role="status"
          >
            <div className="ui-page flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-semibold">
                A new version of Tomo is ready.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyAppUpdate(updateInfo.apkUrl)}
                  className="rounded-md bg-cream px-3 py-1 text-xs font-bold uppercase tracking-[0.06em] text-ink transition-opacity hover:opacity-90"
                >
                  Update now
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateInfo(null)}
                  aria-label="Dismiss update notice"
                  className="text-xs font-semibold text-cream-soft hover:text-cream"
                >
                  Later
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <a
        href="#results"
        className="fixed left-3 top-3 z-[90] -translate-y-24 rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-cream transition-transform focus:translate-y-0"
      >
        Skip to recipes
      </a>

      <header className="sticky top-0 z-20 bg-tomato text-cream">
        <div className="ui-page flex items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 flex-none place-items-center rounded-lg bg-cream">
              <Nib size={30} title="Nib, the Tomo kitchen sprite" />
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

          <div className="flex flex-none items-center gap-2">
            <button
              type="button"
              onClick={() => setSystemOpen(true)}
              aria-label="System settings"
              className="ui-icon-btn border-cream/60 bg-transparent text-cream hover:border-cream hover:bg-cream hover:text-tomato-deep"
            >
              <IconMenu width={18} height={18} />
            </button>

            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="ui-btn-cream hidden lg:inline-flex"
            >
              <IconChat width={16} height={16} />
              Ask Nib
            </button>
          </div>
        </div>

        <div className="border-t border-cream/20">
          <div
            className="ui-page grid grid-cols-3 divide-x divide-cream/20 py-2 text-center"
            aria-live="polite"
          >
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
                {counts.ready}
              </span>
              <span className="text-label font-bold uppercase tracking-[0.08em] text-cream-soft">
                Ready now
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
      </header>

      <main className="ui-page grid gap-6 pb-28 pt-5 sm:pt-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:pb-16 lg:pt-7">
        {/* ---------------- Kitchen checklist ---------------- */}
        <aside
          className={`ui-panel flex-col lg:flex ${
            mobileTab === 'kitchen' ? 'flex' : 'hidden'
          }`}
          aria-label="Your kitchen"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="ui-heading">Your kitchen</h2>
            {hasAnything && (
              <button
                type="button"
                onClick={clearAll}
                className="ui-link whitespace-nowrap"
              >
                Clear all
              </button>
            )}
          </div>
          <p className="mt-1.5 text-sm text-ink-mute text-pretty sm:text-meta">
            {hasAnything
              ? `${have.size} picked. Tap sprites to add or remove.`
              : 'Tap the ingredients you have at home.'}
          </p>

          <label className="mt-4 flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-paper px-3 text-ink-mute focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
            <IconSearch className="flex-none" />
            <span className="sr-only">Find an ingredient</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find an ingredient"
              className="min-w-0 flex-1 bg-transparent p-0 text-body text-ink outline-none placeholder:text-ink-place"
            />
          </label>

          {trimmedQuery && !queryAlreadyExists && (
            <button
              type="button"
              onClick={() => addCustomItem(trimmedQuery)}
              className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-ink bg-panel px-3 py-2 text-left text-sm font-semibold text-ink transition-colors hover:bg-paper"
            >
              <span>+ Add “{trimmedQuery}” to my kitchen</span>
              <span className="text-label uppercase tracking-[0.06em] text-ink-mute">
                Custom
              </span>
            </button>
          )}

          {/* Category filter pills */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-full border px-3 py-1 text-label font-bold uppercase tracking-[0.06em] transition-colors ${
                categoryFilter === 'all'
                  ? 'border-ink bg-ink text-cream'
                  : 'border-line-strong bg-paper text-ink-soft hover:text-ink'
              }`}
            >
              All
            </button>
            {GROUPS.map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => setCategoryFilter(group.id)}
                className={`rounded-full border px-3 py-1 text-label font-bold uppercase tracking-[0.06em] transition-colors ${
                  categoryFilter === group.id
                    ? 'border-ink bg-ink text-cream'
                    : 'border-line-strong bg-paper text-ink-soft hover:text-ink'
                }`}
              >
                {group.label}
              </button>
            ))}
            {customItems.length > 0 && (
              <button
                type="button"
                onClick={() => setCategoryFilter('custom')}
                className={`rounded-full border px-3 py-1 text-label font-bold uppercase tracking-[0.06em] transition-colors ${
                  categoryFilter === 'custom'
                    ? 'border-ink bg-ink text-cream'
                    : 'border-line-strong bg-paper text-ink-soft hover:text-ink'
                }`}
              >
                My items
              </button>
            )}
          </div>

          {/* Visual sprite grid */}
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {(categoryFilter === 'all'
              ? [...INGREDIENTS, ...customItems.map((c) => ({ ...c, emoji: '🧺' }))]
              : categoryFilter === 'custom'
                ? customItems.map((c) => ({ ...c, emoji: '🧺' }))
                : INGREDIENTS.filter(
                    (item) =>
                      GROUPS.find((g) => g.id === categoryFilter)?.items.some(
                        (i) => i.id === item.id
                      )
                  )
            )
              .filter(
                (item) =>
                  !query.trim() ||
                  item.name.toLowerCase().includes(query.trim().toLowerCase()) ||
                  item.id.includes(query.trim().toLowerCase())
              )
              .map((item) => {
                const picked = have.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => toggle(item.id)}
                    className={`flex flex-col items-center gap-1 rounded-xl border-2 p-2 text-center transition-all ${
                      picked
                        ? 'border-basil bg-basil-tint scale-[1.02]'
                        : 'border-line bg-paper hover:border-ink hover:bg-panel'
                    }`}
                  >
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {item.emoji || '🍽️'}
                    </span>
                    <span className="text-[11px] font-semibold leading-tight text-ink">
                      {item.name}
                    </span>
                  </button>
                );
              })}
          </div>

          {/* Cook button */}
          <div className="mt-4 border-t border-line pt-3">
            <button
              type="button"
              disabled={!hasAnything}
              onClick={() => {
                setCookingOpen(true);
              }}
              className="ui-btn-primary w-full disabled:opacity-40"
            >
              Cook with {have.size} {have.size === 1 ? 'item' : 'items'}
            </button>
          </div>
        </aside>

        {/* ---------------- Recipe index ---------------- */}
        <section id="results" aria-label="Recipes">
          <div className={mobileTab === 'recipes' ? 'block' : 'hidden lg:block'}>
            {/* Try this today suggestion */}
            {ranked.length > 0 && (
              <motion.div
                layout
                className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-basil/40 bg-basil-tint p-3"
              >
                <div className="min-w-0">
                  <p className="text-label font-bold uppercase tracking-[0.08em] text-basil">
                    Try this today
                  </p>
                  <p className="mt-0.5 text-body font-bold text-ink">
                    {(topReady || ranked[0]).title}
                  </p>
                  <p className="text-sm text-ink-mute">
                    {(topReady || ranked[0]).missing.length === 0
                      ? 'You have everything for this one.'
                      : `You need ${(topReady || ranked[0]).missing.length} more item${(topReady || ranked[0]).missing.length === 1 ? '' : 's'}.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveId((topReady || ranked[0]).id)}
                  className="ui-btn-primary"
                >
                  Cook this
                </button>
              </motion.div>
            )}

            <motion.div
              layout
              className="mb-5 rounded-xl border border-line-strong bg-panel p-4"
            >
              <p className="text-label font-bold uppercase tracking-[0.08em] text-tomato-deep">
                Today&apos;s meal goal
              </p>
              {!hasAnything ? (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-[46ch] text-sm text-ink-soft text-pretty">
                    1. Pick what&apos;s in your kitchen (or add your own items). 2. Cook what&apos;s ready or ask Nib. 3. Tap &ldquo;I cooked this!&rdquo; to track meals.
                  </p>
                  <button
                    type="button"
                    onClick={pickStarterStaples}
                    className="ui-btn-primary"
                  >
                    Try starter staples
                  </button>
                </div>
              ) : topReady ? (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-body font-bold text-ink">
                      Ready to cook: {topReady.title}
                    </p>
                    <p className="text-sm text-ink-mute">
                      {counts.ready} {counts.ready === 1 ? 'meal' : 'meals'} ready now from your {have.size} items.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveId(topReady.id)}
                      className="ui-btn-primary"
                    >
                      Cook this now
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatOpen(true)}
                      className="ui-btn-secondary"
                    >
                      Ask Nib
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-body font-bold text-ink">
                      You have {have.size} {have.size === 1 ? 'item' : 'items'} — let Nib invent a meal
                    </p>
                    <p className="text-sm text-ink-mute">
                      No built-in recipe matches all items yet, or add 1–2 more staples.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setChatOpen(true);
                      ask(`What can I cook using only ${[...have].map(ingredientName).join(', ')}?`);
                    }}
                    className="ui-btn-primary"
                  >
                    Invent a meal with Nib
                  </button>
                </div>
              )}
            </motion.div>

            <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-x-5">
              <div className="min-w-0">
                <h2 className="ui-heading">
                  {hasAnything ? 'Best matches' : 'All recipes'}
                </h2>
                <p className="mt-1.5 max-w-[50ch] text-sm text-ink-mute text-pretty">
                  {resultsSummary}
                </p>
              </div>
              <div
                className="inline-flex w-full flex-wrap gap-0.5 rounded-lg border border-line-strong bg-panel p-[3px] sm:w-auto"
                role="tablist"
                aria-label="Filter recipes"
              >
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    aria-controls="recipe-results"
                    onClick={() => setTab(t.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-2 text-sm font-semibold transition-colors sm:flex-none sm:px-3 aria-selected:bg-ink aria-selected:text-cream text-ink-soft hover:text-ink"
                  >
                    {t.label}
                    <span
                      className={`rounded-sm px-1.5 py-px text-label font-bold tabular ${
                        tab === t.id ? 'bg-cream/20' : 'bg-ink/10'
                      }`}
                    >
                      {counts[t.id]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div id="recipe-results" role="tabpanel">
              {visible.length === 0 ? (
                <div className="border-t-2 border-ink px-2.5 pb-9 pt-8">
                  <h3 className="font-display text-lg font-bold uppercase tracking-[0.015em] text-ink">
                    {tab === 'ready'
                      ? 'No complete recipe yet'
                      : 'Nothing in this group yet'}
                  </h3>
                  <p className="mt-2 max-w-[46ch] text-sm text-ink-mute text-pretty">
                    {tab === 'ai'
                      ? 'No AI recipes yet. Ask Nib a question and it will learn new recipes for you.'
                      : tab === 'ready'
                        ? 'Add one or two ingredients in your kitchen, or open “1–2 missing” for close matches.'
                        : 'Add a few more ingredients in your kitchen to see recipes here.'}
                  </p>
                </div>
              ) : (
                <>
                  <ol className="list-none border-t-2 border-ink p-0">
                    {pagedVisible.map((recipe) => (
                      <RecipeRow
                        key={recipe.id}
                        recipe={recipe}
                        have={have}
                        showMatch={hasAnything}
                        onOpen={() => setActiveId(recipe.id)}
                      />
                    ))}
                  </ol>
                  {totalPages > 1 && (
                    <nav
                      aria-label="Recipe pages"
                      className="mt-5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => {
                          setPage((p) => Math.max(1, p - 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="ui-btn-secondary disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <span className="text-sm font-semibold tabular text-ink-soft">
                        Page {safePage} of {totalPages} ({visible.length} recipes)
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => {
                          setPage((p) => Math.min(totalPages, p + 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="ui-btn-secondary disabled:opacity-40"
                      >
                        Next
                      </button>
                    </nav>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* ---------------- Mobile bottom navigation ---------------- */}
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-paper pb-safe lg:hidden"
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
              className={`flex min-h-14 flex-col items-center justify-center gap-1 px-2 py-1.5 text-label font-bold uppercase tracking-[0.08em] transition-colors ${
                activeTab ? 'text-tomato' : 'text-ink-mute hover:text-ink'
              }`}
            >
              <item.Icon width={20} height={20} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* ---------------- Cooking animation ---------------- */}
      <AnimatePresence>
        {cooking && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] grid place-items-center bg-scrim"
            role="status"
            aria-live="polite"
          >
            <motion.div
              initial={{ scale: 0.9, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              className="flex flex-col items-center gap-4 rounded-2xl bg-paper px-8 py-7 shadow-drawer"
            >
              <motion.div
                animate={{ rotate: [0, -8, 8, -8, 0], y: [0, -6, 0] }}
                transition={{ duration: 1.2, repeat: Infinity }}
                className="text-5xl"
              >
                🍳
              </motion.div>
              <p className="font-display text-lg font-bold uppercase tracking-[0.02em] text-ink">
                Nib is cooking…
              </p>
              <div className="flex gap-1.5" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="size-2 rounded-full bg-tomato"
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------------- Cooking view ---------------- */}
      <AnimatePresence>
        {cookingOpen && (
          <CookingView
            have={have}
            onClose={() => setCookingOpen(false)}
            onSaveRecipe={saveRecipeToBook}
            onPickStaples={pickStarterStaples}
          />
        )}
      </AnimatePresence>

      {/* ---------------- Recipe drawer ---------------- */}
      {active && (
        <RecipeDrawer
          recipe={active}
          have={have}
          closeRef={closeRef}
          onClose={() => setActiveId(null)}
          onCooked={() => setCookedCount((c) => c + 1)}
        />
      )}

      <AnimatePresence>
        {systemOpen && (
          <SystemSettings
            open={systemOpen}
            prefs={prefs}
            onPrefsChange={updatePrefs}
            onClose={() => setSystemOpen(false)}
            updateInfo={updateInfo}
            onUpdateFound={setUpdateInfo}
          />
        )}
      </AnimatePresence>

      {/* ---------------- Ask Nib (online Gemini, on-device AI, RAG fallback) ---------------- */}
      {chatOpen && (
        <Suspense fallback={<ChatSkeleton />}>
          <ChatPanel
          messages={messages}
          thinking={thinking}
          generating={generating}
          input={input}
          setInput={setInput}
          onAsk={ask}
          onStop={stop}
          onClose={handleChatClose}
          onOpenRecipe={setActiveId}
          onSaveRecipe={saveRecipeToBook}
          onClearChat={clearChat}
          starters={hasAnything ? STARTERS_PANTRY : STARTERS_EMPTY}
          closeRef={chatCloseRef}
          inputRef={chatInputRef}
          scrollRef={chatScrollRef}
          prefs={prefs}
          onPrefsChange={updatePrefs}
          online={online}
          isNative={isNative}
        />
        </Suspense>
      )}
    </div>
    </MotionConfig>
  );
}

function CookingView({ have, onClose, onSaveRecipe, onPickStaples }) {
  const ingredientIds = [...have];
  const hasAnything = ingredientIds.length > 0;
  const generated = hasAnything ? formulateRecipe(ingredientIds) : null;
  const [saved, setSaved] = useState(false);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-scrim animate-scrim-in p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cooking-view-title"
    >
      <div
        className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-paper shadow-drawer animate-msg-in"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id="cooking-view-title" className="ui-title text-lg">
            Cook with your ingredients
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cooking view"
            className="ui-icon-btn"
          >
            <IconClose width={18} height={18} />
          </button>
        </header>

        <div className="px-4 py-4">
          {!hasAnything ? (
            <div className="space-y-4">
              <p className="text-body font-semibold text-ink">
                Pick ingredients in your kitchen to start.
              </p>
              <p className="text-sm text-ink-mute text-pretty">
                Tick a few items on the left, or add your own. Then open this
                view again to get a fresh recipe.
              </p>
              <button
                type="button"
                onClick={onPickStaples}
                className="ui-btn-primary"
              >
                Try starter staples
              </button>
              <div>
                <p className="ui-label mb-2">Quick ideas to get started</p>
                <ul className="list-none space-y-1.5 p-0">
                  {RECIPES.slice(0, 3).map((recipe) => (
                    <li
                      key={recipe.id}
                      className="rounded-lg border border-line bg-paper px-3 py-2 text-sm font-semibold text-ink"
                    >
                      {recipe.title}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className="rounded-xl border border-line bg-panel p-3"
                style={{ background: generated.accent }}
              >
                <h3 className="font-display text-title font-bold uppercase tracking-[0.02em] text-ink">
                  {generated.title}
                </h3>
                <p className="mt-1 text-sm text-ink-soft text-pretty">
                  {generated.description}
                </p>
                <p className="mt-2 text-label font-semibold text-ink-mute">
                  {generated.time} min · Serves {generated.serves} · {generated.level}
                </p>
              </div>

              <div>
                <p className="ui-label mb-2">Ingredients</p>
                <ul className="list-none space-y-1 p-0">
                  {generated.ingredients.map((id) => (
                    <li key={id} className="text-sm font-medium text-ink">
                      {INGREDIENT_MAP[id]?.name || id}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="ui-label mb-2">Method</p>
                <ol className="list-none space-y-2 p-0">
                  {generated.steps.map((step, index) => (
                    <li key={index} className="text-sm text-ink-soft text-pretty">
                      {index + 1}. {step}
                    </li>
                  ))}
                </ol>
              </div>

              <button
                type="button"
                disabled={saved}
                onClick={() => {
                  onSaveRecipe?.(generated);
                  setSaved(true);
                }}
                className="ui-btn-primary w-full disabled:opacity-60"
              >
                {saved ? 'Saved to Recipe Book' : 'Add to Recipe Book'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Splash() {
  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center bg-paper"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center px-6 text-center">
        <Nib size={96} mood="think" />
        <p className="mt-4 font-display text-hero font-extrabold uppercase tracking-[0.015em] text-ink">
          Tomo
        </p>
        <p className="mt-2 text-meta font-semibold uppercase tracking-[0.08em] text-ink-mute">
          Setting the table
        </p>
        <div className="mt-5 flex gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <span
              key={index}
              className="splash-block size-2.5 rounded-xs border-[1.5px] border-basil"
              style={{ animationDelay: `${index * 110}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function RecipeRow({ recipe, have, showMatch, onOpen }) {
  const ready = recipe.missing.length === 0;

  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={onOpen}
        className={`grid w-full grid-cols-[44px_minmax(0,1fr)_auto] items-start gap-3 px-1.5 py-3.5 text-left transition-colors focus-visible:outline-offset-[-2px] sm:grid-cols-[52px_minmax(0,1fr)_auto] sm:gap-4 sm:px-2.5 sm:py-4 ${
          showMatch && ready
            ? 'bg-basil-tint hover:bg-basil-tint-hover'
            : 'bg-transparent hover:bg-panel'
        }`}
      >
        <span
          className="grid size-11 place-items-center rounded-lg font-display text-title font-extrabold uppercase leading-none text-ink-deep select-none sm:size-13 sm:rounded-xl sm:text-heading"
          aria-hidden="true"
          style={{ background: recipe.accent }}
        >
          {recipe.title.trim().charAt(0)}
        </span>

        <span className="flex min-w-0 flex-col gap-1 pt-0.5">
          <span className="font-display text-lg font-bold uppercase leading-[1.08] tracking-[0.02em] text-ink text-balance sm:text-title">
            {recipe.title}
          </span>
          <span className="ui-body max-w-[60ch] text-sm sm:text-body">
            {recipe.description}
          </span>
          <span className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-meta font-medium tabular text-ink-mute">
            <span className="inline-flex items-center gap-1">
              <IconClock width={14} height={14} />
              {recipe.time} min
            </span>
            <span>Serves {recipe.serves}</span>
            <span>{recipe.level}</span>
            <span>{recipe.category}</span>
          </span>
          {showMatch && !ready && (
            <span className="mt-0.5 text-sm font-semibold leading-snug text-tomato-deep text-pretty">
              <span className="mr-1.5 inline-block align-[1px] text-label font-bold uppercase tracking-[0.07em] text-ink-mute">
                Still need
              </span>
              {recipe.missing.map(ingredientName).join(', ')}
            </span>
          )}
        </span>

        {showMatch ? (
          <span className="flex min-w-16 flex-col items-end gap-1.5 pt-0.5 text-right sm:min-w-24">
            <span
              className={`inline-flex items-baseline font-display font-extrabold tabular leading-[0.85] tracking-[0.01em] ${
                ready ? 'text-basil' : 'text-ink'
              }`}
              aria-hidden="true"
            >
              <span className="text-heading sm:text-figure">
                {recipe.haveCount}
              </span>
              <span className="mx-px text-status text-ink-mute sm:text-lg">
                /
              </span>
              <span className="text-status text-ink-mute sm:text-lg">
                {recipe.total}
              </span>
            </span>
            <span className="inline-flex gap-[3px]" aria-hidden="true">
              {recipe.ingredients.map((id) => (
                <span
                  key={id}
                  className={`size-2.5 rounded-xs border-[1.5px] ${
                    have.has(id)
                      ? 'border-basil bg-basil'
                      : 'border-tally bg-transparent'
                  }`}
                />
              ))}
            </span>
            {ready ? (
              <span className="inline-block animate-stamp-in rounded-sm border-2 border-basil px-1.5 py-0.5 font-display text-meta font-bold uppercase leading-none tracking-[0.09em] text-basil">
                Cook now
              </span>
            ) : (
              <span className="hidden whitespace-nowrap text-label font-bold uppercase tracking-[0.06em] text-ink-mute sm:inline">
                {recipe.missing.length === 1
                  ? '1 item short'
                  : `${recipe.missing.length} items short`}
              </span>
            )}
            <span className="sr-only">
              {recipe.haveCount} of {recipe.total} ingredients in your kitchen
            </span>
          </span>
        ) : (
          <span
            className="grid place-items-center self-center pt-0.5 text-ink-mute"
            aria-hidden="true"
          >
            <IconArrow width={18} height={18} />
          </span>
        )}
      </button>
    </li>
  );
}

function RecipeDrawer({ recipe, have, closeRef, onClose, onCooked }) {
  const [cookedNow, setCookedNow] = useState(false);
  const missing = recipe.ingredients.filter((id) => !have.has(id));
  const haveCount = recipe.ingredients.length - missing.length;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-scrim animate-scrim-in"
      onClick={onClose}
    >
      <aside
        className="relative h-full w-full overflow-y-auto overscroll-contain bg-paper shadow-drawer animate-drawer-in sm:w-[560px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="h-2"
          style={{ background: recipe.accent }}
          aria-hidden="true"
        />
        <header
          className="px-4 pb-4 pt-4 sm:px-6 sm:pb-5 sm:pt-5"
          style={{
            background: `color-mix(in srgb, ${recipe.accent} 18%, #ffffff)`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <span
              className="grid size-14 place-items-center rounded-xl font-display text-hero-sm font-extrabold uppercase leading-none text-ink-deep select-none"
              aria-hidden="true"
              style={{ background: recipe.accent }}
            >
              {recipe.title.trim().charAt(0)}
            </span>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close recipe"
              className="ui-icon-btn"
            >
              <IconClose width={18} height={18} />
            </button>
          </div>
          <h2 id="recipe-dialog-title" className="ui-title-lg mt-4">
            {recipe.title}
          </h2>
          <p className="ui-body mt-2.5 max-w-[52ch]">{recipe.description}</p>
        </header>

        <div className="px-4 pb-8 sm:px-6">
          <dl className="grid grid-cols-2 gap-px border-y border-line bg-line sm:grid-cols-4">
            <div className="bg-paper px-2.5 py-3">
              <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                Time
              </dt>
              <dd className="mt-0.5 text-body font-semibold tabular text-ink">
                {recipe.time} min
              </dd>
            </div>
            <div className="bg-paper px-2.5 py-3">
              <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                Serves
              </dt>
              <dd className="mt-0.5 text-body font-semibold tabular text-ink">
                {recipe.serves}
              </dd>
            </div>
            <div className="bg-paper px-2.5 py-3">
              <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                Level
              </dt>
              <dd className="mt-0.5 text-body font-semibold tabular text-ink">
                {recipe.level}
              </dd>
            </div>
            <div className="bg-paper px-2.5 py-3">
              <dt className="text-label font-bold uppercase tracking-[0.08em] text-ink-mute">
                Type
              </dt>
              <dd className="mt-0.5 text-body font-semibold tabular text-ink">
                {recipe.category}
              </dd>
            </div>
          </dl>

          <h3 className="ui-title mt-7 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            Ingredients
            <span className="ui-meta font-sans normal-case tracking-normal tabular">
              {haveCount} of {recipe.ingredients.length} in your kitchen
            </span>
          </h3>
          <ul className="mt-2.5 list-none border-t border-line p-0">
            {recipe.ingredients.map((id) => {
              const got = have.has(id);
              return (
                <li
                  key={id}
                  className="flex items-center gap-2.5 border-b border-line px-0.5 py-2.5 text-body"
                >
                  <span
                    className={`grid size-5 flex-none place-items-center rounded-md border-2 text-paper ${
                      got ? 'border-basil bg-basil' : 'border-tomato bg-transparent'
                    }`}
                  >
                    {got && <IconCheck width={13} height={13} />}
                  </span>
                  <span className="flex-1 font-medium text-ink">
                    {ingredientName(id)}
                  </span>
                  <span
                    className={`text-label font-bold uppercase tracking-[0.08em] ${
                      got ? 'text-basil' : 'text-tomato-deep'
                    }`}
                  >
                    {got ? 'In kitchen' : 'Need'}
                  </span>
                </li>
              );
            })}
          </ul>

          <h3 className="ui-title mt-7">Method</h3>
          <ol className="mt-2.5 list-none border-t border-line p-0">
            {recipe.steps.map((step, index) => (
              <li
                key={index}
                className="flex items-start gap-3.5 border-b border-line px-0.5 py-3.5"
              >
                <span
                  className="w-7.5 flex-none font-display text-heading font-extrabold tabular leading-none text-basil"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <span className="pt-0.5 text-body leading-[1.55] text-ink-soft text-pretty">
                  {step}
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-panel p-4">
            <div className="min-w-0">
              <p className="text-body font-bold text-ink">
                {cookedNow ? 'Nice work — meal logged!' : 'Finished cooking?'}
              </p>
              <p className="text-sm text-ink-mute">
                {cookedNow
                  ? 'Added to your Meals cooked counter.'
                  : 'Mark it cooked to track your home-cooked meals.'}
              </p>
            </div>
            <button
              type="button"
              disabled={cookedNow}
              onClick={() => {
                setCookedNow(true);
                onCooked?.();
              }}
              className="ui-btn-primary disabled:opacity-60"
            >
              {cookedNow ? 'Cooked!' : 'I cooked this!'}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
