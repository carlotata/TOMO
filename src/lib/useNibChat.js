import { useEffect, useRef, useState } from 'react';
import { normalizeLearnedList } from './learn.js';
import {
  buildLocalMessages,
  buildPrompt,
  extractLearned,
  forStorage,
  splitAnswer,
  systemPrompt,
} from './ai.js';
import { nibCharacter, offlineVariantForTier } from './characters.js';
import { generateOnline } from './gemini.js';
import { checkWebGpu, generateLocal, modelCached, pickModel } from './localModel.js';
import { clearMessages, newId, saveMessage } from './db.js';

function cleanStoredMessages(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (message) =>
        message &&
        typeof message.id === 'string' &&
        (message.role === 'user' || message.role === 'assistant')
    )
    .map((message) => {
      // Offline answers keep the raw reply for KV-cache reuse. Re-derive the
      // display paragraphs and recipe cards from it on load, so an offline
      // message renders exactly like an online one even if the stored fields
      // were empty or stale.
      let paragraphs = Array.isArray(message.paragraphs) ? message.paragraphs : [];
      let generated = Array.isArray(message.generated) ? message.generated : [];
      if (message.role === 'assistant' && typeof message.raw === 'string' && message.raw.trim()) {
        const recomputed = splitAnswer(message.raw);
        if (paragraphs.length === 0 && recomputed.length > 0) paragraphs = recomputed;
        if (generated.length === 0) {
          try {
            generated = normalizeLearnedList(extractLearned(message.raw)).slice(0, 2);
          } catch {
            generated = [];
          }
        }
      }
      return {
        ...message,
        streaming: false,
        paragraphs,
        generated,
      };
    });
}

// Ask Nib chats directly with Tomo Cloud (Online mode) or the downloaded Tomo
// Model (Offline mode). The kitchen, country and recent chat give context. If
// the chosen mode cannot answer, Nib says so and how to fix it.
export function useNibChat({
  prefsRef,
  haveRef,
  customItemsRef,
  online,
  nameOf,
}) {
  const [messages, setMessages] = useState([]);
  const [generating, setGenerating] = useState(null);
  const messagesRef = useRef(messages);
  const busyRef = useRef(false);
  const abortRef = useRef(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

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

  const ask = async (raw, options = {}) => {
    const text = String(raw ?? '').trim().slice(0, 500);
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
      saveMessage(userMessage);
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
    const character =
      provider === 'local'
        ? nibCharacter(offlineVariantForTier(prefsNow.modelTier))
        : nibCharacter('online');
    let localMessages = null;
    let prompt = null;
    if (provider === 'local') {
      localMessages = buildLocalMessages({
        text,
        have: haveNow,
        customItems: customNow,
        history,
        country: prefsNow.country,
        servings: prefsNow.servings,
        randomStyle,
        nameOf,
        character: character.name,
      });
      // Save the exact user turn the model sees so the next question keeps
      // the same conversation prefix and reuses WebLLM's KV cache.
      userMessage.modelText = localMessages[localMessages.length - 1].content;
    } else {
      prompt = buildPrompt({
        text,
        have: haveNow,
        customItems: customNow,
        history,
        country: prefsNow.country,
        servings: prefsNow.servings,
        randomStyle,
        nameOf,
      });
    }
    saveMessage(forStorage(userMessage));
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
    let uiTimer = null;
    let lastUiAt = 0;
    const renderRaw = () => {
      uiTimer = null;
      lastUiAt = Date.now();
      const parts = splitAnswer(rawText);
      setMessages((previous) =>
        previous.map((item) => (item.id === id ? { ...item, paragraphs: parts } : item))
      );
    };
    const clearUiTimer = () => {
      if (uiTimer) {
        clearTimeout(uiTimer);
        uiTimer = null;
      }
    };
    // Throttle chat re-renders while tokens stream so React work on the main
    // thread does not delay the next WebGPU step.
    const onToken = (token) => {
      rawText += token;
      const now = Date.now();
      if (now - lastUiAt >= 50) renderRaw();
      else if (!uiTimer) uiTimer = setTimeout(renderRaw, 50);
    };

    try {
      const request = {
        system:
          provider === 'local'
            ? localMessages[0].content
            : systemPrompt({ country: prefsNow.country, servings: prefsNow.servings }),
        user: prompt,
        onToken,
        signal: controller.signal,
      };
      if (provider === 'online') await generateOnline(request);
      else await generateLocal({ ...request, messages: localMessages, model });
      clearUiTimer();

      const parts = splitAnswer(rawText);
      if (parts.length > 0) {
        await finishAnswer({
          ...placeholder,
          paragraphs: parts,
          ...(provider === 'local' ? { raw: rawText } : {}),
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
    } catch (error) {
      clearUiTimer();
      console.error('useNibChat: answer failed', error);
      const parts = splitAnswer(rawText);
      if (controller.signal.aborted && parts.length > 0) {
        await finishAnswer({
          ...placeholder,
          paragraphs: parts,
          ...(provider === 'local' ? { raw: rawText } : {}),
          generated: parseGenerated(rawText),
          streaming: false,
        });
        return;
      }
      setMessages((previous) => previous.filter((item) => item.id !== id));
      if (controller.signal.aborted) return;
      const detail = error?.message ? ` (${String(error.message).slice(0, 120)})` : '';
      await appendSystemNote(
        provider === 'online'
          ? `Tomo Cloud could not answer just now. Check your connection and try again.${detail}`
          : `The Tomo Model could not answer. Try again or switch to Online mode.${detail}`
      );
    } finally {
      clearUiTimer();
      setGenerating(null);
      abortRef.current = null;
      busyRef.current = false;
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const clearChat = async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    busyRef.current = false;
    setGenerating(null);
    await clearMessages();
    setMessages([]);
  };

  return {
    messages,
    loadChat: (list) => setMessages(cleanStoredMessages(list)),
    generating,
    ask,
    stop,
    clearChat,
  };
}
