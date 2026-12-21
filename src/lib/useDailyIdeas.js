import { useEffect, useRef, useState } from 'react';
import { IDEAS_SYSTEM, buildIdeasPrompt, parseIdeas } from './ai.js';
import { generateOnline } from './gemini.js';
import { checkWebGpu, generateLocal, modelCached, pickModel } from './localModel.js';

const IDEAS_KEY = 'tomo:daily-ideas';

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

// Today's ideas: five short meal suggestions from Nib, cached for the day and
// fetched once after load when the cache is empty.
export function useDailyIdeas({
  enabled,
  auto = true,
  prefsRef,
  haveRef,
  customItemsRef,
  online,
  nameOf,
}) {
  const [ideas, setIdeas] = useState(loadDailyIdeas);
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideasError, setIdeasError] = useState('');
  const ideasBusyRef = useRef(false);
  const ideasTriedRef = useRef(false);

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
            : 'Offline Tomo Model is not ready on this device. Download it in the Android app (APK) or switch to Online mode.'
        );
        return;
      }
      const user = buildIdeasPrompt({
        have: new Set(haveRef.current),
        customItems: customItemsRef.current,
        country: prefsNow.country,
        servings: prefsNow.servings,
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

  useEffect(() => {
    // Offline mode does not fill ideas on its own: generating them would load
    // or reset the on-device model right before the first chat question. The
    // cook can still tap "Suggest meals" when they want them.
    if (!enabled || !auto || ideasTriedRef.current || ideas.length > 0) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      ideasTriedRef.current = true;
      fetchIdeas();
    }, 700);
    return () => window.clearTimeout(timer);
    // fetchIdeas is stable enough for this one-shot cache fill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, auto, ideas.length]);

  return { ideas, ideasLoading, ideasError, fetchIdeas };
}
